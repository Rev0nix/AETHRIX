const { HttpsError } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../firebase');
const { requireAdmin, enforceRateLimit, getCallerIp } = require('../utils/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function submitContactMessageHandler(request) {
  const name = typeof request.data?.name === 'string' ? request.data.name.trim() : '';
  const email = typeof request.data?.email === 'string' ? request.data.email.trim().toLowerCase() : '';
  const message = typeof request.data?.message === 'string' ? request.data.message.trim() : '';

  if (!name || name.length > 120) {
    throw new HttpsError('invalid-argument', 'Please provide a valid name (max 120 characters).');
  }
  if (!email || !EMAIL_RE.test(email) || email.length > 160) {
    throw new HttpsError('invalid-argument', 'Please provide a valid email address.');
  }
  if (!message || message.length < 5 || message.length > 3000) {
    throw new HttpsError('invalid-argument', 'Message must be between 5 and 3000 characters.');
  }

  const ip = getCallerIp(request);
  await enforceRateLimit('contact', `${ip}:${email}`, { max: 8, windowMs: 15 * 60 * 1000 });

  const ref = await db.collection('contactMessages').add({
    name,
    email,
    message,
    createdAt: FieldValue.serverTimestamp(),
  });

  return { id: ref.id, success: true };
}

function toIso(val) {
  if (!val) return null;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return val;
}

async function adminListContactMessagesHandler(request) {
  await requireAdmin(request);
  const snap = await db.collection('contactMessages').orderBy('createdAt', 'desc').limit(200).get();
  return snap.docs.map((d) => {
    const data = d.data();
    return { _id: d.id, id: d.id, ...data, createdAt: toIso(data.createdAt) };
  });
}

async function adminDeleteContactMessageHandler(request) {
  await requireAdmin(request);
  const id = typeof request.data?.id === 'string' ? request.data.id.trim() : '';
  if (!id) throw new HttpsError('invalid-argument', 'Message ID is required.');

  const ref = db.collection('contactMessages').doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Message not found.');

  await ref.delete();
  return { success: true };
}

module.exports = {
  submitContactMessageHandler,
  adminListContactMessagesHandler,
  adminDeleteContactMessageHandler,
};
