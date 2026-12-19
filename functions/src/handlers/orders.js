const { HttpsError } = require('firebase-functions/v2/https');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const { db, FieldValue, Timestamp } = require('../firebase');
const { requireAuth, requireAdmin, enforceRateLimit, getCallerIp } = require('../utils/auth');
const { evaluateCoupon } = require('./coupons');
const { sendEmail } = require('../utils/email');

const ALLOWED_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getRazorpayClient() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return null;
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

function generateOrderNumber() {
  return `AX${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

function defaultTrackingSteps() {
  const now = new Date().toISOString();
  return [
    { label: 'Order Confirmed', completed: true, completedAt: now },
    { label: 'Packed', completed: false, completedAt: null },
    { label: 'Shipped', completed: false, completedAt: null },
    { label: 'Out for Delivery', completed: false, completedAt: null },
    { label: 'Delivered', completed: false, completedAt: null },
  ];
}

function serializeTimestamp(ts) {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate().toISOString();
  if (ts instanceof Date) return ts.toISOString();
  return ts;
}

function serializeOrder(doc) {
  const d = doc.data();
  return {
    _id: doc.id,
    id: doc.id,
    ...d,
    createdAt: serializeTimestamp(d.createdAt),
    updatedAt: serializeTimestamp(d.updatedAt),
    paidAt: serializeTimestamp(d.paidAt),
    deliveredAt: serializeTimestamp(d.deliveredAt),
  };
}

async function computeAuthoritativeSummary(rawItems, couponCode) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new HttpsError('invalid-argument', 'No order items provided.');
  }

  let itemsPrice = 0;
  const normalized = [];
  const totalQtyByProduct = new Map();
  const productCache = new Map();

  for (const rawItem of rawItems) {
    const productId = String(rawItem.productId || rawItem.product || '').trim();
    const qty = Number(rawItem.qty);
    if (!productId || !Number.isInteger(qty) || qty < 1 || qty > 100) {
      throw new HttpsError('invalid-argument', 'Order items must include a valid product and quantity (1-100).');
    }

    let product = productCache.get(productId);
    if (!product) {
      const prodSnap = await db.collection('products').doc(productId).get();
      if (!prodSnap.exists || prodSnap.data().isActive === false) {
        throw new HttpsError('not-found', `Product unavailable: ${rawItem.name || productId}`);
      }
      product = prodSnap.data();
      productCache.set(productId, product);
    }

    const nextTotalQty = (totalQtyByProduct.get(productId) || 0) + qty;
    totalQtyByProduct.set(productId, nextTotalQty);

    if (Number(product.stock || 0) < nextTotalQty) {
      throw new HttpsError('failed-precondition', `${product.name} only has ${product.stock || 0} unit(s) in stock.`);
    }

    const size = typeof rawItem.size === 'string' && rawItem.size.trim() ? rawItem.size.trim() : null;
    const color = typeof rawItem.color === 'string' && rawItem.color.trim() ? rawItem.color.trim() : null;

    let unitPrice = Number(product.price);
    if (Array.isArray(product.variants) && product.variants.length > 0 && (size || color)) {
      const match = product.variants.find(
        (v) => (!size || v.size === size) && (!color || v.color === color)
      );
      if (match && Number.isFinite(match.priceOverride)) {
        unitPrice = Number(match.priceOverride);
      }
    }

    itemsPrice += unitPrice * qty;
    normalized.push({
      productId,
      product: productId,
      name: product.name,
      image: product.images?.[0]?.url || '',
      price: unitPrice,
      qty,
      ...(size ? { size } : {}),
      ...(color ? { color } : {}),
    });
  }

  const shippingPrice = itemsPrice >= 999 ? 0 : 99;
  let discountAmount = 0;
  let normalizedCouponCode = null;

  if (typeof couponCode === 'string' && couponCode.trim()) {
    normalizedCouponCode = couponCode.trim().toUpperCase();
    const couponSnap = await db.collection('coupons').doc(normalizedCouponCode).get();
    if (!couponSnap.exists) {
      throw new HttpsError('invalid-argument', 'Invalid coupon code.');
    }
    const evalRes = evaluateCoupon(couponSnap.data(), itemsPrice);
    if (!evalRes.valid) {
      throw new HttpsError('failed-precondition', evalRes.reason);
    }
    discountAmount = evalRes.discount;
  }

  const totalPrice = Math.max(0, itemsPrice + shippingPrice - discountAmount);
  return { normalized, itemsPrice, shippingPrice, discountAmount, totalPrice, normalizedCouponCode };
}

async function createRazorpayOrderHandler(request) {
  await requireAuth(request);
  const razorpay = getRazorpayClient();
  if (!razorpay) {
    throw new HttpsError('failed-precondition', 'Razorpay payment gateway is not configured.');
  }

  const { items, couponCode } = request.data || {};
  const { totalPrice } = await computeAuthoritativeSummary(items, couponCode);

  if (totalPrice <= 0) {
    throw new HttpsError('invalid-argument', 'Order total must be greater than zero.');
  }

  const order = await razorpay.orders.create({
    amount: Math.round(totalPrice * 100),
    currency: 'INR',
    receipt: `receipt_${Date.now()}`,
  });

  return { data: order, key: process.env.RAZORPAY_KEY_ID };
}

async function createOrderHandler(request) {
  const ctx = await requireAuth(request);
  const {
    items,
    shippingAddress,
    paymentMethod = 'cod',
    couponCode,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  } = request.data || {};

  if (!['razorpay', 'cod'].includes(paymentMethod)) {
    throw new HttpsError('invalid-argument', 'Invalid payment method.');
  }

  if (
    !shippingAddress ||
    !shippingAddress.fullName?.trim() ||
    !shippingAddress.phone?.trim() ||
    !shippingAddress.line1?.trim() ||
    !shippingAddress.city?.trim() ||
    !shippingAddress.state?.trim() ||
    !shippingAddress.pincode?.trim()
  ) {
    throw new HttpsError('invalid-argument', 'Complete shipping address is required.');
  }

  const cleanAddress = {
    fullName: shippingAddress.fullName.trim(),
    phone: shippingAddress.phone.trim(),
    line1: shippingAddress.line1.trim(),
    line2: typeof shippingAddress.line2 === 'string' ? shippingAddress.line2.trim() : '',
    city: shippingAddress.city.trim(),
    state: shippingAddress.state.trim(),
    pincode: shippingAddress.pincode.trim(),
    country: typeof shippingAddress.country === 'string' && shippingAddress.country.trim()
      ? shippingAddress.country.trim()
      : 'India',
  };

  const razorpay = paymentMethod === 'razorpay' ? getRazorpayClient() : null;
  let isPaid = false;
  let rzpFetchedOrder = null;
  let rzpFetchedPayment = null;

  if (paymentMethod === 'razorpay') {
    if (!razorpay) {
      throw new HttpsError('failed-precondition', 'Razorpay payment gateway is not configured.');
    }
    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      throw new HttpsError('invalid-argument', 'Missing Razorpay payment details.');
    }

    const expectedSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (!safeEqualHex(expectedSig, razorpaySignature)) {
      throw new HttpsError('permission-denied', 'Payment verification failed.');
    }
    if (typeof razorpay.orders?.fetch !== 'function' || typeof razorpay.payments?.fetch !== 'function') {
      throw new HttpsError('failed-precondition', 'Razorpay verification client is unavailable.');
    }

    rzpFetchedOrder = await razorpay.orders.fetch(razorpayOrderId);
    rzpFetchedPayment = await razorpay.payments.fetch(razorpayPaymentId);
    if (!rzpFetchedOrder || !rzpFetchedPayment) {
      throw new HttpsError('failed-precondition', 'Unable to verify payment with Razorpay.');
    }
    isPaid = true;
  }

  // Pre-compute normalized coupon code before atomic transaction
  const { normalizedCouponCode } = await computeAuthoritativeSummary(items, couponCode);

  const orderRef = db.collection('orders').doc();
  const orderNumber = generateOrderNumber();

  const createdOrder = await db.runTransaction(async (tx) => {
    // PHASE 1: Execute ALL transaction reads before ANY transaction write
    let paymentLockRef = null;
    if (paymentMethod === 'razorpay') {
      paymentLockRef = db.collection('razorpayPayments').doc(String(razorpayPaymentId));
      const lockSnap = await tx.get(paymentLockRef);
      if (lockSnap.exists) {
        throw new HttpsError('already-exists', 'This payment has already been used for an order.');
      }
    }

    // Deduplicate product document reads and aggregate quantities per productId
    const uniqueProductIds = [];
    const qtyByProduct = new Map();
    for (const rawItem of items) {
      const productId = String(rawItem.productId || rawItem.product || '').trim();
      const qty = Number(rawItem.qty);
      if (!qtyByProduct.has(productId)) {
        uniqueProductIds.push(productId);
        qtyByProduct.set(productId, 0);
      }
      qtyByProduct.set(productId, qtyByProduct.get(productId) + qty);
    }

    const prodMap = new Map();
    for (const productId of uniqueProductIds) {
      const ref = db.collection('products').doc(productId);
      const snap = await tx.get(ref);
      prodMap.set(productId, { ref, snap });
    }

    let couponRef = null;
    let couponSnap = null;
    if (normalizedCouponCode) {
      couponRef = db.collection('coupons').doc(normalizedCouponCode);
      couponSnap = await tx.get(couponRef);
    }

    // PHASE 2: Validate stock, pricing, coupon, and Razorpay verification totals
    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const { snap } = prodMap.get(productId);
      if (!snap.exists || snap.data().isActive === false) {
        throw new HttpsError('not-found', `Product not found: ${productId}`);
      }
      const product = snap.data();
      if (Number(product.stock || 0) < totalQty) {
        throw new HttpsError('failed-precondition', `${product.name} is out of stock.`);
      }
    }

    let txItemsPrice = 0;
    const txItems = [];

    for (const rawItem of items) {
      const productId = String(rawItem.productId || rawItem.product || '').trim();
      const qty = Number(rawItem.qty);
      const { snap } = prodMap.get(productId);
      const product = snap.data();

      const size = typeof rawItem.size === 'string' && rawItem.size.trim() ? rawItem.size.trim() : null;
      const color = typeof rawItem.color === 'string' && rawItem.color.trim() ? rawItem.color.trim() : null;

      let unitPrice = Number(product.price);
      if (Array.isArray(product.variants) && product.variants.length > 0 && (size || color)) {
        const match = product.variants.find(
          (v) => (!size || v.size === size) && (!color || v.color === color)
        );
        if (match && Number.isFinite(match.priceOverride)) {
          unitPrice = Number(match.priceOverride);
        }
      }

      txItemsPrice += unitPrice * qty;
      txItems.push({
        productId,
        product: productId,
        name: product.name,
        image: product.images?.[0]?.url || '',
        price: unitPrice,
        qty,
        ...(size ? { size } : {}),
        ...(color ? { color } : {}),
      });
    }

    const txShippingPrice = txItemsPrice >= 999 ? 0 : 99;
    let txDiscountAmount = 0;

    if (couponRef) {
      if (!couponSnap.exists) {
        throw new HttpsError('invalid-argument', 'Invalid coupon code.');
      }
      const evalRes = evaluateCoupon(couponSnap.data(), txItemsPrice);
      if (!evalRes.valid) {
        throw new HttpsError('failed-precondition', evalRes.reason);
      }
      txDiscountAmount = evalRes.discount;
    }

    const txTotalPrice = Math.max(0, txItemsPrice + txShippingPrice - txDiscountAmount);
    const expectedPaise = Math.round(txTotalPrice * 100);

    if (paymentMethod === 'razorpay') {
      if (
        rzpFetchedOrder.amount !== expectedPaise ||
        rzpFetchedOrder.currency !== 'INR'
      ) {
        throw new HttpsError('failed-precondition', 'Paid amount or currency does not match order total.');
      }
      if (
        rzpFetchedPayment.order_id !== razorpayOrderId ||
        rzpFetchedPayment.amount !== expectedPaise ||
        rzpFetchedPayment.currency !== 'INR' ||
        !['captured', 'authorized'].includes(rzpFetchedPayment.status)
      ) {
        throw new HttpsError('failed-precondition', 'Razorpay payment verification failed.');
      }
    }

    // PHASE 3: Execute ALL transaction writes after validation succeeds
    if (paymentLockRef) {
      tx.set(paymentLockRef, {
        orderId: orderRef.id,
        userId: ctx.uid,
        razorpayOrderId,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const { ref } = prodMap.get(productId);
      tx.update(ref, {
        stock: FieldValue.increment(-totalQty),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    if (couponRef) {
      tx.update(couponRef, {
        usedCount: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    const nowTs = FieldValue.serverTimestamp();
    const orderDoc = {
      orderNumber,
      userId: ctx.uid,
      userEmail: ctx.userDoc?.email || ctx.token.email || '',
      userName: ctx.userDoc?.name || ctx.token.name || cleanAddress.fullName,
      user: {
        _id: ctx.uid,
        name: ctx.userDoc?.name || ctx.token.name || cleanAddress.fullName,
        email: ctx.userDoc?.email || ctx.token.email || '',
      },
      items: txItems,
      shippingAddress: cleanAddress,
      paymentMethod,
      ...(paymentMethod === 'razorpay'
        ? {
            paymentResult: {
              razorpayOrderId,
              razorpayPaymentId,
              status: 'paid',
            },
          }
        : {}),
      ...(normalizedCouponCode ? { couponCode: normalizedCouponCode } : {}),
      itemsPrice: txItemsPrice,
      shippingPrice: txShippingPrice,
      discountAmount: txDiscountAmount,
      taxPrice: 0,
      totalPrice: txTotalPrice,
      isPaid,
      paymentStatus: isPaid ? 'paid' : 'pending',
      ...(isPaid ? { paidAt: nowTs } : {}),
      status: 'confirmed',
      trackingNumber: '',
      courier: '',
      trackingSteps: defaultTrackingSteps(),
      createdAt: nowTs,
      updatedAt: nowTs,
    };

    tx.set(orderRef, orderDoc);
    return { _id: orderRef.id, id: orderRef.id, ...orderDoc, createdAt: new Date().toISOString() };
  });

  if (createdOrder.userEmail) {
    sendEmail({
      to: createdOrder.userEmail,
      subject: `Order Confirmed — ${createdOrder.orderNumber}`,
      html: `<h2>Thanks for your order, ${createdOrder.userName}!</h2><p>Your order <strong>${createdOrder.orderNumber}</strong> has been confirmed. Total: ₹${createdOrder.totalPrice}</p>`,
    });
  }

  return createdOrder;
}

function aggregateOrderItemQtys(items) {
  const uniqueProductIds = [];
  const qtyByProduct = new Map();
  for (const item of items || []) {
    const pid = String(item.productId || item.product || '').trim();
    const qty = Number(item.qty || 0);
    if (!pid || qty <= 0) continue;
    if (!qtyByProduct.has(pid)) {
      uniqueProductIds.push(pid);
      qtyByProduct.set(pid, 0);
    }
    qtyByProduct.set(pid, qtyByProduct.get(pid) + qty);
  }
  return { uniqueProductIds, qtyByProduct };
}

async function readCancellationResources(tx, order) {
  const { uniqueProductIds, qtyByProduct } = aggregateOrderItemQtys(order.items);
  const productRestores = [];
  for (const pid of uniqueProductIds) {
    const ref = db.collection('products').doc(pid);
    const snap = await tx.get(ref);
    if (snap.exists) {
      productRestores.push({ ref, qty: qtyByProduct.get(pid) });
    }
  }

  let couponRestoreRef = null;
  if (order.couponCode) {
    const couponRef = db.collection('coupons').doc(order.couponCode);
    const couponSnap = await tx.get(couponRef);
    if (couponSnap.exists && Number(couponSnap.data().usedCount || 0) > 0) {
      couponRestoreRef = couponRef;
    }
  }

  return { productRestores, couponRestoreRef };
}

function applyCancellationRestores(tx, { productRestores, couponRestoreRef }) {
  for (const { ref, qty } of productRestores) {
    tx.update(ref, {
      stock: FieldValue.increment(qty),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  if (couponRestoreRef) {
    tx.update(couponRestoreRef, {
      usedCount: FieldValue.increment(-1),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
}

async function cancelOrderHandler(request) {
  const ctx = await requireAuth(request);
  const orderId = typeof request.data?.orderId === 'string' ? request.data.orderId.trim() : '';
  if (!orderId) throw new HttpsError('invalid-argument', 'Order ID is required.');

  const orderRef = db.collection('orders').doc(orderId);

  const updated = await db.runTransaction(async (tx) => {
    // All reads must complete before any transaction writes
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Order not found.');
    }

    const order = snap.data();
    if (order.userId !== ctx.uid) {
      throw new HttpsError('permission-denied', 'Not authorized to cancel this order.');
    }
    if (!['pending', 'confirmed', 'packed'].includes(order.status)) {
      throw new HttpsError('failed-precondition', 'This order cannot be cancelled.');
    }

    const restores = await readCancellationResources(tx, order);

    const nextPaymentStatus = order.paymentStatus === 'paid' || (!['refunded', 'refund_pending'].includes(order.paymentStatus) && order.isPaid)
      ? 'refund_pending'
      : order.paymentStatus;
    const steps = Array.isArray(order.trackingSteps) ? [...order.trackingSteps] : [];
    if (!steps.some((s) => s.label === 'Cancelled')) {
      steps.push({ label: 'Cancelled', completed: true, completedAt: new Date().toISOString() });
    }

    applyCancellationRestores(tx, restores);

    tx.update(orderRef, {
      status: 'cancelled',
      paymentStatus: nextPaymentStatus,
      trackingSteps: steps,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      ...order,
      _id: orderRef.id,
      id: orderRef.id,
      status: 'cancelled',
      paymentStatus: nextPaymentStatus,
      trackingSteps: steps,
      createdAt: serializeTimestamp(order.createdAt),
    };
  });

  return updated;
}

async function trackOrderHandler(request) {
  const orderNumber = typeof request.data?.orderNumber === 'string'
    ? request.data.orderNumber.trim().toUpperCase()
    : '';

  if (!orderNumber) {
    throw new HttpsError('invalid-argument', 'Order number is required.');
  }

  const ip = getCallerIp(request);
  await enforceRateLimit('trackOrder', ip, { max: 30, windowMs: 15 * 60 * 1000 });

  const snap = await db.collection('orders').where('orderNumber', '==', orderNumber).limit(1).get();
  if (snap.empty) {
    throw new HttpsError('not-found', 'No order found with that tracking number.');
  }

  const doc = snap.docs[0];
  const d = doc.data();
  return {
    orderNumber: d.orderNumber,
    status: d.status,
    trackingSteps: d.trackingSteps || [],
    trackingNumber: d.trackingNumber || '',
    courier: d.courier || '',
    createdAt: serializeTimestamp(d.createdAt),
    totalPrice: d.totalPrice,
  };
}

async function adminListOrdersHandler(request) {
  await requireAdmin(request);
  const { status, search, limit: limitParam } = request.data || {};
  const limitCount = Math.min(200, Math.max(1, Number(limitParam) || 50));

  let query = db.collection('orders');
  if (status && ALLOWED_ORDER_STATUSES.includes(status)) {
    query = query.where('status', '==', status);
  }
  query = query.orderBy('createdAt', 'desc').limit(limitCount);

  const snap = await query.get();
  let orders = snap.docs.map(serializeOrder);

  if (typeof search === 'string' && search.trim()) {
    const q = search.trim().toLowerCase();
    orders = orders.filter(
      (o) =>
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.shippingAddress?.fullName || '').toLowerCase().includes(q) ||
        (o.userName || '').toLowerCase().includes(q)
    );
  }

  return { data: orders, total: orders.length };
}

async function adminUpdateOrderStatusHandler(request) {
  await requireAdmin(request);
  const { orderId, status, trackingNumber, courier } = request.data || {};
  if (!orderId || typeof orderId !== 'string') {
    throw new HttpsError('invalid-argument', 'Order ID is required.');
  }
  if (status !== undefined && !ALLOWED_ORDER_STATUSES.includes(status)) {
    throw new HttpsError('invalid-argument', 'Invalid order status.');
  }

  const orderRef = db.collection('orders').doc(orderId.trim());

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Order not found.');
    }

    const order = snap.data();
    const prevStatus = order.status;

    if (status && prevStatus === 'cancelled' && status !== 'cancelled') {
      throw new HttpsError('failed-precondition', 'Cancelled orders cannot be reopened.');
    }

    const isTransitionToCancelled = status === 'cancelled' && prevStatus !== 'cancelled';
    const restores = isTransitionToCancelled
      ? await readCancellationResources(tx, order)
      : null;

    let nextPaymentStatus = order.paymentStatus;
    if (isTransitionToCancelled) {
      if (order.paymentStatus === 'paid' || (!['refunded', 'refund_pending'].includes(order.paymentStatus) && order.isPaid)) {
        nextPaymentStatus = 'refund_pending';
      }
      applyCancellationRestores(tx, restores);
    }

    const steps = Array.isArray(order.trackingSteps) ? order.trackingSteps.map((s) => ({ ...s })) : defaultTrackingSteps();
    const stepMap = {
      confirmed: 0,
      packed: 1,
      shipped: 2,
      out_for_delivery: 3,
      delivered: 4,
    };

    if (status && stepMap[status] !== undefined) {
      const nowIso = new Date().toISOString();
      for (let i = 0; i <= stepMap[status]; i += 1) {
        if (steps[i]) {
          steps[i].completed = true;
          steps[i].completedAt = steps[i].completedAt || nowIso;
        }
      }
    }

    if (status === 'cancelled' && !steps.some((s) => s.label === 'Cancelled')) {
      steps.push({ label: 'Cancelled', completed: true, completedAt: new Date().toISOString() });
    }

    const nextUpdates = {
      ...(status ? { status } : {}),
      paymentStatus: nextPaymentStatus,
      trackingSteps: steps,
      ...(typeof trackingNumber === 'string' ? { trackingNumber: trackingNumber.trim() } : {}),
      ...(typeof courier === 'string' ? { courier: courier.trim() } : {}),
      ...(status === 'delivered' ? { deliveredAt: FieldValue.serverTimestamp() } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    };

    tx.update(orderRef, nextUpdates);

    return {
      ...order,
      ...nextUpdates,
      _id: orderRef.id,
      id: orderRef.id,
      createdAt: serializeTimestamp(order.createdAt),
    };
  });

  if (updated.userEmail) {
    await sendEmail({
      to: updated.userEmail,
      subject: `Order ${updated.orderNumber} Updated`,
      html: `<h2>Your order status has changed.</h2><p>New Status: <strong>${updated.status}</strong></p>`,
    });
  }

  return updated;
}

async function adminGetDashboardStatsHandler(request) {
  await requireAdmin(request);

  const ordersSnap = await db.collection('orders').orderBy('createdAt', 'desc').limit(1000).get();
  let totalRevenue = 0;
  let paidCount = 0;
  const customerIds = new Set();
  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const trendMap = new Map();

  for (const doc of ordersSnap.docs) {
    const o = doc.data();
    if (o.userId) customerIds.add(o.userId);

    const isPaidOrder = o.paymentStatus === 'paid' || (!o.paymentStatus && o.isPaid === true);
    if (isPaidOrder) {
      const amt = Number(o.totalPrice || 0);
      totalRevenue += amt;
      paidCount += 1;

      const createdDate = typeof o.createdAt?.toDate === 'function'
        ? o.createdAt.toDate()
        : o.createdAt ? new Date(o.createdAt) : null;

      if (createdDate && createdDate.getTime() >= sevenDaysAgoMs) {
        const dayKey = createdDate.toISOString().slice(0, 10);
        const existing = trendMap.get(dayKey) || { _id: dayKey, revenue: 0, orders: 0 };
        existing.revenue += amt;
        existing.orders += 1;
        trendMap.set(dayKey, existing);
      }
    }
  }

  const revenueTrend = Array.from(trendMap.values()).sort((a, b) => a._id.localeCompare(b._id));

  return {
    totalRevenue,
    totalOrders: ordersSnap.size,
    totalCustomers: customerIds.size,
    avgOrderValue: paidCount > 0 ? Math.round(totalRevenue / paidCount) : 0,
    revenueTrend,
  };
}

async function razorpayWebhookHandler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(503).json({ success: false, message: 'Webhook secret not configured' });
  }

  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
  const expectedSig = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

  if (!signature || !safeEqualHex(expectedSig, String(signature))) {
    return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
  }

  const event = req.body?.event;
  const eventId = req.headers['x-razorpay-event-id'] || crypto.createHash('sha256').update(rawBody).digest('hex');
  const paymentEntity = req.body?.payload?.payment?.entity;
  const rzpOrderId = paymentEntity?.order_id;

  if (!rzpOrderId) {
    return res.status(200).json({ success: true, ignored: true });
  }

  const snap = await db.collection('orders')
    .where('paymentResult.razorpayOrderId', '==', rzpOrderId)
    .limit(1)
    .get();

  if (snap.empty) {
    return res.status(200).json({ success: true, message: 'Order not yet persisted' });
  }

  const orderRef = snap.docs[0].ref;
  const eventRef = db.collection('razorpayWebhookEvents').doc(String(eventId));

  const result = await db.runTransaction(async (tx) => {
    const eventSnap = await tx.get(eventRef);
    if (eventSnap.exists) {
      return { duplicate: true };
    }

    const orderSnap = await tx.get(orderRef);
    const currentStatus = orderSnap.data()?.paymentStatus;

    tx.set(eventRef, {
      event,
      razorpayOrderId: rzpOrderId,
      receivedAt: FieldValue.serverTimestamp(),
    });

    if (event === 'payment.captured' && !['refunded', 'refund_pending'].includes(currentStatus)) {
      tx.update(orderRef, {
        isPaid: true,
        paymentStatus: 'paid',
        paidAt: FieldValue.serverTimestamp(),
        'paymentResult.status': 'captured',
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else if (event === 'payment.failed' && !['paid', 'refunded', 'refund_pending'].includes(currentStatus)) {
      tx.update(orderRef, {
        paymentStatus: 'failed',
        'paymentResult.status': 'failed',
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else if (event === 'refund.processed') {
      tx.update(orderRef, {
        paymentStatus: 'refunded',
        'paymentResult.status': 'refunded',
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return { duplicate: false };
  });

  return res.status(200).json({ success: true, ...result });
}

module.exports = {
  createRazorpayOrderHandler,
  createOrderHandler,
  cancelOrderHandler,
  trackOrderHandler,
  adminListOrdersHandler,
  adminUpdateOrderStatusHandler,
  adminGetDashboardStatsHandler,
  razorpayWebhookHandler,
};
