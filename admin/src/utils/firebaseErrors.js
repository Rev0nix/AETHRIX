/**
 * Pure Firebase error normalization helper shared by admin/src/lib/firebase.js
 * and Node unit tests (no Vite/import.meta dependencies).
 */

export const FIREBASE_ERROR_MESSAGES = Object.freeze({
  'auth/invalid-email': 'Please enter a valid email address',
  'auth/user-not-found': 'Invalid email or password',
  'auth/wrong-password': 'Invalid email or password',
  'auth/invalid-credential': 'Invalid email or password',
  'auth/user-disabled': 'This account has been deactivated',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'permission-denied': 'You do not have permission to perform this action.',
  'functions/permission-denied': 'You do not have permission to perform this action.',
  'functions/internal': 'Server function failed or is currently unavailable. Please try again later.',
  'functions/not-found': 'Requested server function could not be found. Verify it is deployed.',
  'functions/unavailable': 'Server function is temporarily unavailable. Please try again later.',
});

export function buildNormalizedFirebaseError(err, fallback = 'Request failed') {
  if (!err) return new Error(fallback);

  const code = typeof err.code === 'string' ? err.code : '';
  let message;

  if (code && FIREBASE_ERROR_MESSAGES[code]) {
    message = FIREBASE_ERROR_MESSAGES[code];
  } else {
    const rawMessage = typeof err.message === 'string' ? err.message : fallback;
    const cleaned = rawMessage
      .replace(/^Firebase:\s*/i, '')
      .replace(/\s*\([^)]+\)\.?$/, '')
      .trim();
    message = cleaned || fallback;
  }

  const normalized = new Error(message);
  if (code) {
    normalized.code = code;
  }
  return normalized;
}
