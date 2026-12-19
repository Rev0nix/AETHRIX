const asyncHandler = require('express-async-handler');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const sendEmail = require('../utils/sendEmail');

const getRazorpayClient = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return null;
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ALLOWED_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

const paidOrderQuery = {
  $or: [
    { paymentStatus: 'paid' },
    { paymentStatus: { $exists: false }, isPaid: true },
  ],
};

// Recompute authoritative order items & totals from DB products
const resolveAuthoritativeOrderData = async (rawItems, couponCode) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    const err = new Error('No order items provided');
    err.statusCode = 400;
    throw err;
  }

  const resolvedItems = [];
  let itemsPrice = 0;

  for (const rawItem of rawItems) {
    const qty = Number(rawItem.qty);
    if (!rawItem.product || !Number.isInteger(qty) || qty < 1 || qty > 100) {
      const err = new Error('Order items must include a valid product and integer quantity (1-100)');
      err.statusCode = 400;
      throw err;
    }

    const product = await Product.findById(rawItem.product);
    if (!product || !product.isActive) {
      const err = new Error(`Product not found or unavailable: ${rawItem.name || rawItem.product}`);
      err.statusCode = 404;
      throw err;
    }

    if (product.stock < qty) {
      const err = new Error(`${product.name} only has ${product.stock} unit(s) in stock.`);
      err.statusCode = 400;
      throw err;
    }

    const size = typeof rawItem.size === 'string' ? rawItem.size.trim() : undefined;
    const color = typeof rawItem.color === 'string' ? rawItem.color.trim() : undefined;

    let unitPrice = product.price;
    if (Array.isArray(product.variants) && product.variants.length > 0 && (size || color)) {
      const matchingVariant = product.variants.find(
        (v) => (!size || v.size === size) && (!color || v.color === color)
      );
      if (matchingVariant && Number.isFinite(matchingVariant.priceOverride)) {
        unitPrice = matchingVariant.priceOverride;
      }
    }

    itemsPrice += unitPrice * qty;
    resolvedItems.push({
      product: product._id,
      name: product.name,
      image: product.images?.[0]?.url || '',
      price: unitPrice,
      qty,
      size,
      color,
    });
  }

  const shippingPrice = itemsPrice >= 999 ? 0 : 99;

  let discountAmount = 0;
  let coupon = null;
  if (typeof couponCode === 'string' && couponCode.trim()) {
    coupon = await Coupon.findOne({ code: couponCode.trim().toUpperCase() });
    if (!coupon) {
      const err = new Error('Invalid coupon code');
      err.statusCode = 400;
      throw err;
    }
    const validity = coupon.isValid(itemsPrice);
    if (!validity.valid) {
      const err = new Error(validity.reason);
      err.statusCode = 400;
      throw err;
    }
    discountAmount = coupon.calculateDiscount(itemsPrice);
  }

  const totalPrice = Math.max(0, itemsPrice + shippingPrice - discountAmount);
  return { resolvedItems, itemsPrice, shippingPrice, discountAmount, totalPrice, coupon };
};

// @desc    Create a Razorpay order (pre-checkout)
// @route   POST /api/orders/razorpay
// @access  Private
const createRazorpayOrder = asyncHandler(async (req, res) => {
  const razorpay = getRazorpayClient();
  if (!razorpay) {
    res.status(503);
    throw new Error('Online payment gateway is not configured');
  }

  let payableAmount = 0;
  if (Array.isArray(req.body.items) && req.body.items.length > 0) {
    try {
      const computed = await resolveAuthoritativeOrderData(req.body.items, req.body.couponCode);
      payableAmount = computed.totalPrice;
    } catch (err) {
      res.status(err.statusCode || 400);
      throw err;
    }
  } else {
    payableAmount = Number(req.body.amount);
  }

  if (!Number.isFinite(payableAmount) || payableAmount <= 0) {
    res.status(400);
    throw new Error('Invalid order amount');
  }

  const options = {
    amount: Math.round(payableAmount * 100), // paise
    currency: 'INR',
    receipt: `receipt_${Date.now()}`,
  };

  const order = await razorpay.orders.create(options);
  res.json({ success: true, data: order, key: process.env.RAZORPAY_KEY_ID });
});

// @desc    Create order (after payment / COD)
// @route   POST /api/orders
// @access  Private
const createOrder = asyncHandler(async (req, res) => {
  const {
    items,
    shippingAddress,
    paymentMethod = 'cod',
    couponCode,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  } = req.body;

  if (!['razorpay', 'cod'].includes(paymentMethod)) {
    res.status(400);
    throw new Error('Invalid payment method');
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
    res.status(400);
    throw new Error('Complete shipping address is required');
  }

  let resolved;
  try {
    resolved = await resolveAuthoritativeOrderData(items, couponCode);
  } catch (err) {
    res.status(err.statusCode || 400);
    throw err;
  }

  const { resolvedItems, itemsPrice, shippingPrice, discountAmount, totalPrice, coupon } = resolved;

  // Verify Razorpay signature and amount if online payment
  let isPaid = false;
  if (paymentMethod === 'razorpay') {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      res.status(503);
      throw new Error('Online payment gateway is not configured');
    }
    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      res.status(400);
      throw new Error('Missing Razorpay payment verification details');
    }

    const body = `${razorpayOrderId}|${razorpayPaymentId}`;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');

    if (expectedSignature !== razorpaySignature) {
      res.status(400);
      throw new Error('Payment verification failed');
    }

    const duplicatePayment = await Order.exists({ 'paymentResult.razorpayPaymentId': razorpayPaymentId });
    if (duplicatePayment) {
      res.status(409);
      throw new Error('This payment has already been used for an order');
    }

    const razorpay = getRazorpayClient();
    if (razorpay) {
      const rzpOrder = await razorpay.orders.fetch(razorpayOrderId);
      if (!rzpOrder || rzpOrder.amount !== Math.round(totalPrice * 100)) {
        res.status(400);
        throw new Error('Paid amount does not match the order total');
      }
    }

    isPaid = true;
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

  const reservedItems = [];
  let couponApplied = false;
  let order;

  try {
    // Reserve stock atomically per item
    for (const item of resolvedItems) {
      const product = await Product.findOneAndUpdate(
        { _id: item.product, isActive: true, stock: { $gte: item.qty } },
        { $inc: { stock: -item.qty } },
        { new: true }
      );

      if (!product) {
        const exists = await Product.exists({ _id: item.product });
        res.status(exists ? 400 : 404);
        throw new Error(
          exists ? `${item.name || 'This product'} is out of stock.` : `Product not found: ${item.name || item.product}`
        );
      }

      reservedItems.push({ product: item.product, qty: item.qty });
    }

    if (coupon) {
      const updatedCoupon = await Coupon.findOneAndUpdate(
        {
          _id: coupon._id,
          isActive: true,
          $or: [{ usageLimit: 0 }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
        },
        { $inc: { usedCount: 1 } },
        { new: true }
      );

      if (!updatedCoupon) {
        res.status(400);
        throw new Error('Coupon usage limit reached');
      }
      couponApplied = true;
    }

    order = await Order.create({
      user: req.user._id,
      items: resolvedItems,
      shippingAddress: cleanAddress,
      paymentMethod,
      paymentResult: paymentMethod === 'razorpay'
        ? {
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature,
            status: 'paid',
          }
        : undefined,
      couponCode: coupon?.code,
      itemsPrice,
      shippingPrice,
      discountAmount,
      totalPrice,
      isPaid,
      paymentStatus: isPaid ? 'paid' : 'pending',
      paidAt: isPaid ? new Date() : undefined,
      status: 'confirmed',
    });
  } catch (error) {
    if (order) await order.deleteOne();
    if (couponApplied && coupon) {
      await Coupon.findByIdAndUpdate(coupon._id, { $inc: { usedCount: -1 } });
    }
    await Promise.all(
      reservedItems.map(({ product, qty }) => Product.findByIdAndUpdate(product, { $inc: { stock: qty } }))
    );
    throw error;
  }

  // Fire-and-forget confirmation email
  if (req.user?.email) {
    sendEmail({
      to: req.user.email,
      subject: `Order Confirmed — ${order.orderNumber}`,
      html: `<h2>Thanks for your order, ${req.user.name}!</h2><p>Your order <strong>${order.orderNumber}</strong> has been confirmed. Total: ₹${order.totalPrice}</p>`,
    });
  }

  res.status(201).json({ success: true, data: order });
});

// @desc    Get logged-in user's orders
// @route   GET /api/orders/myorders
// @access  Private
const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, data: orders });
});

// @desc    Get order by id
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }
  const ownerId = order.user?._id ? order.user._id.toString() : order.user?.toString();
  if (ownerId !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to view this order');
  }
  res.json({ success: true, data: order });
});

// @desc    Track order by order number
// @route   GET /api/orders/track/:orderNumber
// @access  Public
const trackOrder = asyncHandler(async (req, res) => {
  const orderNumber = typeof req.params.orderNumber === 'string' ? req.params.orderNumber.trim().toUpperCase() : '';
  const order = await Order.findOne({ orderNumber }).select(
    'orderNumber status trackingSteps trackingNumber courier createdAt items totalPrice'
  );
  if (!order) {
    res.status(404);
    throw new Error('No order found with that tracking number');
  }
  res.json({ success: true, data: order });
});

// @desc    Get all orders (admin)
// @route   GET /api/orders
// @access  Private/Admin
const getAllOrders = asyncHandler(async (req, res) => {
  const pageSize = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const page = Math.max(1, Number(req.query.page) || 1);
  const query = {};
  if (req.query.status && ALLOWED_ORDER_STATUSES.includes(req.query.status)) {
    query.status = req.query.status;
  }

  const search = typeof req.query.search === 'string'
    ? escapeRegex(req.query.search.trim().slice(0, 100))
    : '';
  if (search) {
    query.$or = [
      { orderNumber: { $regex: search, $options: 'i' } },
      { 'shippingAddress.fullName': { $regex: search, $options: 'i' } },
    ];
  }

  const count = await Order.countDocuments(query);
  const orders = await Order.find(query)
    .populate('user', 'name email')
    .sort({ createdAt: -1 })
    .limit(pageSize)
    .skip(pageSize * (page - 1));

  res.json({ success: true, data: orders, page, pages: Math.ceil(count / pageSize), total: count });
});

// @desc    Update order status (admin)
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  const { status, trackingNumber, courier } = req.body;
  const previousStatus = order.status;

  if (status !== undefined && !ALLOWED_ORDER_STATUSES.includes(status)) {
    res.status(400);
    throw new Error('Invalid order status');
  }

  if (status && previousStatus === 'cancelled' && status !== 'cancelled') {
    res.status(400);
    throw new Error('Cancelled orders cannot be reopened');
  }

  if (status === 'cancelled' && previousStatus !== 'cancelled') {
    await Promise.all(
      order.items.map((item) =>
        Product.findByIdAndUpdate(item.product, { $inc: { stock: item.qty } })
      )
    );

    if (order.paymentStatus === 'paid' || order.isPaid) {
      order.paymentStatus = 'refund_pending';
    }
  }

  if (status) order.status = status;
  if (typeof trackingNumber === 'string') order.trackingNumber = trackingNumber.trim();
  if (typeof courier === 'string') order.courier = courier.trim();

  const stepMap = {
    confirmed: 0,
    packed: 1,
    shipped: 2,
    out_for_delivery: 3,
    delivered: 4,
  };

  if (stepMap[status] !== undefined) {
    for (let i = 0; i <= stepMap[status]; i++) {
      if (order.trackingSteps[i]) {
        order.trackingSteps[i].completed = true;
        order.trackingSteps[i].completedAt = order.trackingSteps[i].completedAt || new Date();
      }
    }
  }

  if (status === 'cancelled' && !order.trackingSteps.some((s) => s.label === 'Cancelled')) {
    order.trackingSteps.push({
      label: 'Cancelled',
      completed: true,
      completedAt: new Date(),
    });
  }

  if (status === 'delivered') {
    order.deliveredAt = new Date();
  }

  const updated = await order.save();
  if (updated.user?.email) {
    await sendEmail({
      to: updated.user.email,
      subject: `Order ${updated.orderNumber} Updated`,
      html: `
        <h2>Your order status has changed.</h2>
        <p>New Status: <strong>${updated.status}</strong></p>
      `,
    });
  }
  res.json({ success: true, data: updated });
});

// @desc    Get revenue / dashboard analytics (admin)
// @route   GET /api/orders/stats/dashboard
// @access  Private/Admin
const getDashboardStats = asyncHandler(async (req, res) => {
  const totalRevenue = await Order.aggregate([
    { $match: paidOrderQuery },
    { $group: { _id: null, total: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
  ]);
  const totalOrders = await Order.countDocuments();
  const totalCustomers = await Order.distinct('user').then((arr) => arr.length);
  const avgOrderValue = totalRevenue[0]?.count > 0
    ? totalRevenue[0].total / totalRevenue[0].count
    : 0;

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const revenueTrend = await Order.aggregate([
    { $match: { ...paidOrderQuery, createdAt: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        revenue: { $sum: '$totalPrice' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  res.json({
    success: true,
    data: {
      totalRevenue: totalRevenue[0]?.total || 0,
      totalOrders,
      totalCustomers,
      avgOrderValue: Math.round(avgOrderValue),
      revenueTrend,
    },
  });
});

// @desc    Cancel order (customer)
// @route   PUT /api/orders/:id/cancel
// @access  Private
const cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (order.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized');
  }

  if (!['pending', 'confirmed', 'packed'].includes(order.status)) {
    res.status(400);
    throw new Error('This order cannot be cancelled');
  }

  await Promise.all(
    order.items.map((item) =>
      Product.findByIdAndUpdate(item.product, { $inc: { stock: item.qty } })
    )
  );

  if (order.couponCode) {
    await Coupon.findOneAndUpdate(
      { code: order.couponCode, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } }
    );
  }

  order.status = 'cancelled';

  if (order.paymentStatus === 'paid' || order.isPaid) {
    order.paymentStatus = 'refund_pending';
  }

  if (!order.trackingSteps.some((s) => s.label === 'Cancelled')) {
    order.trackingSteps.push({
      label: 'Cancelled',
      completed: true,
      completedAt: new Date(),
    });
  }

  await order.save();

  res.json({
    success: true,
    message: 'Order cancelled successfully',
    data: order,
  });
});

module.exports = {
  createRazorpayOrder,
  createOrder,
  getMyOrders,
  getOrderById,
  trackOrder,
  getAllOrders,
  updateOrderStatus,
  getDashboardStats,
  cancelOrder,
};
