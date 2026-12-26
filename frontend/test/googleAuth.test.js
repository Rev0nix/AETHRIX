import test from 'node:test';
import assert from 'node:assert/strict';
import {
  configureGoogleProvider,
  createGoogleSignInRunner,
  resolvePostAuthRedirect,
} from '../src/utils/googleAuthHelpers.js';

test('configureGoogleProvider: requests only basic email and profile scopes with account chooser', () => {
  const scopes = [];
  let customParams = null;
  const provider = {
    addScope: (s) => scopes.push(s),
    setCustomParameters: (p) => {
      customParams = p;
    },
  };

  configureGoogleProvider(provider);
  assert.deepEqual(scopes, ['email', 'profile']);
  assert.deepEqual(customParams, { prompt: 'select_account' });
});

test('resolvePostAuthRedirect: preserves internal path, search, and hash; blocks external redirects', () => {
  assert.equal(resolvePostAuthRedirect(null), '/profile');
  assert.equal(
    resolvePostAuthRedirect({ pathname: '/checkout', search: '?step=2', hash: '#pay' }),
    '/checkout?step=2#pay'
  );
  assert.equal(resolvePostAuthRedirect({ pathname: '//evil.example/phish' }), '/profile');
  assert.equal(resolvePostAuthRedirect({ pathname: '/\\evil.example/phish' }), '/profile');
  assert.equal(resolvePostAuthRedirect({ pathname: 'https://evil.example' }), '/profile');
  assert.equal(resolvePostAuthRedirect({ pathname: '/login' }), '/profile');
  assert.equal(resolvePostAuthRedirect({ pathname: '/login/' }), '/profile');
  assert.equal(resolvePostAuthRedirect({ pathname: '/register' }), '/profile');
  assert.equal(resolvePostAuthRedirect({ pathname: '/register/' }), '/profile');
});

test('googleAuth: first-time Google customer initializes profile via syncProfile without admin escalation', async () => {
  const calls = { sync: [], refresh: [], signOut: 0 };
  const run = createGoogleSignInRunner({
    signInPopup: async () => ({
      user: {
        uid: 'google-uid-1',
        email: 'newbuyer@example.com',
        displayName: '  Alex Rivera  ',
      },
    }),
    syncProfile: async (payload) => {
      calls.sync.push(payload);
      return {
        id: 'google-uid-1',
        name: payload.name,
        email: 'newbuyer@example.com',
        phone: '',
        role: 'customer',
        isActive: true,
        addresses: [],
      };
    },
    getIdTokenResult: async (user, forceRefresh) => {
      calls.refresh.push({ uid: user.uid, forceRefresh });
      return { claims: {} };
    },
    signOutUser: async () => {
      calls.signOut += 1;
    },
  });

  const result = await run();
  assert.deepEqual(calls.sync, [{ name: 'Alex Rivera' }]);
  assert.deepEqual(calls.refresh, [{ uid: 'google-uid-1', forceRefresh: true }]);
  assert.equal(calls.signOut, 0);
  assert.equal(result.uid, undefined);
  assert.equal(result.id, 'google-uid-1');
  assert.equal(result.role, 'customer');
  assert.equal(result.isAdmin, false);
});

test('googleAuth: returning customer preserves existing profile and never passes empty overwrite fields', async () => {
  const syncPayloads = [];
  const run = createGoogleSignInRunner({
    signInPopup: async () => ({
      user: { uid: 'google-uid-2', email: 'returning@example.com', displayName: '   ' },
    }),
    syncProfile: async (payload) => {
      syncPayloads.push(payload);
      return {
        id: 'google-uid-2',
        name: 'Saved Customer Name',
        email: 'returning@example.com',
        phone: '9876543210',
        addresses: [{ id: 'addr_1', city: 'Bengaluru' }],
        role: 'customer',
        isActive: true,
      };
    },
    getIdTokenResult: async () => ({ claims: {} }),
    signOutUser: async () => {},
  });

  const result = await run();
  assert.deepEqual(syncPayloads, [{}]);
  assert.equal(result.name, 'Saved Customer Name');
  assert.equal(result.phone, '9876543210');
  assert.equal(result.addresses.length, 1);
  assert.equal(result.isAdmin, false);
});

test('googleAuth: never grants admin privileges without verified server custom claims', async () => {
  const run = createGoogleSignInRunner({
    signInPopup: async () => ({
      user: { uid: 'stale-role-uid', email: 'user@example.com', displayName: 'Regular User' },
    }),
    syncProfile: async () => ({
      id: 'stale-role-uid',
      name: 'Regular User',
      email: 'user@example.com',
      role: 'admin',
      isActive: true,
    }),
    getIdTokenResult: async () => ({ claims: {} }),
    signOutUser: async () => {},
  });

  const result = await run();
  assert.equal(result.role, 'customer');
  assert.equal(result.isAdmin, false);
});

test('googleAuth: profile sync failure awaits sign-out and re-throws the original sync error', async () => {
  const events = [];
  const run = createGoogleSignInRunner({
    signInPopup: async () => ({
      user: { uid: 'sync-fail-uid', email: 'buyer@example.com', displayName: 'Buyer' },
    }),
    syncProfile: async () => {
      events.push('sync-start');
      throw new Error('syncUserProfile unavailable');
    },
    getIdTokenResult: async () => {
      events.push('token-refresh');
      return { claims: {} };
    },
    signOutUser: async () => {
      events.push('signout-start');
      await new Promise((r) => setTimeout(r, 15));
      events.push('signout-end');
    },
  });

  await assert.rejects(() => run(), /syncUserProfile unavailable/);
  assert.deepEqual(events, ['sync-start', 'signout-start', 'signout-end']);
});

test('googleAuth: sign-out failure during sync rollback does not hide the original sync error', async () => {
  let signOutCalled = false;
  const run = createGoogleSignInRunner({
    signInPopup: async () => ({
      user: { uid: 'rollback-err-uid', email: 'buyer@example.com', displayName: 'Buyer' },
    }),
    syncProfile: async () => {
      throw new Error('Original profile sync failure');
    },
    getIdTokenResult: async () => ({ claims: {} }),
    signOutUser: async () => {
      signOutCalled = true;
      throw new Error('Secondary sign-out failure');
    },
  });

  await assert.rejects(() => run(), /Original profile sync failure/);
  assert.equal(signOutCalled, true);
});

test('googleAuth: signs out and rejects deactivated customer accounts', async () => {
  let signedOut = false;
  const run = createGoogleSignInRunner({
    signInPopup: async () => ({
      user: { uid: 'disabled-uid', email: 'disabled@example.com', displayName: 'Disabled' },
    }),
    syncProfile: async () => ({
      id: 'disabled-uid',
      isActive: false,
      role: 'customer',
    }),
    getIdTokenResult: async () => ({ claims: {} }),
    signOutUser: async () => {
      signedOut = true;
    },
  });

  await assert.rejects(() => run(), /deactivated/i);
  assert.equal(signedOut, true);
});

test('googleAuth: sign-out failure on deactivated account does not mask deactivation error and passes fbUser', async () => {
  let receivedFbUser = null;
  let signOutAttempted = false;
  const run = createGoogleSignInRunner({
    signInPopup: async () => ({
      user: { uid: 'disabled-uid-2', email: 'disabled2@example.com', displayName: 'Disabled 2' },
    }),
    syncProfile: async (_payload, fbUser) => {
      receivedFbUser = fbUser;
      return { id: 'disabled-uid-2', isActive: false, role: 'customer' };
    },
    getIdTokenResult: async () => ({ claims: {} }),
    signOutUser: async () => {
      signOutAttempted = true;
      throw new Error('secondary sign-out failure');
    },
  });

  await assert.rejects(() => run(), /deactivated/i);
  assert.equal(receivedFbUser?.uid, 'disabled-uid-2');
  assert.equal(signOutAttempted, true);
});

test('googleAuth: prevents duplicate concurrent popup submissions', async () => {
  let popupCalls = 0;
  let resolvePopup;
  const run = createGoogleSignInRunner({
    signInPopup: () => {
      popupCalls += 1;
      return new Promise((res) => {
        resolvePopup = () =>
          res({ user: { uid: 'dup-uid', email: 'dup@example.com', displayName: 'Dup User' } });
      });
    },
    syncProfile: async () => ({ id: 'dup-uid', role: 'customer', isActive: true }),
    getIdTokenResult: async () => ({ claims: {} }),
    signOutUser: async () => {},
  });

  const p1 = run();
  const p2 = run();
  resolvePopup();
  const [r1, r2] = await Promise.all([p1, p2]);

  assert.equal(popupCalls, 1);
  assert.deepEqual(r1, r2);
});

test('googleAuth: maps popup cancel, blocked popup, account conflict, provider disabled, and network errors cleanly', async () => {
  const cases = [
    ['auth/popup-closed-by-user', /cancelled/i],
    ['auth/cancelled-popup-request', /cancelled/i],
    ['auth/popup-blocked', /pop-up was blocked/i],
    ['auth/account-exists-with-different-credential', /different sign-in method/i],
    ['auth/operation-not-allowed', /not enabled/i],
    ['auth/unauthorized-domain', /not authorized/i],
    ['auth/network-request-failed', /network error/i],
  ];

  for (const [code, regex] of cases) {
    let syncCalled = false;
    const run = createGoogleSignInRunner({
      signInPopup: async () => {
        const err = new Error(`Firebase: (${code}).`);
        err.code = code;
        throw err;
      },
      syncProfile: async () => {
        syncCalled = true;
      },
      getIdTokenResult: async () => ({ claims: {} }),
      signOutUser: async () => {},
    });

    await assert.rejects(() => run(), regex, `Failed mapping for ${code}`);
    assert.equal(syncCalled, false, `syncProfile must not run after ${code}`);
  }
});
