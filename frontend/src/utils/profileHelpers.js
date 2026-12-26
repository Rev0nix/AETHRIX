/**
 * Pure, dependency-injected Firestore customer profile helpers for Spark-mode
 * authentication (no Cloud Functions required).
 *
 * Strictly complies with existing `firestore.rules` match /users/{uid}:
 * - Self-create always sets `role: 'customer'`, `isActive: true`, and never
 *   includes `mongoId` or `migratedFrom`.
 * - Updates only touch allowed mutable fields (`name`, `phone`, `updatedAt`)
 *   and never touch immutable/privilege fields (`role`, `isActive`, `email`,
 *   `mongoId`, `migratedFrom`, `createdAt`).
 * - Admin privileges are derived strictly from verified Firebase Auth custom
 *   claims, never from client-supplied values or Firestore `role`.
 */

const MAX_NAME_LEN = 120;
const MAX_PHONE_LEN = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function resolveClaimsAuthorization(tokenResult) {
  const claims = tokenResult && typeof tokenResult === 'object' && tokenResult.claims && typeof tokenResult.claims === 'object'
    ? tokenResult.claims
    : {};
  const isAdmin = claims.admin === true || claims.role === 'admin';
  return {
    isAdmin,
    role: isAdmin ? 'admin' : 'customer',
  };
}

export function buildNewCustomerProfilePayload({ fbUser, name = '', phone = '', nowTimestamp }) {
  if (!fbUser || !fbUser.uid) {
    throw new Error('Authentication required');
  }

  const email = String(fbUser.email || '').trim().toLowerCase();
  if (!email || !EMAIL_RE.test(email) || email.length > 160) {
    throw new Error('A valid email address is required to create your profile');
  }

  const rawName = String(name || fbUser.displayName || email.split('@')[0] || 'AETHRIX Customer').trim();
  const safeName = (rawName || 'AETHRIX Customer').slice(0, MAX_NAME_LEN);
  const safePhone = String(phone || '').trim().slice(0, MAX_PHONE_LEN);

  return {
    name: safeName,
    email,
    phone: safePhone,
    avatar: '',
    role: 'customer',
    isActive: true,
    addresses: [],
    createdAt: nowTimestamp,
    updatedAt: nowTimestamp,
  };
}

export async function runWithSignOutOnError(operation, signOutUser) {
  try {
    return await operation();
  } catch (err) {
    if (typeof signOutUser === 'function') {
      try {
        await signOutUser();
      } catch {
        // Never mask the original authentication/profile/claim error.
      }
    }
    throw err;
  }
}

async function backfillMissingMutableFields({ uid, existing, name, phone, updateUserDoc, serverTimestamp, nowIso }) {
  const incomingName = typeof name === 'string' ? name.trim().slice(0, MAX_NAME_LEN) : '';
  const incomingPhone = typeof phone === 'string' ? phone.trim().slice(0, MAX_PHONE_LEN) : '';
  const updates = {};
  if (incomingName && !existing.name) {
    updates.name = incomingName;
  }
  if (incomingPhone && !existing.phone) {
    updates.phone = incomingPhone;
  }
  if (Object.keys(updates).length > 0) {
    updates.updatedAt = serverTimestamp();
    await updateUserDoc(uid, updates);
    return {
      _id: uid,
      id: uid,
      ...existing,
      ...updates,
      updatedAt: nowIso,
    };
  }
  return {
    _id: uid,
    id: uid,
    ...existing,
  };
}

export async function ensureUserProfileWithClient({
  fbUser,
  name = '',
  phone = '',
  getUserDoc,
  createUserDoc,
  updateUserDoc,
  serverTimestamp,
  signOutUser,
}) {
  if (!fbUser || !fbUser.uid) {
    throw new Error('Authentication required');
  }

  const uid = fbUser.uid;
  const nowIso = new Date().toISOString();

  return runWithSignOutOnError(async () => {
    const existing = await getUserDoc(uid);

    if (!existing) {
      const payload = buildNewCustomerProfilePayload({
        fbUser,
        name,
        phone,
        nowTimestamp: serverTimestamp(),
      });
      try {
        await createUserDoc(uid, payload);
        return {
          _id: uid,
          id: uid,
          ...payload,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      } catch (createErr) {
        // Recover cleanly from cross-tab/concurrent create race without signing out a valid user.
        if (createErr?.code === 'permission-denied') {
          const raceExisting = await getUserDoc(uid);
          if (raceExisting) {
            if (raceExisting.isActive === false) {
              throw new Error('This account has been deactivated');
            }
            return backfillMissingMutableFields({
              uid,
              existing: raceExisting,
              name,
              phone,
              updateUserDoc,
              serverTimestamp,
              nowIso,
            });
          }
        }
        throw createErr;
      }
    }

    if (existing.isActive === false) {
      throw new Error('This account has been deactivated');
    }

    return backfillMissingMutableFields({
      uid,
      existing,
      name,
      phone,
      updateUserDoc,
      serverTimestamp,
      nowIso,
    });
  }, signOutUser);
}

/**
 * Coordinates per-UID in-flight profile synchronization so simultaneous calls
 * from register()/login()/loginWithGoogle() and AuthContext.onAuthStateChanged
 * share a single Firestore create/read cycle without permanently caching results.
 */
export function createProfileSyncCoordinator({
  getUserDoc,
  createUserDoc,
  updateUserDoc,
  serverTimestamp,
}) {
  const inFlightByUid = new Map();

  async function ensureProfile(fbUser, { name = '', phone = '' } = {}, { signOutUser } = {}) {
    if (!fbUser || !fbUser.uid) {
      throw new Error('Authentication required');
    }

    const uid = fbUser.uid;
    const existingPromise = inFlightByUid.get(uid);

    if (existingPromise) {
      const settled = await existingPromise;
      if (settled?.isActive === false) {
        return runWithSignOutOnError(() => {
          throw new Error('This account has been deactivated');
        }, signOutUser);
      }
      // If a concurrent caller (e.g., register()) carried name/phone that the first
      // caller (e.g., onAuthStateChanged) did not have, backfill only missing fields.
      const needsName = Boolean(typeof name === 'string' && name.trim() && !settled.name);
      const needsPhone = Boolean(typeof phone === 'string' && phone.trim() && !settled.phone);
      if (needsName || needsPhone) {
        return runWithSignOutOnError(
          () =>
            backfillMissingMutableFields({
              uid,
              existing: settled,
              name,
              phone,
              updateUserDoc,
              serverTimestamp,
              nowIso: new Date().toISOString(),
            }),
          signOutUser
        );
      }
      return settled;
    }

    const promise = ensureUserProfileWithClient({
      fbUser,
      name,
      phone,
      getUserDoc,
      createUserDoc,
      updateUserDoc,
      serverTimestamp,
      signOutUser,
    });
    inFlightByUid.set(uid, promise);

    try {
      return await promise;
    } finally {
      if (inFlightByUid.get(uid) === promise) {
        inFlightByUid.delete(uid);
      }
    }
  }

  return {
    ensureProfile,
    hasInFlight: (uid) => inFlightByUid.has(uid),
    inFlightCount: () => inFlightByUid.size,
  };
}

export async function updateOwnProfileWithClient({
  fbUser,
  name,
  phone,
  getUserDoc,
  updateUserDoc,
  updateAuthDisplayName,
  serverTimestamp,
}) {
  if (!fbUser || !fbUser.uid) {
    throw new Error('Authentication required');
  }

  const uid = fbUser.uid;
  const existing = await getUserDoc(uid);
  if (!existing) {
    throw new Error('User profile not found');
  }
  if (existing.isActive === false) {
    throw new Error('This account has been deactivated');
  }

  const updates = {};
  let nextName;

  if (name !== undefined) {
    const trimmedName = String(name).trim();
    if (!trimmedName || trimmedName.length > MAX_NAME_LEN) {
      throw new Error(`Name must be between 1 and ${MAX_NAME_LEN} characters`);
    }
    updates.name = trimmedName;
    nextName = trimmedName;
  }

  if (phone !== undefined) {
    const trimmedPhone = String(phone).trim();
    if (trimmedPhone.length > MAX_PHONE_LEN) {
      throw new Error(`Phone must be at most ${MAX_PHONE_LEN} characters`);
    }
    updates.phone = trimmedPhone;
  }

  if (Object.keys(updates).length === 0) {
    return {
      _id: uid,
      id: uid,
      ...existing,
      authDisplayNameSynced: true,
    };
  }

  updates.updatedAt = serverTimestamp();
  await updateUserDoc(uid, updates);

  let authDisplayNameSynced = true;
  let authSyncWarning = '';
  if (nextName !== undefined && typeof updateAuthDisplayName === 'function') {
    try {
      await updateAuthDisplayName(nextName);
    } catch {
      authDisplayNameSynced = false;
      authSyncWarning =
        'Your profile was saved, but your sign-in display name could not be updated right now. Save again later to retry.';
    }
  }

  return {
    _id: uid,
    id: uid,
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
    authDisplayNameSynced,
    ...(authSyncWarning ? { authSyncWarning } : {}),
  };
}
