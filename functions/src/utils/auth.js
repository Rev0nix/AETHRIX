const { HttpsError } = require('firebase-functions/v2/https');
const crypto = require('crypto');
const { db, FieldValue } = require('../firebase');

const TRUSTED_ORIGINS = [
  'https://rev0nix.github.io',
  'https://revonix.github.io',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
];

async function requireAuth(request) {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const userSnap = await db.collection('users').doc(request.auth.uid).get();
  if (userSnap.exists && userSnap.data().isActive === false) {
    throw new HttpsError('permission-denied', 'This account has been deactivated.');
  }

  return {
    uid: request.auth.uid,
    token: request.auth.token || {},
    userDoc: userSnap.exists ? userSnap.data() : null,
  };
}

async function requireAdmin(request) {
  const ctx = await requireAuth(request);
  const isAdminClaim = ctx.token.admin === true || ctx.token.role === 'admin';
  if (!isAdminClaim) {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }
  return ctx;
}

function hashKey(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex').slice(0, 32);
}

async function enforceRateLimit(scope, identifier, { max = 20, windowMs = 15 * 60 * 1000 } = {}) {
  const docId = `${scope}_${hashKey(identifier || 'anonymous')}`;
  const ref = db.collection('rateLimits').doc(docId);
  const now = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : null;

    if (!data || typeof data.resetAt !== 'number' || data.resetAt <= now) {
      tx.set(ref, {
        count: 1,
        resetAt: now + windowMs,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return;
    }

    if (data.count >= max) {
      throw new HttpsError('resource-exhausted', 'Too many requests. Please try again later.');
    }

    tx.update(ref, {
      count: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

function getCallerIp(request) {
  const raw = request.rawRequest?.headers?.['x-forwarded-for'] || request.rawRequest?.ip || 'unknown';
  return String(raw).split(',')[0].trim();
}

module.exports = {
  TRUSTED_ORIGINS,
  requireAuth,
  requireAdmin,
  enforceRateLimit,
  getCallerIp,
};
