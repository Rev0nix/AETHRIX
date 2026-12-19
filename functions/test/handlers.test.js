const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const razorpayModulePath = require.resolve('razorpay');
require(razorpayModulePath);
let activeRazorpayMock = {
  orders: {
    create: async ({ amount, currency, receipt }) => ({ id: 'order_rzp_mock', amount, currency, receipt }),
    fetch: async (id) => ({ id, amount: 0, currency: 'INR' }),
  },
  payments: {
    fetch: async (id) => ({ id, order_id: 'order_rzp_mock', amount: 0, currency: 'INR', status: 'captured' }),
  },
};
require.cache[razorpayModulePath].exports = function MockRazorpay() {
  return activeRazorpayMock;
};

const supabaseModulePath = require.resolve('@supabase/supabase-js');
require(supabaseModulePath);
let activeSupabaseMockFactory = () => ({
  storage: {
    from: (bucket) => ({
      upload: async () => ({ error: null }),
      getPublicUrl: (path) => ({
        data: { publicUrl: `https://vltmyhcqiklzhhdtseei.supabase.co/storage/v1/object/public/${bucket}/${path}` },
      }),
      remove: async () => ({ error: null }),
    }),
  },
});
require.cache[supabaseModulePath].exports = {
  createClient: (...args) => activeSupabaseMockFactory(...args),
};

const {
  ALLOWED_CATEGORIES,
  makeSlug,
  buildSearchTokens,
  pickProductFields,
} = require('../src/utils/productHelpers');
const { evaluateCoupon, validateCouponHandler } = require('../src/handlers/coupons');
const { db, auth, storage } = require('../src/firebase');
const { requireAuth, requireAdmin } = require('../src/utils/auth');
const { submitContactMessageHandler } = require('../src/handlers/contact');
const {
  adminCreateProductHandler,
  adminUpdateProductHandler,
  adminUploadProductImageHandler,
  adminDeleteProductImageHandler,
  adminDeleteProductHandler,
} = require('../src/handlers/products');
const { adminUpdateUserHandler } = require('../src/handlers/auth');
const {
  createRazorpayOrderHandler,
  createOrderHandler,
  cancelOrderHandler,
  adminUpdateOrderStatusHandler,
  adminGetDashboardStatsHandler,
  trackOrderHandler,
  razorpayWebhookHandler,
} = require('../src/handlers/orders');
const { validateRecords, shouldSkipExistingPath } = require('../../migration/migrateMongoToFirestore');

function createMockFirestore(initialCollections = {}) {
  const store = new Map();
  for (const [col, docs] of Object.entries(initialCollections)) {
    const colMap = new Map();
    for (const [id, data] of Object.entries(docs)) {
      colMap.set(id, structuredClone(data));
    }
    store.set(col, colMap);
  }

  function getColMap(name) {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  }

  function applyUpdate(existing, updates) {
    const next = structuredClone(existing || {});
    for (const [k, v] of Object.entries(updates)) {
      let val = v;
      if (v && typeof v === 'object' && v.constructor?.name === 'NumericIncrementTransform') {
        val = Number(next[k] || 0) + Number(v.operand || 0);
      } else if (v && typeof v === 'object' && v.constructor?.name === 'ServerTimestampTransform') {
        val = new Date();
      }
      if (k.includes('.')) {
        const parts = k.split('.');
        let cur = next;
        for (let i = 0; i < parts.length - 1; i += 1) {
          cur[parts[i]] = cur[parts[i]] || {};
          cur = cur[parts[i]];
        }
        cur[parts[parts.length - 1]] = val;
      } else {
        next[k] = val;
      }
    }
    return next;
  }

  function makeDocRef(colName, id) {
    const docId = id || `auto_${Math.random().toString(36).slice(2, 10)}`;
    return {
      id: docId,
      _col: colName,
      async get() {
        const m = getColMap(colName);
        return {
          id: docId,
          exists: m.has(docId),
          ref: this,
          data: () => (m.has(docId) ? structuredClone(m.get(docId)) : undefined),
        };
      },
      async set(data, opts) {
        const m = getColMap(colName);
        const clean = applyUpdate(opts?.merge && m.has(docId) ? m.get(docId) : {}, data);
        m.set(docId, clean);
      },
      async update(updates) {
        const m = getColMap(colName);
        m.set(docId, applyUpdate(m.get(docId) || {}, updates));
      },
      async delete() {
        getColMap(colName).delete(docId);
      },
    };
  }

  function makeQuery(colName, filters = [], lim = Infinity) {
    return {
      where(field, op, val) {
        return makeQuery(colName, [...filters, { field, op, val }], lim);
      },
      orderBy() {
        return this;
      },
      limit(n) {
        return makeQuery(colName, filters, n);
      },
      async get() {
        const m = getColMap(colName);
        const docs = [];
        for (const [id, data] of m.entries()) {
          const matches = filters.every(({ field, op, val }) => {
            const actual = field.split('.').reduce((acc, part) => acc?.[part], data);
            return op === '==' ? actual === val : true;
          });
          if (matches) {
            docs.push({
              id,
              exists: true,
              ref: makeDocRef(colName, id),
              data: () => structuredClone(data),
            });
          }
          if (docs.length >= lim) break;
        }
        return { empty: docs.length === 0, size: docs.length, docs };
      },
    };
  }

  return {
    store,
    collection(name) {
      return {
        doc: (id) => makeDocRef(name, id),
        add: async (data) => {
          const ref = makeDocRef(name);
          await ref.set(data);
          return ref;
        },
        where: (f, op, v) => makeQuery(name, [{ field: f, op, val: v }]),
        orderBy: () => makeQuery(name),
        limit: (n) => makeQuery(name, [], n),
      };
    },
    async runTransaction(fn) {
      let hasWritten = false;
      const tx = {
        get: (ref) => {
          if (hasWritten) {
            throw new Error('Firestore transactions require all reads to be executed before all writes.');
          }
          return ref.get();
        },
        set: (ref, data, opts) => {
          hasWritten = true;
          return ref.set(data, opts);
        },
        update: (ref, updates) => {
          hasWritten = true;
          return ref.update(updates);
        },
      };
      return fn(tx);
    },
  };
}

test('productHelpers: makeSlug generates stable lower-case slug with suffix', () => {
  const slug = makeSlug('Pulse Wireless Earbuds Pro!');
  assert.match(slug, /^pulse-wireless-earbuds-pro-[a-z0-9]{5}$/);
});

test('productHelpers: buildSearchTokens produces lowercase prefixes without duplicates', () => {
  const tokens = buildSearchTokens({
    name: 'Nova Smartwatch X2',
    brand: 'AETHRIX',
    category: 'electronics',
    tags: ['wearable'],
  });
  assert.ok(tokens.includes('nova'));
  assert.ok(tokens.includes('sm'));
  assert.ok(tokens.includes('smartwatch'));
  assert.ok(tokens.includes('wearable'));
  assert.equal(new Set(tokens).size, tokens.length);
});

test('productHelpers: pickProductFields strips unallowed fields (mass assignment guard)', () => {
  const clean = pickProductFields({
    name: 'Test Item',
    price: 999,
    category: 'electronics',
    role: 'admin',
    injectedField: true,
  });
  assert.equal(clean.name, 'Test Item');
  assert.equal(clean.price, 999);
  assert.equal(clean.role, undefined);
  assert.equal(clean.injectedField, undefined);
  assert.ok(ALLOWED_CATEGORIES.includes(clean.category));
});

test('evaluateCoupon: enforces active, expiry, usageLimit, minOrderValue, and maxDiscount', () => {
  assert.deepEqual(evaluateCoupon({ isActive: false }, 2000), {
    valid: false,
    reason: 'Coupon is inactive',
  });

  assert.deepEqual(
    evaluateCoupon({ isActive: true, expiresAt: new Date(Date.now() - 10000) }, 2000),
    { valid: false, reason: 'Coupon has expired' }
  );

  assert.deepEqual(
    evaluateCoupon({ isActive: true, usageLimit: 5, usedCount: 5 }, 2000),
    { valid: false, reason: 'Coupon usage limit reached' }
  );

  assert.deepEqual(
    evaluateCoupon({ isActive: true, minOrderValue: 1500, type: 'flat', value: 200 }, 1000),
    { valid: false, reason: 'Minimum order value is ₹1500' }
  );

  assert.deepEqual(
    evaluateCoupon({ isActive: true, type: 'percent', value: 20, maxDiscount: 500, minOrderValue: 1000 }, 4000),
    { valid: true, discount: 500 }
  );

  assert.deepEqual(evaluateCoupon({ isActive: true, type: 'flat', value: 1000 }, 400), {
    valid: true,
    discount: 400,
  });
});

test('auth & admin authorization: rejects unauthenticated, disabled, and non-admin callers', async (t) => {
  const origCollection = db.collection.bind(db);
  t.after(() => {
    db.collection = origCollection;
  });

  await assert.rejects(() => requireAuth({}), { message: 'Authentication required.' });

  const mock = createMockFirestore({
    users: {
      'disabled-uid': { isActive: false, role: 'customer' },
      'cust-uid': { isActive: true, role: 'customer' },
      'admin-uid': { isActive: true, role: 'admin' },
    },
  });
  db.collection = mock.collection.bind(mock);

  await assert.rejects(
    () => requireAuth({ auth: { uid: 'disabled-uid', token: {} } }),
    { message: 'This account has been deactivated.' }
  );

  await assert.rejects(
    () => requireAdmin({ auth: { uid: 'cust-uid', token: { role: 'customer' } } }),
    { message: 'Admin privileges required.' }
  );

  const adminCtx = await requireAdmin({
    auth: { uid: 'admin-uid', token: { role: 'admin', admin: true } },
  });
  assert.equal(adminCtx.uid, 'admin-uid');
});

test('contact validation: rejects invalid name, email, and short message', async () => {
  await assert.rejects(
    () => submitContactMessageHandler({ data: { name: '', email: 'a@b.com', message: 'Hello world' } }),
    { message: 'Please provide a valid name (max 120 characters).' }
  );
  await assert.rejects(
    () => submitContactMessageHandler({ data: { name: 'Alice', email: 'not-an-email', message: 'Hello world' } }),
    { message: 'Please provide a valid email address.' }
  );
  await assert.rejects(
    () => submitContactMessageHandler({ data: { name: 'Alice', email: 'alice@example.com', message: 'Hi' } }),
    { message: 'Message must be between 5 and 3000 characters.' }
  );
});

test('adminCreateProductHandler & adminUpdateProductHandler: preserve slug and validate fields', async (t) => {
  const origCollection = db.collection.bind(db);
  t.after(() => {
    db.collection = origCollection;
  });

  const mock = createMockFirestore({
    users: { 'admin-1': { isActive: true, role: 'admin' } },
    products: {
      p1: {
        name: 'Old Name',
        slug: 'old-name-abc12',
        description: 'Desc',
        category: 'electronics',
        price: 1000,
        stock: 5,
        isActive: true,
      },
    },
  });
  db.collection = mock.collection.bind(mock);

  await assert.rejects(
    () =>
      adminCreateProductHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { name: 'Item', description: 'Desc', category: 'invalid-cat', price: 100 },
      }),
    { message: 'Invalid category: invalid-cat' }
  );

  const updated = await adminUpdateProductHandler({
    auth: { uid: 'admin-1', token: { admin: true } },
    data: { id: 'p1', name: 'Renamed Product', price: 1299 },
  });
  assert.equal(updated.slug, 'old-name-abc12');
  assert.equal(updated.price, 1299);
});

test('Order lifecycle: authoritative pricing, duplicate productId stock aggregation, coupon usage, cancel restoration, and admin status rules', async (t) => {
  const origCollection = db.collection.bind(db);
  const origRunTx = db.runTransaction.bind(db);
  t.after(() => {
    db.collection = origCollection;
    db.runTransaction = origRunTx;
  });

  const mock = createMockFirestore({
    users: {
      u1: { name: 'Alice', email: 'alice@example.com', isActive: true, role: 'customer' },
      u2: { name: 'Bob', email: 'bob@example.com', isActive: true, role: 'customer' },
      admin1: { name: 'Admin', email: 'admin@aethrix.in', isActive: true, role: 'admin' },
    },
    products: {
      tee: {
        name: 'Drift Tee',
        category: 'fashion',
        price: 1000,
        stock: 4,
        isActive: true,
        images: [{ url: 'https://example.com/tee.png' }],
      },
    },
    coupons: {
      SAVE10: {
        code: 'SAVE10',
        type: 'percent',
        value: 10,
        minOrderValue: 500,
        usageLimit: 5,
        usedCount: 0,
        isActive: true,
      },
    },
  });
  db.collection = mock.collection.bind(mock);
  db.runTransaction = mock.runTransaction.bind(mock);
  db.recursiveDelete = async (ref) => {
    await ref.delete();
  };

  // Attempting to buy 2 (size M) + 3 (size L) of same product when stock=4 must fail!
  await assert.rejects(
    () =>
      createOrderHandler({
        auth: { uid: 'u1', token: { email: 'alice@example.com' } },
        data: {
          paymentMethod: 'cod',
          items: [
            { product: 'tee', qty: 2, size: 'M', price: 1 },
            { product: 'tee', qty: 3, size: 'L', price: 1 },
          ],
          shippingAddress: {
            fullName: 'Alice',
            phone: '9999999999',
            line1: '123 MG Road',
            city: 'Bengaluru',
            state: 'KA',
            pincode: '560001',
          },
        },
      }),
    { message: 'Drift Tee only has 4 unit(s) in stock.' }
  );

  // Tampered client price (price: 1) must be ignored in favor of DB price (1000 * 2 = 2000 - 10% = 1800)
  const order = await createOrderHandler({
    auth: { uid: 'u1', token: { email: 'alice@example.com' } },
    data: {
      paymentMethod: 'cod',
      couponCode: 'save10',
      items: [{ product: 'tee', qty: 2, size: 'M', price: 1 }],
      shippingAddress: {
        fullName: 'Alice',
        phone: '9999999999',
        line1: '123 MG Road',
        city: 'Bengaluru',
        state: 'KA',
        pincode: '560001',
      },
    },
  });

  assert.equal(order.itemsPrice, 2000);
  assert.equal(order.shippingPrice, 0);
  assert.equal(order.discountAmount, 200);
  assert.equal(order.totalPrice, 1800);
  assert.equal(mock.store.get('products').get('tee').stock, 2);
  assert.equal(mock.store.get('coupons').get('SAVE10').usedCount, 1);

  // Track order returns non-PII projection only
  const tracked = await trackOrderHandler({
    data: { orderNumber: order.orderNumber },
    rawRequest: { ip: '127.0.0.1' },
  });
  assert.equal(tracked.orderNumber, order.orderNumber);
  assert.equal(tracked.shippingAddress, undefined);
  assert.equal(tracked.userEmail, undefined);

  // Another customer cannot cancel Alice's order
  await assert.rejects(
    () => cancelOrderHandler({ auth: { uid: 'u2', token: {} }, data: { orderId: order.id } }),
    { message: 'Not authorized to cancel this order.' }
  );

  // Alice cancels order -> stock and coupon usage restored
  const cancelled = await cancelOrderHandler({
    auth: { uid: 'u1', token: {} },
    data: { orderId: order.id },
  });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(mock.store.get('products').get('tee').stock, 4);
  assert.equal(mock.store.get('coupons').get('SAVE10').usedCount, 0);

  // Admin cannot reopen a cancelled order
  await assert.rejects(
    () =>
      adminUpdateOrderStatusHandler({
        auth: { uid: 'admin1', token: { admin: true } },
        data: { orderId: order.id, status: 'shipped' },
      }),
    { message: 'Cancelled orders cannot be reopened.' }
  );
});

test('Razorpay payment verification & webhook replay protection', async (t) => {
  const origCollection = db.collection.bind(db);
  const origRunTx = db.runTransaction.bind(db);
  const origSecret = process.env.RAZORPAY_KEY_SECRET;
  const origWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  t.after(() => {
    db.collection = origCollection;
    db.runTransaction = origRunTx;
    if (origSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = origSecret;
    if (origWebhookSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = origWebhookSecret;
  });

  const mock = createMockFirestore({
    users: { u1: { name: 'Alice', email: 'alice@example.com', isActive: true, role: 'customer' } },
    orders: {
      ord1: {
        orderNumber: 'AX2026-RZP001',
        userId: 'u1',
        paymentMethod: 'razorpay',
        paymentResult: { razorpayOrderId: 'order_rzp_1', status: 'paid' },
        paymentStatus: 'paid',
        isPaid: true,
      },
    },
  });
  db.collection = mock.collection.bind(mock);
  db.runTransaction = mock.runTransaction.bind(mock);
  db.recursiveDelete = async (ref) => {
    await ref.delete();
  };

  process.env.RAZORPAY_KEY_ID = 'rzp_test_123';
  process.env.RAZORPAY_KEY_SECRET = 'test_secret';
  await assert.rejects(
    () =>
      createOrderHandler({
        auth: { uid: 'u1', token: {} },
        data: {
          paymentMethod: 'razorpay',
          items: [{ product: 'p1', qty: 1 }],
          shippingAddress: {
            fullName: 'Alice',
            phone: '9999999999',
            line1: '123 MG Road',
            city: 'Bengaluru',
            state: 'KA',
            pincode: '560001',
          },
          razorpayOrderId: 'order_1',
          razorpayPaymentId: 'pay_1',
          razorpaySignature: 'tampered_signature',
        },
      }),
    { message: 'Payment verification failed.' }
  );

  process.env.RAZORPAY_WEBHOOK_SECRET = 'wh_secret';
  const payloadObj = { event: 'refund.processed', payload: { payment: { entity: { order_id: 'order_rzp_1' } } } };
  const raw = JSON.stringify(payloadObj);
  const validSig = crypto.createHmac('sha256', 'wh_secret').update(raw).digest('hex');

  const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(c) {
      this.statusCode = c;
      return this;
    },
    json(b) {
      this.body = b;
      return this;
    },
  });

  // Invalid webhook signature rejected
  const badRes = makeRes();
  await razorpayWebhookHandler(
    { method: 'POST', headers: { 'x-razorpay-signature': 'wrong' }, rawBody: Buffer.from(raw), body: payloadObj },
    badRes
  );
  assert.equal(badRes.statusCode, 400);

  // First valid webhook processed
  const okRes1 = makeRes();
  await razorpayWebhookHandler(
    {
      method: 'POST',
      headers: { 'x-razorpay-signature': validSig, 'x-razorpay-event-id': 'evt_1' },
      rawBody: Buffer.from(raw),
      body: payloadObj,
    },
    okRes1
  );
  assert.equal(okRes1.statusCode, 200);
  assert.equal(okRes1.body.duplicate, false);
  assert.equal(mock.store.get('orders').get('ord1').paymentStatus, 'refunded');

  // Replayed webhook with same event ID detected and ignored
  const okRes2 = makeRes();
  await razorpayWebhookHandler(
    {
      method: 'POST',
      headers: { 'x-razorpay-signature': validSig, 'x-razorpay-event-id': 'evt_1' },
      rawBody: Buffer.from(raw),
      body: payloadObj,
    },
    okRes2
  );
  assert.equal(okRes2.statusCode, 200);
  assert.equal(okRes2.body.duplicate, true);

  // Out-of-order payment.captured cannot overwrite refunded state
  const capturePayload = { event: 'payment.captured', payload: { payment: { entity: { order_id: 'order_rzp_1' } } } };
  const captureRaw = JSON.stringify(capturePayload);
  const captureSig = crypto.createHmac('sha256', 'wh_secret').update(captureRaw).digest('hex');
  const capRes = makeRes();
  await razorpayWebhookHandler(
    {
      method: 'POST',
      headers: { 'x-razorpay-signature': captureSig, 'x-razorpay-event-id': 'evt_2' },
      rawBody: Buffer.from(captureRaw),
      body: capturePayload,
    },
    capRes
  );
  assert.equal(capRes.statusCode, 200);
  assert.equal(mock.store.get('orders').get('ord1').paymentStatus, 'refunded');
});

test('validateCouponHandler & adminGetDashboardStatsHandler: coupon validation & revenue analytics aggregation', async (t) => {
  const origCollection = db.collection.bind(db);
  t.after(() => {
    db.collection = origCollection;
  });

  const now = new Date();
  const mock = createMockFirestore({
    users: {
      u1: { isActive: true, role: 'customer' },
      admin1: { isActive: true, role: 'admin' },
    },
    coupons: {
      SAVE20: { code: 'SAVE20', type: 'percent', value: 20, maxDiscount: 300, minOrderValue: 500, isActive: true },
    },
    orders: {
      o1: { userId: 'u1', paymentStatus: 'paid', isPaid: true, totalPrice: 2000, createdAt: now },
      o2: { userId: 'u2', paymentStatus: 'cod_pending', isPaid: false, totalPrice: 999, createdAt: now },
    },
  });
  db.collection = mock.collection.bind(mock);

  const valid = await validateCouponHandler({
    auth: { uid: 'u1', token: {} },
    data: { code: 'save20', orderValue: 2000 },
  });
  assert.equal(valid.code, 'SAVE20');
  assert.equal(valid.discount, 300);

  const stats = await adminGetDashboardStatsHandler({
    auth: { uid: 'admin1', token: { admin: true } },
  });
  assert.equal(stats.totalOrders, 2);
  assert.equal(stats.totalCustomers, 2);
  assert.equal(stats.totalRevenue, 2000);
  assert.equal(stats.avgOrderValue, 2000);
  assert.equal(stats.revenueTrend.length, 1);
  assert.equal(stats.revenueTrend[0].orders, 1);
});

test('adminUpdateUserHandler: prevents self-demotion and syncs Auth disabled + custom claims', async (t) => {
  const origCollection = db.collection.bind(db);
  const origUpdateUser = auth.updateUser.bind(auth);
  const origSetClaims = auth.setCustomUserClaims.bind(auth);
  t.after(() => {
    db.collection = origCollection;
    auth.updateUser = origUpdateUser;
    auth.setCustomUserClaims = origSetClaims;
  });

  const mock = createMockFirestore({
    users: {
      admin1: { name: 'Admin', email: 'a@aethrix.in', isActive: true, role: 'admin' },
      u1: { name: 'Bob', email: 'b@example.com', isActive: true, role: 'customer' },
    },
  });
  db.collection = mock.collection.bind(mock);

  const authCalls = [];
  const claimCalls = [];
  auth.updateUser = async (uid, payload) => authCalls.push({ uid, payload });
  auth.setCustomUserClaims = async (uid, claims) => claimCalls.push({ uid, claims });

  await assert.rejects(
    () =>
      adminUpdateUserHandler({
        auth: { uid: 'admin1', token: { admin: true } },
        data: { uid: 'admin1', role: 'customer' },
      }),
    { message: 'Admins cannot demote themselves.' }
  );

  const updated = await adminUpdateUserHandler({
    auth: { uid: 'admin1', token: { admin: true } },
    data: { uid: 'u1', isActive: false, role: 'admin' },
  });
  assert.equal(updated.isActive, false);
  assert.equal(updated.role, 'admin');
  assert.deepEqual(authCalls, [{ uid: 'u1', payload: { disabled: true } }]);
  assert.deepEqual(claimCalls, [{ uid: 'u1', claims: { role: 'admin', admin: true } }]);
});

test('Razorpay flow regression: missing keys, currency mismatch, valid verified order + duplicate replay block + read-before-write transaction check', async (t) => {
  const origCollection = db.collection.bind(db);
  const origRunTx = db.runTransaction.bind(db);
  const origKeyId = process.env.RAZORPAY_KEY_ID;
  const origKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const origMock = activeRazorpayMock;
  t.after(() => {
    db.collection = origCollection;
    db.runTransaction = origRunTx;
    activeRazorpayMock = origMock;
    if (origKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = origKeyId;
    if (origKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = origKeySecret;
  });

  const mock = createMockFirestore({
    users: {
      u1: { name: 'Alice', email: 'alice@example.com', isActive: true, role: 'customer' },
      admin1: { name: 'Admin', email: 'admin@aethrix.in', isActive: true, role: 'admin' },
    },
    products: {
      tee: { name: 'Drift Tee', category: 'fashion', price: 1000, stock: 5, isActive: true, images: [] },
    },
    coupons: {
      FLAT100: { code: 'FLAT100', type: 'flat', value: 100, minOrderValue: 500, usageLimit: 10, usedCount: 1, isActive: true },
    },
  });
  db.collection = mock.collection.bind(mock);
  db.runTransaction = mock.runTransaction.bind(mock);
  db.recursiveDelete = async (ref) => {
    await ref.delete();
  };

  // 1. Fails closed when RAZORPAY_KEY_ID is missing
  delete process.env.RAZORPAY_KEY_ID;
  process.env.RAZORPAY_KEY_SECRET = 'sec_1';
  const sigForOrder = crypto.createHmac('sha256', 'sec_1').update('order_rzp_ok|pay_rzp_ok').digest('hex');
  await assert.rejects(
    () =>
      createOrderHandler({
        auth: { uid: 'u1', token: {} },
        data: {
          paymentMethod: 'razorpay',
          items: [{ product: 'tee', qty: 1 }],
          shippingAddress: { fullName: 'Alice', phone: '9999999999', line1: 'MG Rd', city: 'Blr', state: 'KA', pincode: '560001' },
          razorpayOrderId: 'order_rzp_ok',
          razorpayPaymentId: 'pay_rzp_ok',
          razorpaySignature: sigForOrder,
        },
      }),
    { message: 'Razorpay payment gateway is not configured.' }
  );

  // Restore keys and configure mock Razorpay
  process.env.RAZORPAY_KEY_ID = 'rzp_test_ok';
  process.env.RAZORPAY_KEY_SECRET = 'sec_1';

  // 2. createRazorpayOrderHandler computes authoritative total (2 * 1000 + 0 shipping - 100 = 1900 INR = 190000 paise)
  let createdRzpPayload = null;
  activeRazorpayMock = {
    orders: {
      create: async (payload) => {
        createdRzpPayload = payload;
        return { id: 'order_rzp_ok', ...payload };
      },
      fetch: async (id) => ({ id, amount: 190000, currency: 'USD' }),
    },
    payments: {
      fetch: async (id) => ({ id, order_id: 'order_rzp_ok', amount: 190000, currency: 'INR', status: 'captured' }),
    },
  };

  const rzpOrderResp = await createRazorpayOrderHandler({
    auth: { uid: 'u1', token: {} },
    data: {
      items: [
        { product: 'tee', qty: 1, size: 'M' },
        { product: 'tee', qty: 1, size: 'L' },
      ],
      couponCode: 'FLAT100',
    },
  });
  assert.equal(createdRzpPayload.amount, 190000);
  assert.equal(createdRzpPayload.currency, 'INR');
  assert.equal(rzpOrderResp.key, 'rzp_test_ok');

  // 3. Rejects invalid currency from Razorpay
  await assert.rejects(
    () =>
      createOrderHandler({
        auth: { uid: 'u1', token: {} },
        data: {
          paymentMethod: 'razorpay',
          items: [
            { product: 'tee', qty: 1, size: 'M' },
            { product: 'tee', qty: 1, size: 'L' },
          ],
          couponCode: 'FLAT100',
          shippingAddress: { fullName: 'Alice', phone: '9999999999', line1: 'MG Rd', city: 'Blr', state: 'KA', pincode: '560001' },
          razorpayOrderId: 'order_rzp_ok',
          razorpayPaymentId: 'pay_rzp_ok',
          razorpaySignature: sigForOrder,
        },
      }),
    { message: 'Paid amount or currency does not match order total.' }
  );

  // 4. Valid Razorpay order creation passes strict read-before-write transaction, decrements stock & coupon, creates lock
  activeRazorpayMock.orders.fetch = async (id) => ({ id, amount: 190000, currency: 'INR' });
  const created = await createOrderHandler({
    auth: { uid: 'u1', token: {} },
    data: {
      paymentMethod: 'razorpay',
      items: [
        { product: 'tee', qty: 1, size: 'M' },
        { product: 'tee', qty: 1, size: 'L' },
      ],
      couponCode: 'FLAT100',
      shippingAddress: { fullName: 'Alice', phone: '9999999999', line1: 'MG Rd', city: 'Blr', state: 'KA', pincode: '560001' },
      razorpayOrderId: 'order_rzp_ok',
      razorpayPaymentId: 'pay_rzp_ok',
      razorpaySignature: sigForOrder,
    },
  });
  assert.equal(created.isPaid, true);
  assert.equal(created.totalPrice, 1900);
  assert.equal(mock.store.get('products').get('tee').stock, 3);
  assert.equal(mock.store.get('coupons').get('FLAT100').usedCount, 2);
  assert.ok(mock.store.get('razorpayPayments').has('pay_rzp_ok'));

  // 5. Rejects duplicate payment replay
  await assert.rejects(
    () =>
      createOrderHandler({
        auth: { uid: 'u1', token: {} },
        data: {
          paymentMethod: 'razorpay',
          items: [
            { product: 'tee', qty: 1, size: 'M' },
            { product: 'tee', qty: 1, size: 'L' },
          ],
          couponCode: 'FLAT100',
          shippingAddress: { fullName: 'Alice', phone: '9999999999', line1: 'MG Rd', city: 'Blr', state: 'KA', pincode: '560001' },
          razorpayOrderId: 'order_rzp_ok',
          razorpayPaymentId: 'pay_rzp_ok',
          razorpaySignature: sigForOrder,
        },
      }),
    { message: 'This payment has already been used for an order.' }
  );

  // 6. Customer cancel of paid coupon order with duplicate product lines passes strict read-before-write & restores both stock & coupon
  const cancelled = await cancelOrderHandler({
    auth: { uid: 'u1', token: {} },
    data: { orderId: created.id },
  });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.paymentStatus, 'refund_pending');
  assert.equal(mock.store.get('products').get('tee').stock, 5);
  assert.equal(mock.store.get('coupons').get('FLAT100').usedCount, 1);

  // 7. Admin cancellation of a coupon order restores aggregated stock & coupon usage too
  const sig2 = crypto.createHmac('sha256', 'sec_1').update('order_rzp_ok|pay_rzp_2').digest('hex');
  activeRazorpayMock.payments.fetch = async (id) => ({ id, order_id: 'order_rzp_ok', amount: 190000, currency: 'INR', status: 'captured' });
  const created2 = await createOrderHandler({
    auth: { uid: 'u1', token: {} },
    data: {
      paymentMethod: 'razorpay',
      items: [
        { product: 'tee', qty: 1, size: 'M' },
        { product: 'tee', qty: 1, size: 'L' },
      ],
      couponCode: 'FLAT100',
      shippingAddress: { fullName: 'Alice', phone: '9999999999', line1: 'MG Rd', city: 'Blr', state: 'KA', pincode: '560001' },
      razorpayOrderId: 'order_rzp_ok',
      razorpayPaymentId: 'pay_rzp_2',
      razorpaySignature: sig2,
    },
  });
  assert.equal(mock.store.get('products').get('tee').stock, 3);
  assert.equal(mock.store.get('coupons').get('FLAT100').usedCount, 2);

  const adminCancelled = await adminUpdateOrderStatusHandler({
    auth: { uid: 'admin1', token: { admin: true } },
    data: { orderId: created2.id, status: 'cancelled' },
  });
  assert.equal(adminCancelled.status, 'cancelled');
  assert.equal(adminCancelled.paymentStatus, 'refund_pending');
  assert.equal(mock.store.get('products').get('tee').stock, 5);
  assert.equal(mock.store.get('coupons').get('FLAT100').usedCount, 1);
});

test('Mock transaction guard: explicit verification that read-after-write fails in createMockFirestore', async () => {
  const mock = createMockFirestore({ products: { p1: { stock: 1 } } });
  await assert.rejects(
    () =>
      mock.runTransaction(async (tx) => {
        tx.update(mock.collection('products').doc('p1'), { stock: 0 });
        await tx.get(mock.collection('products').doc('p1'));
      }),
    { message: 'Firestore transactions require all reads to be executed before all writes.' }
  );
});

test('migration helpers: validates malformed records and subcollection skip vs --overwrite', () => {
  const existing = new Set(['products/p1/reviews/u1', 'users/u1/wishlist/p1']);
  assert.equal(shouldSkipExistingPath('products/p1/reviews/u1', existing, false), true);
  assert.equal(shouldSkipExistingPath('products/p1/reviews/u1', existing, true), false);
  assert.equal(shouldSkipExistingPath('users/u1/wishlist/p2', existing, false), false);

  const res = validateRecords({
    users: [{ _id: '1', email: 'ok@example.com' }, { _id: '2', email: 'bad' }],
    products: [{ _id: 'p1', name: 'Prod', category: 'electronics', price: 100 }],
    orders: [],
    reviews: [],
    coupons: [],
    wishlists: [],
    contacts: [],
  });
  assert.equal(res.validUsers.length, 1);
  assert.equal(res.warnings.length, 1);
});

test('Supabase Storage image upload & deletion: auth, validation, magic bytes, rollback, and legacy preservation', async (t) => {
  const origCollection = db.collection.bind(db);
  const origRunTx = db.runTransaction.bind(db);
  const origRecursiveDelete = db.recursiveDelete.bind(db);
  const origBucket = storage.bucket.bind(storage);
  const prevUrl = process.env.SUPABASE_URL;
  const prevBucket = process.env.SUPABASE_STORAGE_BUCKET;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const origFactory = activeSupabaseMockFactory;

  process.env.SUPABASE_URL = 'https://vltmyhcqiklzhhdtseei.supabase.co';
  process.env.SUPABASE_STORAGE_BUCKET = 'product-images';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock_supabase_service_key_for_tests';

  t.after(() => {
    db.collection = origCollection;
    db.runTransaction = origRunTx;
    db.recursiveDelete = origRecursiveDelete;
    storage.bucket = origBucket;
    activeSupabaseMockFactory = origFactory;
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevBucket === undefined) delete process.env.SUPABASE_STORAGE_BUCKET;
    else process.env.SUPABASE_STORAGE_BUCKET = prevBucket;
    if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  });

  const mock = createMockFirestore({
    users: {
      'cust-1': { isActive: true, role: 'customer' },
      'admin-1': { isActive: true, role: 'admin' },
    },
    products: {
      'prod-1': {
        name: 'Chronos Watch',
        category: 'electronics',
        price: 4999,
        stock: 10,
        isActive: true,
        images: [{ url: 'https://m.media-amazon.com/images/I/watch.jpg', alt: 'Amazon Watch' }],
      },
      'prod-legacy': {
        name: 'Mixed Product',
        category: 'electronics',
        price: 1999,
        stock: 5,
        isActive: true,
        images: [
          { url: 'https://m.media-amazon.com/images/I/external.jpg', alt: 'Amazon' },
          { url: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg', publicId: 'sample', alt: 'Cloudinary' },
          {
            url: 'https://firebasestorage.googleapis.com/v0/b/demo/o/products%2Fprod-legacy%2Ffb.png',
            storagePath: 'products/prod-legacy/fb.png',
            alt: 'Legacy Firebase',
          },
          {
            url: 'https://vltmyhcqiklzhhdtseei.supabase.co/storage/v1/object/public/product-images/products/prod-legacy/supa.webp',
            storagePath: 'products/prod-legacy/supa.webp',
            storageProvider: 'supabase',
            bucket: 'product-images',
            alt: 'Supabase',
          },
        ],
      },
    },
  });
  db.collection = mock.collection.bind(mock);
  db.runTransaction = mock.runTransaction.bind(mock);
  db.recursiveDelete = async (ref) => {
    await ref.delete();
  };

  const uploadedCalls = [];
  const deletedSupabasePaths = [];
  const deletedFirebasePaths = [];

  storage.bucket = () => ({
    file: (filePath) => ({
      delete: async () => {
        deletedFirebasePaths.push(filePath);
      },
    }),
  });

  activeSupabaseMockFactory = () => ({
    storage: {
      from: (bucket) => ({
        upload: async (objectPath, buffer, options) => {
          uploadedCalls.push({ bucket, objectPath, byteLength: buffer.length, options });
          return { error: null };
        },
        getPublicUrl: (objectPath) => ({
          data: {
            publicUrl: `https://vltmyhcqiklzhhdtseei.supabase.co/storage/v1/object/public/${bucket}/${objectPath}`,
          },
        }),
        remove: async (paths) => {
          deletedSupabasePaths.push({ bucket, paths });
          return { error: null };
        },
      }),
    },
  });

  const validJpegBase64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]).toString('base64');
  const validPngBase64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]).toString('base64');
  const validWebpBase64 = Buffer.from('RIFF\x24\x00\x00\x00WEBPtest', 'latin1').toString('base64');

  // 1. Rejects unauthenticated and non-admin callers
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        data: { productId: 'prod-1', contentType: 'image/png', dataBase64: validPngBase64 },
      }),
    { message: 'Authentication required.' }
  );
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'cust-1', token: { role: 'customer' } },
        data: { productId: 'prod-1', contentType: 'image/png', dataBase64: validPngBase64 },
      }),
    { message: 'Admin privileges required.' }
  );
  await assert.rejects(
    () =>
      adminDeleteProductImageHandler({
        auth: { uid: 'cust-1', token: { role: 'customer' } },
        data: { productId: 'prod-1', storagePath: 'products/prod-1/x.png' },
      }),
    { message: 'Admin privileges required.' }
  );

  // 2. Rejects missing / non-existent product before uploading to Supabase
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { productId: 'missing-prod', contentType: 'image/png', dataBase64: validPngBase64 },
      }),
    { message: 'Product not found.' }
  );
  assert.equal(uploadedCalls.length, 0);

  // 3. Rejects invalid base64
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { productId: 'prod-1', contentType: 'image/png', dataBase64: 'not-valid-base64!!!' },
      }),
    { message: 'Invalid base64 image encoding.' }
  );

  // 4. Rejects oversized payload (> 5 MB)
  const oversizedBase64 = Buffer.alloc(5 * 1024 * 1024 + 1, 0xaa).toString('base64');
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { productId: 'prod-1', contentType: 'image/png', dataBase64: oversizedBase64 },
      }),
    { message: 'Image exceeds the 5 MB maximum size limit.' }
  );

  // 5. Rejects disallowed MIME types (e.g. GIF, SVG)
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { productId: 'prod-1', contentType: 'image/svg+xml', dataBase64: Buffer.from('<svg></svg>').toString('base64') },
      }),
    { message: 'Unsupported image type. Only JPEG, PNG, and WebP images are allowed.' }
  );
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { productId: 'prod-1', contentType: 'image/gif', dataBase64: Buffer.from('GIF89a').toString('base64') },
      }),
    { message: 'Unsupported image type. Only JPEG, PNG, and WebP images are allowed.' }
  );

  // 6. Rejects spoofed file signatures (text claiming PNG, PNG bytes claiming JPEG)
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { productId: 'prod-1', contentType: 'image/png', dataBase64: Buffer.from('<script>alert(1)</script>').toString('base64') },
      }),
    { message: 'Invalid or spoofed image file signature. Only genuine JPEG, PNG, and WebP files are accepted.' }
  );
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { productId: 'prod-1', contentType: 'image/jpeg', dataBase64: validPngBase64 },
      }),
    { message: 'Image file signature does not match declared MIME type.' }
  );

  // 7 & 8. Accepts genuine JPEG, PNG, and WebP, ignores client storagePath, updates Firestore
  const jpegRes = await adminUploadProductImageHandler({
    auth: { uid: 'admin-1', token: { admin: true } },
    data: {
      productId: 'prod-1',
      contentType: 'image/jpeg',
      dataBase64: validJpegBase64,
      storagePath: '../../evil/override.jpg',
      alt: 'Front view',
    },
  });
  const pngRes = await adminUploadProductImageHandler({
    auth: { uid: 'admin-1', token: { admin: true } },
    data: { productId: 'prod-1', contentType: 'image/png', dataBase64: `data:image/png;base64,${validPngBase64}` },
  });
  const webpRes = await adminUploadProductImageHandler({
    auth: { uid: 'admin-1', token: { admin: true } },
    data: { productId: 'prod-1', contentType: 'image/webp', dataBase64: validWebpBase64 },
  });

  assert.equal(uploadedCalls.length, 3);
  assert.ok(uploadedCalls.every((c) => c.bucket === 'product-images' && c.options.upsert === false));
  assert.match(jpegRes.image.storagePath, /^products\/prod-1\/\d+-[0-9a-f-]+\.jpg$/);
  assert.match(pngRes.image.storagePath, /^products\/prod-1\/\d+-[0-9a-f-]+\.png$/);
  assert.match(webpRes.image.storagePath, /^products\/prod-1\/\d+-[0-9a-f-]+\.webp$/);
  assert.equal(jpegRes.image.storageProvider, 'supabase');
  assert.equal(jpegRes.image.bucket, 'product-images');
  assert.equal(jpegRes.image.alt, 'Front view');
  assert.equal(pngRes.image.alt, 'Chronos Watch');
  assert.equal(mock.store.get('products').get('prod-1').images.length, 4);

  // 9. Compensates by deleting Supabase upload if Firestore transaction fails
  const countBeforeFailure = uploadedCalls.length;
  db.runTransaction = async () => {
    throw new Error('Simulated Firestore write failure');
  };
  await assert.rejects(
    () =>
      adminUploadProductImageHandler({
        auth: { uid: 'admin-1', token: { admin: true } },
        data: { productId: 'prod-1', contentType: 'image/png', dataBase64: validPngBase64 },
      }),
    { message: 'Simulated Firestore write failure' }
  );
  assert.equal(uploadedCalls.length, countBeforeFailure + 1);
  const rolledBackPath = uploadedCalls[uploadedCalls.length - 1].objectPath;
  assert.deepEqual(deletedSupabasePaths[0], {
    bucket: 'product-images',
    paths: [rolledBackPath],
  });
  db.runTransaction = mock.runTransaction.bind(mock);

  // 10a. Individual image delete removes only the targeted image & deletes its Supabase object
  deletedSupabasePaths.length = 0;
  const delOneRes = await adminDeleteProductImageHandler({
    auth: { uid: 'admin-1', token: { admin: true } },
    data: { productId: 'prod-1', storagePath: pngRes.image.storagePath },
  });
  assert.equal(delOneRes.success, true);
  assert.equal(delOneRes.images.length, 3);
  assert.deepEqual(deletedSupabasePaths, [
    { bucket: 'product-images', paths: [pngRes.image.storagePath] },
  ]);

  // 10b & 11. Product delete removes only Supabase images from Supabase and preserves/separates legacy external URLs
  deletedSupabasePaths.length = 0;
  deletedFirebasePaths.length = 0;
  const delProdRes = await adminDeleteProductHandler({
    auth: { uid: 'admin-1', token: { admin: true } },
    data: { id: 'prod-legacy' },
  });
  assert.equal(delProdRes.success, true);
  assert.equal(mock.store.get('products').has('prod-legacy'), false);
  assert.deepEqual(deletedSupabasePaths, [
    { bucket: 'product-images', paths: ['products/prod-legacy/supa.webp'] },
  ]);
  assert.deepEqual(deletedFirebasePaths, ['products/prod-legacy/fb.png']);
});
