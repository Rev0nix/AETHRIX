import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNewCustomerProfilePayload,
  createProfileSyncCoordinator,
  ensureUserProfileWithClient,
  resolveClaimsAuthorization,
  runWithSignOutOnError,
  updateOwnProfileWithClient,
} from '../src/utils/profileHelpers.js';

const TS = { _sentinel: 'serverTimestamp' };
const serverTimestamp = () => TS;

test('buildNewCustomerProfilePayload: creates strict customer-only schema matching firestore.rules', () => {
  const payload = buildNewCustomerProfilePayload({
    fbUser: { uid: 'u1', email: '  NewUser@Example.COM ', displayName: 'Alex Mercer' },
    name: '',
    phone: ' 9876543210 ',
    nowTimestamp: TS,
  });

  assert.deepEqual(Object.keys(payload).sort(), [
    'addresses',
    'avatar',
    'createdAt',
    'email',
    'isActive',
    'name',
    'phone',
    'role',
    'updatedAt',
  ]);
  assert.equal(payload.email, 'newuser@example.com');
  assert.equal(payload.name, 'Alex Mercer');
  assert.equal(payload.phone, '9876543210');
  assert.equal(payload.role, 'customer');
  assert.equal(payload.isActive, true);
  assert.equal('mongoId' in payload, false);
  assert.equal('migratedFrom' in payload, false);
  assert.deepEqual(payload.addresses, []);
});

test('resolveClaimsAuthorization: derives admin strictly from verified server custom claims', () => {
  assert.deepEqual(resolveClaimsAuthorization({ claims: {} }), { isAdmin: false, role: 'customer' });
  assert.deepEqual(resolveClaimsAuthorization({ claims: { role: 'customer' } }), { isAdmin: false, role: 'customer' });
  assert.deepEqual(resolveClaimsAuthorization({ claims: { admin: true } }), { isAdmin: true, role: 'admin' });
  assert.deepEqual(resolveClaimsAuthorization({ claims: { role: 'admin' } }), { isAdmin: true, role: 'admin' });
});

test('ensureUserProfileWithClient: creates new customer profile without Cloud Functions', async () => {
  const writes = [];
  let signedOut = false;

  const profile = await ensureUserProfileWithClient({
    fbUser: { uid: 'new-1', email: 'buyer@example.com', displayName: 'Buyer One' },
    name: 'Buyer One',
    phone: '',
    getUserDoc: async () => null,
    createUserDoc: async (uid, data) => writes.push({ op: 'create', uid, data }),
    updateUserDoc: async (uid, data) => writes.push({ op: 'update', uid, data }),
    serverTimestamp,
    signOutUser: async () => { signedOut = true; },
  });

  assert.equal(signedOut, false);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].op, 'create');
  assert.equal(writes[0].data.role, 'customer');
  assert.equal(writes[0].data.isActive, true);
  assert.equal(profile.id, 'new-1');
  assert.equal(profile.role, 'customer');
});

test('ensureUserProfileWithClient: preserves existing customer & admin profile fields with zero unnecessary writes', async () => {
  const writes = [];
  const existingAdmin = {
    name: 'Existing Admin',
    email: 'admin@example.com',
    phone: '9999999999',
    role: 'admin',
    isActive: true,
    addresses: [{ id: 'a1', city: 'Mumbai' }],
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const result = await ensureUserProfileWithClient({
    fbUser: { uid: 'adm-1', email: 'admin@example.com', displayName: 'Google Name' },
    name: 'Google Name',
    phone: '1111111111',
    getUserDoc: async () => existingAdmin,
    createUserDoc: async (uid, data) => writes.push({ op: 'create', uid, data }),
    updateUserDoc: async (uid, data) => writes.push({ op: 'update', uid, data }),
    serverTimestamp,
    signOutUser: async () => {},
  });

  assert.equal(writes.length, 0);
  assert.equal(result.name, 'Existing Admin');
  assert.equal(result.phone, '9999999999');
  assert.equal(result.role, 'admin');
  assert.equal(result.addresses.length, 1);
});

test('ensureUserProfileWithClient: backfills only empty mutable fields and never touches email/role/isActive', async () => {
  const updates = [];
  await ensureUserProfileWithClient({
    fbUser: { uid: 'ret-1', email: 'newemail@example.com', displayName: 'Backfill Name' },
    name: 'Backfill Name',
    phone: '9000000001',
    getUserDoc: async () => ({
      name: '',
      email: 'old@example.com',
      phone: '',
      role: 'customer',
      isActive: true,
    }),
    createUserDoc: async () => { throw new Error('must not create'); },
    updateUserDoc: async (uid, data) => updates.push({ uid, data }),
    serverTimestamp,
  });

  assert.equal(updates.length, 1);
  assert.deepEqual(Object.keys(updates[0].data).sort(), ['name', 'phone', 'updatedAt']);
  assert.equal('email' in updates[0].data, false);
  assert.equal('role' in updates[0].data, false);
  assert.equal('isActive' in updates[0].data, false);
});

test('ensureUserProfileWithClient: blocks deactivated account and signs out', async () => {
  let signedOut = false;
  await assert.rejects(
    () =>
      ensureUserProfileWithClient({
        fbUser: { uid: 'off-1', email: 'off@example.com' },
        getUserDoc: async () => ({ name: 'Off', email: 'off@example.com', isActive: false, role: 'customer' }),
        createUserDoc: async () => {},
        updateUserDoc: async () => {},
        serverTimestamp,
        signOutUser: async () => { signedOut = true; },
      }),
    /deactivated/i
  );
  assert.equal(signedOut, true);
});

test('ensureUserProfileWithClient: signs out on write failure without masking original error', async () => {
  let signedOut = false;
  await assert.rejects(
    () =>
      ensureUserProfileWithClient({
        fbUser: { uid: 'fail-1', email: 'fail@example.com' },
        getUserDoc: async () => null,
        createUserDoc: async () => { throw new Error('permission-denied on create'); },
        updateUserDoc: async () => {},
        serverTimestamp,
        signOutUser: async () => {
          signedOut = true;
          throw new Error('secondary signOut error');
        },
      }),
    /permission-denied on create/
  );
  assert.equal(signedOut, true);
});

test('updateOwnProfileWithClient: allows only name/phone/updatedAt, blocks deactivated/missing, syncs Auth displayName', async () => {
  const updates = [];
  let updatedDisplayName = null;

  const res = await updateOwnProfileWithClient({
    fbUser: { uid: 'cust-1', email: 'c@example.com' },
    name: '  Updated Name  ',
    phone: '  9123456789  ',
    getUserDoc: async () => ({ name: 'Old', phone: '', email: 'c@example.com', role: 'customer', isActive: true }),
    updateUserDoc: async (uid, data) => updates.push({ uid, data }),
    updateAuthDisplayName: async (dn) => { updatedDisplayName = dn; },
    serverTimestamp,
  });

  assert.equal(updates.length, 1);
  assert.deepEqual(Object.keys(updates[0].data).sort(), ['name', 'phone', 'updatedAt']);
  assert.equal(updatedDisplayName, 'Updated Name');
  assert.equal(res.name, 'Updated Name');
  assert.equal(res.phone, '9123456789');

  await assert.rejects(
    () =>
      updateOwnProfileWithClient({
        fbUser: { uid: 'cust-off' },
        name: 'Try',
        getUserDoc: async () => ({ isActive: false }),
        updateUserDoc: async () => {},
        serverTimestamp,
      }),
    /deactivated/i
  );

  await assert.rejects(
    () =>
      updateOwnProfileWithClient({
        fbUser: { uid: 'cust-missing' },
        name: 'Try',
        getUserDoc: async () => null,
        updateUserDoc: async () => {},
        serverTimestamp,
      }),
    /not found/i
  );

  await assert.rejects(
    () =>
      updateOwnProfileWithClient({
        fbUser: { uid: 'cust-1' },
        name: '   ',
        getUserDoc: async () => ({ isActive: true }),
        updateUserDoc: async () => {},
        serverTimestamp,
      }),
    /between 1 and 120/
  );

  // Boundary lengths: name > 120 and phone > 30
  await assert.rejects(
    () =>
      updateOwnProfileWithClient({
        fbUser: { uid: 'cust-1' },
        name: 'A'.repeat(121),
        getUserDoc: async () => ({ isActive: true }),
        updateUserDoc: async () => {},
        serverTimestamp,
      }),
    /between 1 and 120/
  );
  await assert.rejects(
    () =>
      updateOwnProfileWithClient({
        fbUser: { uid: 'cust-1' },
        phone: '9'.repeat(31),
        getUserDoc: async () => ({ isActive: true }),
        updateUserDoc: async () => {},
        serverTimestamp,
      }),
    /at most 30/
  );
});

test('updateOwnProfileWithClient: reports Auth displayName sync failure explicitly without losing Firestore update', async () => {
  const updates = [];
  const res = await updateOwnProfileWithClient({
    fbUser: { uid: 'cust-2' },
    name: 'New Display Name',
    phone: '9999988888',
    getUserDoc: async () => ({ name: 'Old', phone: '', isActive: true, role: 'customer' }),
    updateUserDoc: async (uid, data) => updates.push({ uid, data }),
    updateAuthDisplayName: async () => { throw new Error('auth network error'); },
    serverTimestamp,
  });

  assert.equal(updates.length, 1);
  assert.deepEqual(Object.keys(updates[0].data).sort(), ['name', 'phone', 'updatedAt']);
  assert.equal(res.name, 'New Display Name');
  assert.equal(res.phone, '9999988888');
  assert.equal(res.authDisplayNameSynced, false);
  assert.match(res.authSyncWarning, /sign-in display name could not be updated/i);
});

test('createProfileSyncCoordinator: deduplicates concurrent create, preserves phone, and cleans up on resolve/reject', async () => {
  let dbDoc = null;
  let createCalls = 0;
  let updateCalls = 0;
  let releaseGet;
  const getStarted = new Promise((res) => { releaseGet = res; });
  let allowGetResolve;
  const waitGet = new Promise((res) => { allowGetResolve = res; });

  const coordinator = createProfileSyncCoordinator({
    getUserDoc: async () => {
      releaseGet();
      await waitGet;
      return dbDoc;
    },
    createUserDoc: async (_uid, data) => {
      createCalls += 1;
      dbDoc = { ...data };
    },
    updateUserDoc: async (_uid, updates) => {
      updateCalls += 1;
      dbDoc = { ...dbDoc, ...updates };
    },
    serverTimestamp,
  });

  // onAuthStateChanged starts first with {}, register() arrives concurrently with { name, phone }
  const pGetMe = coordinator.ensureProfile({ uid: 'race-1', email: 'race@example.com' }, {});
  await getStarted;
  assert.equal(coordinator.hasInFlight('race-1'), true);
  const pRegister = coordinator.ensureProfile(
    { uid: 'race-1', email: 'race@example.com' },
    { name: 'Race User', phone: '9876500001' }
  );

  allowGetResolve();
  const [meRes, regRes] = await Promise.all([pGetMe, pRegister]);

  assert.equal(createCalls, 1);
  assert.equal(updateCalls, 1); // backfilled missing phone/name cleanly
  assert.equal(dbDoc.phone, '9876500001');
  assert.equal(regRes.phone, '9876500001');
  assert.equal(meRes.id, 'race-1');
  assert.equal(coordinator.hasInFlight('race-1'), false);
  assert.equal(coordinator.inFlightCount(), 0);

  // Verify cleanup after rejected operation (no permanent cached rejection)
  let shouldFail = true;
  const failingCoord = createProfileSyncCoordinator({
    getUserDoc: async () => {
      if (shouldFail) {
        const err = new Error('permission-denied');
        err.code = 'permission-denied';
        throw err;
      }
      return { name: 'Recovered', email: 'ok@example.com', isActive: true, role: 'customer' };
    },
    createUserDoc: async () => {},
    updateUserDoc: async () => {},
    serverTimestamp,
  });

  await assert.rejects(() => failingCoord.ensureProfile({ uid: 'fail-uid', email: 'ok@example.com' }), /permission-denied/);
  assert.equal(failingCoord.hasInFlight('fail-uid'), false);
  assert.equal(failingCoord.inFlightCount(), 0);

  shouldFail = false;
  const recovered = await failingCoord.ensureProfile({ uid: 'fail-uid', email: 'ok@example.com' });
  assert.equal(recovered.name, 'Recovered');
});

test('ensureUserProfileWithClient: recovers from cross-tab permission-denied create race without signing out', async () => {
  let getCount = 0;
  let signedOut = false;
  const updates = [];

  const profile = await ensureUserProfileWithClient({
    fbUser: { uid: 'tab-1', email: 'tab@example.com' },
    name: 'Tab User',
    phone: '9000012345',
    getUserDoc: async () => {
      getCount += 1;
      if (getCount === 1) return null;
      return { name: 'Tab User', email: 'tab@example.com', phone: '', isActive: true, role: 'customer' };
    },
    createUserDoc: async () => {
      const err = new Error('permission-denied');
      err.code = 'permission-denied';
      throw err;
    },
    updateUserDoc: async (uid, data) => updates.push({ uid, data }),
    serverTimestamp,
    signOutUser: async () => { signedOut = true; },
  });

  assert.equal(signedOut, false);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].data.phone, '9000012345');
  assert.equal(profile.phone, '9000012345');
});

test('security regressions: malicious payloads, malformed claims, permission-denied updates, and sign-out failures', async () => {
  // Malicious extra fields on profile creation are completely ignored
  const safe = buildNewCustomerProfilePayload({
    fbUser: { uid: 'm1', email: 'm@example.com', displayName: 'M', role: 'admin', isActive: false, mongoId: 'evil', migratedFrom: 'mongodb' },
    name: 'M',
    phone: '123',
    nowTimestamp: TS,
  });
  assert.equal(safe.role, 'customer');
  assert.equal(safe.isActive, true);
  assert.equal('mongoId' in safe, false);
  assert.equal('migratedFrom' in safe, false);

  // Existing admin claim with missing Firestore doc creates customer doc while session remains admin
  const authz = resolveClaimsAuthorization({ claims: { admin: true } });
  assert.deepEqual(authz, { isAdmin: true, role: 'admin' });
  assert.equal(safe.role, 'customer');

  // Missing and malformed token claims never grant admin
  for (const badToken of [null, undefined, {}, { claims: null }, { claims: { admin: 'true' } }, { claims: { role: 'ADMIN' } }, { claims: { admin: 1 } }]) {
    assert.deepEqual(resolveClaimsAuthorization(badToken), { isAdmin: false, role: 'customer' });
  }

  // runWithSignOutOnError preserves original error when signOut throws
  let signOutTried = false;
  await assert.rejects(
    () =>
      runWithSignOutOnError(
        async () => { throw new Error('original register/login error'); },
        async () => {
          signOutTried = true;
          throw new Error('secondary signOut failure');
        }
      ),
    /original register\/login error/
  );
  assert.equal(signOutTried, true);

  // Deactivated account error preserved even if signOutUser throws
  await assert.rejects(
    () =>
      ensureUserProfileWithClient({
        fbUser: { uid: 'deact-1', email: 'd@example.com' },
        getUserDoc: async () => ({ isActive: false, role: 'customer' }),
        createUserDoc: async () => {},
        updateUserDoc: async () => {},
        serverTimestamp,
        signOutUser: async () => { throw new Error('signout network error'); },
      }),
    /deactivated/i
  );

  // permission-denied on updateUserDoc triggers sign-out cleanly
  let signedOutOnUpdateFail = false;
  await assert.rejects(
    () =>
      ensureUserProfileWithClient({
        fbUser: { uid: 'upd-fail', email: 'u@example.com' },
        name: 'Backfill',
        getUserDoc: async () => ({ name: '', isActive: true, role: 'customer' }),
        createUserDoc: async () => {},
        updateUserDoc: async () => {
          const err = new Error('permission-denied');
          err.code = 'permission-denied';
          throw err;
        },
        serverTimestamp,
        signOutUser: async () => { signedOutOnUpdateFail = true; },
      }),
    /permission-denied/
  );
  assert.equal(signedOutOnUpdateFail, true);
});
