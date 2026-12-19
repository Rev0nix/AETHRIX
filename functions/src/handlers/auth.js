const { HttpsError } = require('firebase-functions/v2/https');
const { auth, db, FieldValue } = require('../firebase');
const { requireAuth, requireAdmin } = require('../utils/auth');

async function syncUserProfileHandler(request) {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const uid = request.auth.uid;
  const token = request.auth.token || {};
  const userRef = db.collection('users').doc(uid);
  const snap = await userRef.get();

  const incomingName = typeof request.data?.name === 'string' ? request.data.name.trim() : '';
  const incomingPhone = typeof request.data?.phone === 'string' ? request.data.phone.trim() : '';
  const tokenEmail = typeof token.email === 'string' ? token.email.toLowerCase() : '';

  if (!snap.exists) {
    const isAdminClaim = token.admin === true || token.role === 'admin';
    const profile = {
      name: incomingName || token.name || tokenEmail.split('@')[0] || 'AETHRIX Customer',
      email: tokenEmail,
      phone: incomingPhone,
      avatar: '',
      role: isAdminClaim ? 'admin' : 'customer',
      isActive: true,
      addresses: [],
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    await userRef.set(profile);
    const created = await userRef.get();
    return { id: uid, ...created.data() };
  }

  const existing = snap.data();
  if (existing.isActive === false) {
    throw new HttpsError('permission-denied', 'This account has been deactivated.');
  }

  const updates = { updatedAt: FieldValue.serverTimestamp() };
  if (incomingName && !existing.name) updates.name = incomingName;
  if (incomingPhone && !existing.phone) updates.phone = incomingPhone;
  if (tokenEmail && !existing.email) updates.email = tokenEmail;

  if (Object.keys(updates).length > 1) {
    await userRef.update(updates);
  }

  const refreshed = await userRef.get();
  return { id: uid, ...refreshed.data() };
}

function toIso(val) {
  if (!val) return null;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return val;
}

async function adminListUsersHandler(request) {
  await requireAdmin(request);
  const limitCount = Math.min(200, Math.max(1, Number(request.data?.limit) || 100));

  const snap = await db.collection('users').orderBy('createdAt', 'desc').limit(limitCount).get();
  const users = snap.docs.map((doc) => {
    const d = doc.data();
    return { _id: doc.id, id: doc.id, ...d, createdAt: toIso(d.createdAt), updatedAt: toIso(d.updatedAt) };
  });
  return { users, total: users.length };
}

async function adminUpdateUserHandler(request) {
  const adminCtx = await requireAdmin(request);
  const targetUid = typeof request.data?.uid === 'string' ? request.data.uid.trim() : '';
  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'Target user ID is required.');
  }

  const userRef = db.collection('users').doc(targetUid);
  const snap = await userRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'User not found.');
  }

  const updates = { updatedAt: FieldValue.serverTimestamp() };
  const authUpdates = {};

  if (typeof request.data?.isActive === 'boolean') {
    if (targetUid === adminCtx.uid && request.data.isActive === false) {
      throw new HttpsError('failed-precondition', 'Admins cannot deactivate their own account.');
    }
    updates.isActive = request.data.isActive;
    authUpdates.disabled = !request.data.isActive;
  }

  let nextRole;
  if (request.data?.role !== undefined) {
    if (!['customer', 'admin'].includes(request.data.role)) {
      throw new HttpsError('invalid-argument', 'Role must be customer or admin.');
    }
    if (targetUid === adminCtx.uid && request.data.role !== 'admin') {
      throw new HttpsError('failed-precondition', 'Admins cannot demote themselves.');
    }
    nextRole = request.data.role;
    updates.role = nextRole;
  }

  await userRef.update(updates);

  if (Object.keys(authUpdates).length > 0) {
    await auth.updateUser(targetUid, authUpdates);
  }
  if (nextRole !== undefined) {
    await auth.setCustomUserClaims(targetUid, {
      role: nextRole,
      admin: nextRole === 'admin',
    });
  }

  const updatedSnap = await userRef.get();
  return { _id: targetUid, id: targetUid, ...updatedSnap.data() };
}

async function updateOwnProfileHandler(request) {
  const { uid } = await requireAuth(request);
  const userRef = db.collection('users').doc(uid);
  const updates = { updatedAt: FieldValue.serverTimestamp() };

  if (typeof request.data?.name === 'string') {
    const trimmed = request.data.name.trim();
    if (!trimmed || trimmed.length > 120) {
      throw new HttpsError('invalid-argument', 'Name must be between 1 and 120 characters.');
    }
    updates.name = trimmed;
    await auth.updateUser(uid, { displayName: trimmed });
  }

  if (typeof request.data?.phone === 'string') {
    updates.phone = request.data.phone.trim().slice(0, 30);
  }

  await userRef.set(updates, { merge: true });
  const snap = await userRef.get();
  return { id: uid, ...snap.data() };
}

module.exports = {
  syncUserProfileHandler,
  adminListUsersHandler,
  adminUpdateUserHandler,
  updateOwnProfileHandler,
};
