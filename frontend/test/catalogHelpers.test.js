import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getProductByIdOrSlugWithClient,
  resolveWishlistItemsWithClient,
} from '../src/utils/catalogHelpers.js';

function makeDocSnap(id, data) {
  return {
    id,
    exists: () => data !== null && data !== undefined,
    data: () => data,
  };
}

function serialize(snap) {
  if (!snap || !snap.exists()) return null;
  return { _id: snap.id, id: snap.id, ...snap.data() };
}

function makeQuerySnap(docs) {
  return {
    empty: docs.length === 0,
    docs,
  };
}

function makeFirebaseError(code, message = code) {
  const err = new Error(message);
  err.code = code;
  return err;
}

test('catalogHelpers: returns null for empty product identifier without querying', async () => {
  let called = false;
  const result = await getProductByIdOrSlugWithClient({
    idOrSlug: '',
    getByIdDoc: async () => {
      called = true;
      return makeDocSnap('x', { isActive: true });
    },
    queryBySlug: async () => {
      called = true;
      return makeQuerySnap([]);
    },
    serialize,
  });

  assert.equal(result, null);
  assert.equal(called, false);
});

test('catalogHelpers: returns active product found by document ID without slug fallback', async () => {
  let slugCalled = false;
  const result = await getProductByIdOrSlugWithClient({
    idOrSlug: 'prod-active',
    getByIdDoc: async (id) => makeDocSnap(id, { name: 'Earbuds', isActive: true }),
    queryBySlug: async () => {
      slugCalled = true;
      return makeQuerySnap([]);
    },
    serialize,
  });

  assert.equal(result._id, 'prod-active');
  assert.equal(result.name, 'Earbuds');
  assert.equal(slugCalled, false);
});

test('catalogHelpers: falls back to slug query when direct lookup throws permission-denied', async () => {
  let slugQueriedWith = null;
  const result = await getProductByIdOrSlugWithClient({
    idOrSlug: 'active-earbuds',
    getByIdDoc: async () => {
      throw makeFirebaseError('permission-denied', 'Missing or insufficient permissions.');
    },
    queryBySlug: async (slug) => {
      slugQueriedWith = slug;
      return makeQuerySnap([
        makeDocSnap('prod-active', { name: 'Active Earbuds', slug: 'active-earbuds', isActive: true }),
      ]);
    },
    serialize,
  });

  assert.equal(slugQueriedWith, 'active-earbuds');
  assert.equal(result._id, 'prod-active');
  assert.equal(result.slug, 'active-earbuds');
});

test('catalogHelpers: returns null when product is missing from both ID and slug lookups', async () => {
  const fromDenied = await getProductByIdOrSlugWithClient({
    idOrSlug: 'missing-slug',
    getByIdDoc: async () => {
      throw makeFirebaseError('permission-denied');
    },
    queryBySlug: async () => makeQuerySnap([]),
    serialize,
  });
  assert.equal(fromDenied, null);

  const fromMissingSnap = await getProductByIdOrSlugWithClient({
    idOrSlug: 'missing-id',
    getByIdDoc: async (id) => makeDocSnap(id, null),
    queryBySlug: async () => makeQuerySnap([]),
    serialize,
  });
  assert.equal(fromMissingSnap, null);
});

test('catalogHelpers: never returns an inactive product from ID or slug lookups', async () => {
  const fromIdAndSlug = await getProductByIdOrSlugWithClient({
    idOrSlug: 'prod-inactive',
    getByIdDoc: async (id) => makeDocSnap(id, { name: 'Draft', isActive: false }),
    queryBySlug: async () =>
      makeQuerySnap([makeDocSnap('prod-inactive', { name: 'Draft', isActive: false })]),
    serialize,
  });

  assert.equal(fromIdAndSlug, null);
});

test('catalogHelpers: propagates unexpected errors from product lookup', async () => {
  await assert.rejects(
    () =>
      getProductByIdOrSlugWithClient({
        idOrSlug: 'prod-active',
        getByIdDoc: async () => {
          throw makeFirebaseError('unavailable', 'Service unavailable');
        },
        queryBySlug: async () => makeQuerySnap([]),
        serialize,
      }),
    (err) => err.code === 'unavailable'
  );
});

test('catalogHelpers: wishlist skips permission-denied, not-found, missing, and inactive products while preserving valid siblings and shape', async () => {
  const wishlistDocs = [
    { id: 'prod-active-1', data: () => ({ addedAt: '2026-01-01T00:00:00Z' }) },
    { id: 'prod-denied', data: () => ({ addedAt: '2026-01-02T00:00:00Z' }) },
    { id: 'prod-not-found', data: () => ({ addedAt: '2026-01-03T00:00:00Z' }) },
    { id: 'prod-missing', data: () => ({ addedAt: '2026-01-04T00:00:00Z' }) },
    { id: 'prod-inactive', data: () => ({ addedAt: '2026-01-05T00:00:00Z' }) },
    { id: 'prod-active-2', data: () => ({ addedAt: '2026-01-06T00:00:00Z' }) },
  ];

  // Freeze wishlist entries to verify no mutations or deletions are attempted
  wishlistDocs.forEach((entry) => Object.freeze(entry));
  Object.freeze(wishlistDocs);

  const requestedIds = [];
  const items = await resolveWishlistItemsWithClient({
    wishlistDocs,
    getProductDoc: async (productId) => {
      requestedIds.push(productId);
      if (productId === 'prod-denied') throw makeFirebaseError('permission-denied');
      if (productId === 'prod-not-found') throw makeFirebaseError('not-found');
      if (productId === 'prod-missing') return makeDocSnap(productId, null);
      if (productId === 'prod-inactive') return makeDocSnap(productId, { name: 'Draft', isActive: false });
      return makeDocSnap(productId, { name: `Product ${productId}`, isActive: true });
    },
    serialize,
  });

  assert.deepEqual(requestedIds, [
    'prod-active-1',
    'prod-denied',
    'prod-not-found',
    'prod-missing',
    'prod-inactive',
    'prod-active-2',
  ]);
  assert.equal(items.length, 2);
  assert.deepEqual(items, [
    {
      _id: 'prod-active-1',
      product: { _id: 'prod-active-1', id: 'prod-active-1', name: 'Product prod-active-1', isActive: true },
      addedAt: '2026-01-01T00:00:00Z',
    },
    {
      _id: 'prod-active-2',
      product: { _id: 'prod-active-2', id: 'prod-active-2', name: 'Product prod-active-2', isActive: true },
      addedAt: '2026-01-06T00:00:00Z',
    },
  ]);
});

test('catalogHelpers: propagates unexpected errors from wishlist resolution', async () => {
  await assert.rejects(
    () =>
      resolveWishlistItemsWithClient({
        wishlistDocs: [{ id: 'prod-active', data: () => ({ addedAt: null }) }],
        getProductDoc: async () => {
          throw makeFirebaseError('unavailable', 'Network unavailable');
        },
        serialize,
      }),
    (err) => err.code === 'unavailable'
  );
});
