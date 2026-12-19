const { HttpsError } = require('firebase-functions/v2/https');
const { db, FieldValue, Timestamp } = require('../firebase');
const { requireAuth, requireAdmin } = require('../utils/auth');

function evaluateCoupon(coupon, orderValue) {
  if (!coupon.isActive) {
    return { valid: false, reason: 'Coupon is inactive' };
  }
  if (coupon.expiresAt) {
    const expMs = typeof coupon.expiresAt.toMillis === 'function'
      ? coupon.expiresAt.toMillis()
      : new Date(coupon.expiresAt).getTime();
    if (Number.isFinite(expMs) && expMs < Date.now()) {
      return { valid: false, reason: 'Coupon has expired' };
    }
  }
  if (Number(coupon.usageLimit) > 0 && Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)) {
    return { valid: false, reason: 'Coupon usage limit reached' };
  }
  if (orderValue < Number(coupon.minOrderValue || 0)) {
    return { valid: false, reason: `Minimum order value is ₹${coupon.minOrderValue}` };
  }

  let discount = coupon.type === 'percent'
    ? (orderValue * Number(coupon.value || 0)) / 100
    : Number(coupon.value || 0);

  if (Number(coupon.maxDiscount) > 0) {
    discount = Math.min(discount, Number(coupon.maxDiscount));
  }

  return {
    valid: true,
    discount: Math.round(Math.min(discount, orderValue)),
  };
}

async function validateCouponHandler(request) {
  await requireAuth(request);
  const code = typeof request.data?.code === 'string' ? request.data.code.trim().toUpperCase() : '';
  const orderValue = Number(request.data?.orderValue);

  if (!code) {
    throw new HttpsError('invalid-argument', 'Coupon code is required.');
  }
  if (!Number.isFinite(orderValue) || orderValue < 0) {
    throw new HttpsError('invalid-argument', 'Valid order value is required.');
  }

  const snap = await db.collection('coupons').doc(code).get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Invalid coupon code');
  }

  const coupon = snap.data();
  const result = evaluateCoupon(coupon, orderValue);
  if (!result.valid) {
    throw new HttpsError('failed-precondition', result.reason);
  }

  return {
    code: coupon.code,
    discount: result.discount,
    type: coupon.type,
    value: coupon.value,
  };
}

function toIso(val) {
  if (!val) return null;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return val;
}

async function adminListCouponsHandler(request) {
  await requireAdmin(request);
  const snap = await db.collection('coupons').orderBy('createdAt', 'desc').get();
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      _id: d.id,
      id: d.id,
      ...data,
      expiresAt: toIso(data.expiresAt),
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt),
    };
  });
}

async function adminCreateCouponHandler(request) {
  await requireAdmin(request);
  const raw = request.data || {};
  const code = typeof raw.code === 'string' ? raw.code.trim().toUpperCase() : '';
  const type = raw.type;
  const value = Number(raw.value);

  if (!code || !/^[A-Z0-9_-]{2,32}$/.test(code)) {
    throw new HttpsError('invalid-argument', 'Coupon code must be 2-32 alphanumeric characters.');
  }
  if (!['percent', 'flat'].includes(type)) {
    throw new HttpsError('invalid-argument', 'Type must be percent or flat.');
  }
  if (!Number.isFinite(value) || value <= 0 || (type === 'percent' && value > 100)) {
    throw new HttpsError('invalid-argument', 'Invalid discount value.');
  }

  const ref = db.collection('coupons').doc(code);
  const existing = await ref.get();
  if (existing.exists) {
    throw new HttpsError('already-exists', `Coupon ${code} already exists.`);
  }

  const doc = {
    code,
    type,
    value,
    minOrderValue: Math.max(0, Number(raw.minOrderValue) || 0),
    ...(raw.maxDiscount ? { maxDiscount: Math.max(0, Number(raw.maxDiscount)) } : {}),
    usageLimit: Math.max(0, Math.floor(Number(raw.usageLimit) || 0)),
    usedCount: 0,
    ...(raw.expiresAt ? { expiresAt: Timestamp.fromDate(new Date(raw.expiresAt)) } : {}),
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  await ref.set(doc);
  const created = await ref.get();
  return { _id: code, id: code, ...created.data() };
}

async function adminUpdateCouponHandler(request) {
  await requireAdmin(request);
  const id = typeof request.data?.id === 'string' ? request.data.id.trim().toUpperCase() : '';
  if (!id) throw new HttpsError('invalid-argument', 'Coupon code/ID is required.');

  const ref = db.collection('coupons').doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Coupon not found.');

  const updates = { updatedAt: FieldValue.serverTimestamp() };
  if (typeof request.data?.isActive === 'boolean') updates.isActive = request.data.isActive;
  if (request.data?.value !== undefined) {
    const val = Number(request.data.value);
    if (!Number.isFinite(val) || val <= 0) throw new HttpsError('invalid-argument', 'Invalid discount value.');
    updates.value = val;
  }
  if (request.data?.usageLimit !== undefined) {
    updates.usageLimit = Math.max(0, Math.floor(Number(request.data.usageLimit) || 0));
  }

  await ref.update(updates);
  const updated = await ref.get();
  return { _id: id, id, ...updated.data() };
}

async function adminDeleteCouponHandler(request) {
  await requireAdmin(request);
  const id = typeof request.data?.id === 'string' ? request.data.id.trim().toUpperCase() : '';
  if (!id) throw new HttpsError('invalid-argument', 'Coupon code/ID is required.');

  const ref = db.collection('coupons').doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Coupon not found.');

  await ref.delete();
  return { success: true, message: 'Coupon deleted' };
}

module.exports = {
  evaluateCoupon,
  validateCouponHandler,
  adminListCouponsHandler,
  adminCreateCouponHandler,
  adminUpdateCouponHandler,
  adminDeleteCouponHandler,
};
