import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  updateProfile as fbUpdateProfile,
  sendPasswordResetEmail,
  confirmPasswordReset,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, normalizeFirebaseError, serializeDoc } from '../lib/firebase';
import { configureGoogleProvider, createGoogleSignInRunner } from '../utils/googleAuthHelpers';
import {
  createProfileSyncCoordinator,
  resolveClaimsAuthorization,
  runWithSignOutOnError,
  updateOwnProfileWithClient,
} from '../utils/profileHelpers';

function buildClientResetUrl() {
  if (typeof window === 'undefined') return undefined;
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  return `${window.location.origin}${base}/login`;
}

async function getUserProfileDoc(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? serializeDoc(snap) : null;
}

const profileSync = createProfileSyncCoordinator({
  getUserDoc: getUserProfileDoc,
  createUserDoc: (uid, payload) => setDoc(doc(db, 'users', uid), payload),
  updateUserDoc: (uid, updates) => updateDoc(doc(db, 'users', uid), updates),
  serverTimestamp,
});

async function ensureSparkUserProfile(fbUser, { name = '', phone = '' } = {}, { signOutOnError = true } = {}) {
  return profileSync.ensureProfile(
    fbUser,
    { name, phone },
    { signOutUser: signOutOnError ? () => signOut(auth) : undefined }
  );
}

const runGoogleSignIn = createGoogleSignInRunner({
  signInPopup: () => {
    const provider = configureGoogleProvider(new GoogleAuthProvider());
    return signInWithPopup(auth, provider);
  },
  syncProfile: (payload, fbUser) =>
    ensureSparkUserProfile(fbUser || auth.currentUser, payload, { signOutOnError: false }),
  getIdTokenResult: (user, forceRefresh) => user.getIdTokenResult(forceRefresh),
  signOutUser: () => signOut(auth),
  normalizeError: normalizeFirebaseError,
});

export const authService = {
  async register({ name, email, password, phone }) {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      return await runWithSignOutOnError(async () => {
        if (name?.trim()) {
          await fbUpdateProfile(cred.user, { displayName: name.trim() });
        }
        const profile = await ensureSparkUserProfile(
          cred.user,
          { name: name?.trim() || '', phone: phone?.trim() || '' },
          { signOutOnError: false }
        );
        const tokenResult = await cred.user.getIdTokenResult(true);
        const authz = resolveClaimsAuthorization(tokenResult);
        return {
          _id: cred.user.uid,
          id: cred.user.uid,
          ...profile,
          role: authz.role,
          isAdmin: authz.isAdmin,
        };
      }, () => signOut(auth));
    } catch (err) {
      throw normalizeFirebaseError(err, 'Registration failed');
    }
  },

  async login({ email, password }) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return await runWithSignOutOnError(async () => {
        const profile = await ensureSparkUserProfile(cred.user, {}, { signOutOnError: false });
        const tokenResult = await cred.user.getIdTokenResult(true);
        const authz = resolveClaimsAuthorization(tokenResult);
        return {
          _id: cred.user.uid,
          id: cred.user.uid,
          ...profile,
          role: authz.role,
          isAdmin: authz.isAdmin,
        };
      }, () => signOut(auth));
    } catch (err) {
      throw normalizeFirebaseError(err, 'Invalid email or password');
    }
  },

  async loginWithGoogle() {
    return runGoogleSignIn();
  },

  async logout() {
    await signOut(auth);
  },

  async getMe() {
    const user = auth.currentUser;
    if (!user) return null;
    try {
      const profile = await ensureSparkUserProfile(user, {});
      const tokenResult = await user.getIdTokenResult();
      const authz = resolveClaimsAuthorization(tokenResult);
      return {
        _id: user.uid,
        id: user.uid,
        email: user.email,
        name: user.displayName || profile?.name || '',
        ...profile,
        role: authz.role,
        isAdmin: authz.isAdmin,
      };
    } catch (err) {
      throw normalizeFirebaseError(err, 'Could not load user profile');
    }
  },

  async updateProfile({ name, phone }) {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required');
    try {
      return await updateOwnProfileWithClient({
        fbUser: user,
        name,
        phone,
        getUserDoc: getUserProfileDoc,
        updateUserDoc: (uid, updates) => updateDoc(doc(db, 'users', uid), updates),
        updateAuthDisplayName: (displayName) => fbUpdateProfile(user, { displayName }),
        serverTimestamp,
      });
    } catch (err) {
      throw normalizeFirebaseError(err, 'Could not update profile');
    }
  },

  async addAddress(address) {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required');

    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const current = snap.exists() ? snap.data().addresses || [] : [];

    const newAddr = {
      id: `addr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      label: String(address.label || 'Home').trim(),
      fullName: String(address.fullName || '').trim(),
      phone: String(address.phone || '').trim(),
      line1: String(address.line1 || '').trim(),
      line2: String(address.line2 || '').trim(),
      city: String(address.city || '').trim(),
      state: String(address.state || '').trim(),
      pincode: String(address.pincode || '').trim(),
      country: String(address.country || 'India').trim(),
      isDefault: Boolean(address.isDefault) || current.length === 0,
    };

    const nextAddresses = [
      ...current.map((a) => (newAddr.isDefault ? { ...a, isDefault: false } : a)),
      newAddr,
    ];

    await updateDoc(userRef, {
      addresses: nextAddresses,
      updatedAt: serverTimestamp(),
    });

    return nextAddresses;
  },

  async deleteAddress(addressId) {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required');

    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const current = snap.exists() ? snap.data().addresses || [] : [];
    const nextAddresses = current.filter((a) => (a.id || a._id) !== addressId);

    await updateDoc(userRef, {
      addresses: nextAddresses,
      updatedAt: serverTimestamp(),
    });

    return nextAddresses;
  },

  async forgotPassword(email) {
    try {
      const actionCodeSettings = buildClientResetUrl()
        ? { url: buildClientResetUrl(), handleCodeInApp: false }
        : undefined;
      await sendPasswordResetEmail(auth, email.trim(), actionCodeSettings);
      return { success: true, message: 'Password reset email sent. Check your inbox.' };
    } catch (err) {
      throw normalizeFirebaseError(err, 'Could not send reset email');
    }
  },

  async resetPassword(oobCode, newPassword) {
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      return { success: true, message: 'Password reset successful' };
    } catch (err) {
      throw normalizeFirebaseError(err, 'Invalid or expired reset token');
    }
  },
};
