/**
 * Pure, dependency-injected Google Authentication helpers for the storefront.
 * Kept free of Firebase SDK imports and Vite import.meta.env so every auth
 * edge case can be unit-tested with Node's built-in test runner.
 */

export const GOOGLE_AUTH_SCOPES = ['email', 'profile'];

export const GOOGLE_AUTH_ERROR_MESSAGES = {
  'auth/popup-closed-by-user': 'Google sign-in was cancelled before completion.',
  'auth/cancelled-popup-request': 'Google sign-in was cancelled because another sign-in window was opened.',
  'auth/popup-blocked': 'Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using a different sign-in method. Please sign in with your email and password.',
  'auth/operation-not-allowed':
    'Google sign-in is not enabled yet. Please sign in with your email and password.',
  'auth/unauthorized-domain':
    'This domain is not authorized for Google sign-in. Please contact support.',
  'auth/network-request-failed':
    'Network error occurred during sign-in. Please check your connection and try again.',
  'auth/user-disabled': 'This account has been deactivated',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
};

export function configureGoogleProvider(provider) {
  for (const scope of GOOGLE_AUTH_SCOPES) {
    provider.addScope(scope);
  }
  if (typeof provider.setCustomParameters === 'function') {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  return provider;
}

export function resolvePostAuthRedirect(from, fallback = '/profile') {
  if (!from || typeof from.pathname !== 'string') return fallback;
  const { pathname, search = '', hash = '' } = from;
  if (!pathname.startsWith('/') || pathname.startsWith('//') || pathname.includes('\\')) {
    return fallback;
  }
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  if (normalizedPath === '/login' || normalizedPath === '/register') {
    return fallback;
  }
  return `${pathname}${search}${hash}`;
}

export function createGoogleSignInRunner({
  signInPopup,
  syncProfile,
  getIdTokenResult,
  signOutUser,
  normalizeError,
}) {
  let inFlight = null;

  return async function runGoogleSignIn() {
    if (inFlight) {
      return inFlight;
    }

    inFlight = (async () => {
      try {
        const cred = await signInPopup();
        const fbUser = cred?.user;
        if (!fbUser || !fbUser.uid) {
          throw new Error('Google sign-in did not return a valid account.');
        }

        // Only send non-empty basic displayName so existing profile data is never overwritten.
        const syncPayload = {};
        const trimmedName = typeof fbUser.displayName === 'string' ? fbUser.displayName.trim() : '';
        if (trimmedName) {
          syncPayload.name = trimmedName;
        }

        let profile;
        try {
          profile = await syncProfile(syncPayload, fbUser);
        } catch (syncErr) {
          try {
            await signOutUser();
          } catch {
            // Preserve the original profile sync error even if cleanup sign-out fails.
          }
          throw syncErr;
        }
        if (profile?.isActive === false) {
          try {
            await signOutUser();
          } catch {
            // Preserve the deactivation error even if cleanup sign-out fails.
          }
          throw new Error('This account has been deactivated');
        }

        const tokenResult = await getIdTokenResult(fbUser, true);
        const claims = tokenResult?.claims || {};
        const hasAdminClaim = claims.admin === true || claims.role === 'admin';

        // Never elevate privileges on the client: admin access comes strictly from verified server claims.
        const resolvedRole = hasAdminClaim ? 'admin' : 'customer';

        return {
          _id: fbUser.uid,
          id: fbUser.uid,
          email: profile?.email || fbUser.email || '',
          name: profile?.name || trimmedName || '',
          ...profile,
          role: resolvedRole,
          isAdmin: hasAdminClaim,
        };
      } catch (err) {
        if (err?.code && GOOGLE_AUTH_ERROR_MESSAGES[err.code]) {
          throw new Error(GOOGLE_AUTH_ERROR_MESSAGES[err.code]);
        }
        if (typeof normalizeError === 'function') {
          throw normalizeError(err, 'Google sign-in failed');
        }
        throw err instanceof Error ? err : new Error('Google sign-in failed');
      }
    })();

    try {
      return await inFlight;
    } finally {
      inFlight = null;
    }
  };
}