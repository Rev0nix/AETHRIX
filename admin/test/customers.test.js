import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_CUSTOMER_FIELDS,
  ACCOUNT_ACCESS_TOGGLE_ENABLED,
  ACCOUNT_ACCESS_DISABLED_REASON,
  projectCustomerDocument,
  projectCustomerList,
  getCustomersViewState,
  resolveAccountAccessToggleAction,
} from '../src/utils/customerHelpers.js';
import { buildNormalizedFirebaseError } from '../src/utils/firebaseErrors.js';

test('customerHelpers: projects only approved display fields and excludes sensitive PII', () => {
  const rawDoc = {
    name: 'Asha Rao',
    email: 'asha@example.com',
    role: 'customer',
    isActive: true,
    createdAt: { toDate: () => new Date('2026-12-20T10:00:00.000Z') },
    // Fields that MUST be excluded from component state
    addresses: [{ line1: '123 Secret St', pincode: '560001' }],
    phone: '9876543210',
    avatar: 'https://example.com/avatar.png',
    mongoId: '507f1f77bcf86cd799439011',
    migratedFrom: 'mongodb',
    internalNote: 'sensitive',
  };

  const projected = projectCustomerDocument('uid_123', rawDoc);
  assert.deepEqual(Object.keys(projected).sort(), [...ALLOWED_CUSTOMER_FIELDS].sort());
  assert.deepEqual(projected, {
    _id: 'uid_123',
    id: 'uid_123',
    name: 'Asha Rao',
    email: 'asha@example.com',
    role: 'customer',
    isActive: true,
    createdAt: '2026-12-20T10:00:00.000Z',
  });

  for (const forbidden of ['addresses', 'phone', 'avatar', 'mongoId', 'migratedFrom', 'internalNote']) {
    assert.equal(forbidden in projected, false, `expected ${forbidden} to be excluded`);
  }
});

test('customerHelpers: projectCustomerList handles snapshots, nulls, and admin role safely', () => {
  const res = projectCustomerList([
    null,
    {
      id: 'admin_1',
      data: () => ({
        name: 'AETHRIX Admin',
        email: 'admin@example.com',
        role: 'admin',
        isActive: true,
        phone: '9999999999',
        addresses: [],
        createdAt: { _seconds: 1700000000 },
      }),
    },
    {
      id: 'cust_2',
      data: () => ({
        name: 'Disabled User',
        email: 'disabled@example.com',
        role: 'superadmin', // unknown role must never elevate to admin
        isActive: false,
      }),
    },
  ]);

  assert.equal(res.total, 2);
  assert.equal(res.users.length, 2);
  assert.equal(res.users[0].role, 'admin');
  assert.equal('phone' in res.users[0], false);
  assert.equal('addresses' in res.users[0], false);
  assert.equal(res.users[0].createdAt, new Date(1700000000 * 1000).toISOString());

  assert.equal(res.users[1].role, 'customer');
  assert.equal(res.users[1].isActive, false);
  assert.equal(res.users[1].createdAt, null);
});

test('firebaseErrors: normalizes functions/internal, functions/not-found, and functions/unavailable cleanly', () => {
  const internalErr = buildNormalizedFirebaseError({ code: 'functions/internal', message: 'internal' });
  assert.equal(internalErr.code, 'functions/internal');
  assert.match(internalErr.message, /failed or is currently unavailable/i);
  assert.doesNotMatch(internalErr.message, /undeployed/i); // must not assume every internal error is undeployed

  const notFoundErr = buildNormalizedFirebaseError({ code: 'functions/not-found', message: 'not-found' });
  assert.equal(notFoundErr.code, 'functions/not-found');
  assert.match(notFoundErr.message, /could not be found|deployed/i);

  const unavailableErr = buildNormalizedFirebaseError({ code: 'functions/unavailable', message: 'unavailable' });
  assert.equal(unavailableErr.code, 'functions/unavailable');
  assert.match(unavailableErr.message, /temporarily unavailable/i);

  // Existing auth mappings preserved
  const badCred = buildNormalizedFirebaseError({ code: 'auth/invalid-credential', message: 'Firebase: Error' });
  assert.equal(badCred.message, 'Invalid email or password');
  assert.equal(badCred.code, 'auth/invalid-credential');

  const permErr = buildNormalizedFirebaseError({ code: 'permission-denied', message: 'Missing permissions' });
  assert.equal(permErr.code, 'permission-denied');
  assert.match(permErr.message, /permission/i);
});

test('customerHelpers: view state covers loading, error, empty, and ready states', () => {
  assert.equal(getCustomersViewState({ loading: true, error: '', users: [] }), 'loading');
  assert.equal(getCustomersViewState({ loading: false, error: 'boom', users: [{ id: '1' }] }), 'error');
  assert.equal(getCustomersViewState({ loading: false, error: '', users: [] }), 'empty');
  assert.equal(getCustomersViewState({ loading: false, error: '', users: [{ id: '1' }] }), 'ready');
});

test('customerHelpers: Account Access toggle is disabled by default on Spark and blocks updates', () => {
  assert.equal(ACCOUNT_ACCESS_TOGGLE_ENABLED, false);

  const blocked = resolveAccountAccessToggleAction({ uid: 'uid_123' });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, ACCOUNT_ACCESS_DISABLED_REASON);

  // Even if explicitly enabled, missing UID or concurrent toggle is blocked
  assert.equal(resolveAccountAccessToggleAction({ enabled: true, uid: '' }).allowed, false);
  assert.equal(resolveAccountAccessToggleAction({ enabled: true, uid: 'uid_1', togglingId: 'uid_2' }).allowed, false);
  assert.equal(resolveAccountAccessToggleAction({ enabled: true, uid: 'uid_1', togglingId: '' }).allowed, true);
});
