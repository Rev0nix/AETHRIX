import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

const safeConfig = isFirebaseConfigured
  ? firebaseConfig
  : {
      apiKey: 'demo-api-key',
      authDomain: 'demo-aethrix.firebaseapp.com',
      projectId: 'demo-aethrix',
      messagingSenderId: '000000000000',
      appId: '1:000000000000:web:000000000000',
    };

export const app = getApps().length > 0 ? getApps()[0] : initializeApp(safeConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || 'asia-south1');

let emulatorsConnected = false;
if (
  !emulatorsConnected &&
  import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true' &&
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1'].includes(window.location.hostname)
) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  emulatorsConnected = true;
}

const AUTH_MESSAGES = {
  'auth/email-already-in-use': 'An account with this email already exists',
  'auth/invalid-email': 'Please enter a valid email address',
  'auth/weak-password': 'Password must be at least 8 characters',
  'auth/user-not-found': 'Invalid email or password',
  'auth/wrong-password': 'Invalid email or password',
  'auth/invalid-credential': 'Invalid email or password',
  'auth/user-disabled': 'This account has been deactivated',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'auth/expired-action-code': 'This reset link has expired.',
  'auth/invalid-action-code': 'This reset link is invalid or has already been used.',
  'auth/popup-closed-by-user': 'Google sign-in was cancelled before completion.',
  'auth/cancelled-popup-request': 'Google sign-in was cancelled because another sign-in window was opened.',
  'auth/popup-blocked': 'Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.',
  'auth/account-exists-with-different-credential': 'An account already exists with this email using a different sign-in method. Please sign in with your email and password.',
  'auth/operation-not-allowed': 'Google sign-in is not enabled yet. Please sign in with your email and password.',
  'auth/unauthorized-domain': 'This domain is not authorized for Google sign-in. Please contact support.',
  'auth/network-request-failed': 'Network error occurred during sign-in. Please check your connection and try again.',
};

export function normalizeFirebaseError(err, fallback = 'Something went wrong') {
  if (!err) return new Error(fallback);
  if (err.code && AUTH_MESSAGES[err.code]) {
    return new Error(AUTH_MESSAGES[err.code]);
  }
  const rawMessage = typeof err.message === 'string' ? err.message : fallback;
  const cleaned = rawMessage.replace(/^Firebase:\s*/i, '').replace(/\s*\([^)]+\)\.?$/, '').trim();
  return new Error(cleaned || fallback);
}

export async function callFunction(name, payload = {}) {
  if (!isFirebaseConfigured && import.meta.env.VITE_USE_FIREBASE_EMULATOR !== 'true') {
    throw new Error('Firebase is not configured. Set VITE_FIREBASE_* environment variables.');
  }
  try {
    const fn = httpsCallable(functions, name);
    const res = await fn(payload);
    return res.data;
  } catch (err) {
    throw normalizeFirebaseError(err, `Request failed (${name})`);
  }
}

export function serializeDoc(snap) {
  if (!snap || !snap.exists()) return null;
  const data = snap.data();
  const convert = (val) => {
    if (val && typeof val.toDate === 'function') return val.toDate().toISOString();
    return val;
  };
  return {
    _id: snap.id,
    id: snap.id,
    ...data,
    createdAt: convert(data.createdAt),
    updatedAt: convert(data.updatedAt),
    paidAt: convert(data.paidAt),
    deliveredAt: convert(data.deliveredAt),
    flashSaleEndsAt: convert(data.flashSaleEndsAt),
  };
}
