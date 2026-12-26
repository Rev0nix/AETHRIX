import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { buildNormalizedFirebaseError } from '../utils/firebaseErrors';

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

export function normalizeFirebaseError(err, fallback = 'Request failed') {
  const normalized = buildNormalizedFirebaseError(err, fallback);
  if (import.meta.env.DEV && err && err.code) {
    console.warn(`[Firebase:${err.code}]`, err.message || fallback);
  }
  return normalized;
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
  };
}
