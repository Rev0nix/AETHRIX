const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, limit } = require('firebase/firestore');
const { ref, uploadBytes, getBytes } = require('firebase/storage');

const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const STORAGE_HOST = process.env.FIREBASE_STORAGE_EMULATOR_HOST || process.env.STORAGE_EMULATOR_HOST;

test('Firestore & Storage Security Rules suite', { skip: !FIRESTORE_HOST }, async (t) => {
  const firestoreRules = fs.readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8');
  const storageRules = fs.readFileSync(path.resolve(__dirname, '../../storage.rules'), 'utf8');

  const envConfig = {
    projectId: 'demo-aethrix',
    firestore: {
      rules: firestoreRules,
      host: FIRESTORE_HOST.split(':')[0],
      port: Number(FIRESTORE_HOST.split(':')[1]),
    },
  };
  if (STORAGE_HOST) {
    envConfig.storage = {
      rules: storageRules,
      host: STORAGE_HOST.split(':')[0],
      port: Number(STORAGE_HOST.split(':')[1]),
    };
  }

  const testEnv = await initializeTestEnvironment(envConfig);

  t.after(async () => {
    await testEnv.cleanup();
  });

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore();
    await setDoc(doc(adminDb, 'products', 'prod-active'), {
      name: 'Active Earbuds',
      slug: 'active-earbuds',
      category: 'electronics',
      price: 2999,
      stock: 10,
      isActive: true,
    });
    await setDoc(doc(adminDb, 'products', 'prod-inactive'), {
      name: 'Hidden Draft',
      slug: 'hidden-draft',
      category: 'electronics',
      price: 999,
      stock: 5,
      isActive: false,
    });
    await setDoc(doc(adminDb, 'orders', 'order-u1'), {
      orderNumber: 'AX2026-111111',
      userId: 'user-1',
      totalPrice: 2999,
      status: 'confirmed',
    });
    await setDoc(doc(adminDb, 'coupons', 'SAVE10'), {
      code: 'SAVE10',
      type: 'percent',
      value: 10,
      isActive: true,
    });
    await setDoc(doc(adminDb, 'contactMessages', 'msg-1'), {
      name: 'Alice',
      email: 'alice@example.com',
      message: 'Hello support!',
    });
    await setDoc(doc(adminDb, 'users', 'user-disabled'), {
      name: 'Disabled User',
      email: 'disabled@example.com',
      role: 'customer',
      isActive: false,
    });
    await setDoc(doc(adminDb, 'razorpayPayments', 'pay_seed1'), {
      orderId: 'order-u1',
      amount: 299900,
    });
    await setDoc(doc(adminDb, 'razorpayWebhookEvents', 'evt_seed1'), {
      event: 'payment.captured',
    });
    await setDoc(doc(adminDb, 'rateLimits', 'contact_127.0.0.1'), {
      count: 1,
    });
  });

  const anonCtx = testEnv.unauthenticatedContext();
  const user1Ctx = testEnv.authenticatedContext('user-1', { email: 'u1@example.com' });
  const user2Ctx = testEnv.authenticatedContext('user-2', { email: 'u2@example.com' });
  const disabledCtx = testEnv.authenticatedContext('user-disabled', { email: 'disabled@example.com' });
  const adminCtx = testEnv.authenticatedContext('admin-1', {
    email: 'admin@aethrix.in',
    role: 'admin',
    admin: true,
  });

  const anonDb = anonCtx.firestore();
  const user1Db = user1Ctx.firestore();
  const user2Db = user2Ctx.firestore();
  const disabledDb = disabledCtx.firestore();
  const adminDb = adminCtx.firestore();

  await t.test('Products: active readable publicly, inactive readable only by admin, client writes denied', async () => {
    await assertSucceeds(getDoc(doc(anonDb, 'products', 'prod-active')));
    await assertSucceeds(getDoc(doc(user1Db, 'products', 'prod-active')));
    await assertFails(getDoc(doc(anonDb, 'products', 'prod-inactive')));
    await assertFails(getDoc(doc(user1Db, 'products', 'prod-inactive')));
    await assertSucceeds(getDoc(doc(adminDb, 'products', 'prod-inactive')));
    // Strict rule keeps direct missing-document reads denied (no existence oracle)
    await assertFails(getDoc(doc(anonDb, 'products', 'nonexistent-product')));
    // Active slug lookup succeeds; inactive slug lookup yields no accessible result
    const activeSlugSnap = await assertSucceeds(
      getDocs(
        query(
          collection(anonDb, 'products'),
          where('isActive', '==', true),
          where('slug', '==', 'active-earbuds'),
          limit(1)
        )
      )
    );
    assert.equal(activeSlugSnap.size, 1);
    assert.equal(activeSlugSnap.docs[0].id, 'prod-active');
    const inactiveSlugSnap = await assertSucceeds(
      getDocs(
        query(
          collection(anonDb, 'products'),
          where('isActive', '==', true),
          where('slug', '==', 'hidden-draft'),
          limit(1)
        )
      )
    );
    assert.equal(inactiveSlugSnap.empty, true);
    await assertFails(setDoc(doc(user1Db, 'products', 'prod-hack'), { name: 'Hack', isActive: true, price: 0 }));
    await assertFails(setDoc(doc(adminDb, 'products', 'prod-hack'), { name: 'AdminClient', isActive: true, price: 10 }));
  });

  await t.test('Users: self-create must be role=customer & isActive=true; role escalation blocked', async () => {
    await assertFails(
      setDoc(doc(user1Db, 'users', 'user-1'), {
        name: 'Mallory',
        email: 'u1@example.com',
        role: 'admin',
        isActive: true,
      })
    );
    await assertSucceeds(
      setDoc(doc(user1Db, 'users', 'user-1'), {
        name: 'User One',
        email: 'u1@example.com',
        role: 'customer',
        isActive: true,
      })
    );
    await assertFails(updateDoc(doc(user1Db, 'users', 'user-1'), { role: 'admin' }));
    await assertFails(updateDoc(doc(user1Db, 'users', 'user-1'), { isActive: false }));
    await assertFails(updateDoc(doc(user1Db, 'users', 'user-1'), { email: 'other@example.com' }));
    await assertFails(updateDoc(doc(user1Db, 'users', 'user-1'), { mongoId: '507f1f77bcf86cd799439011' }));
    await assertFails(getDoc(doc(user2Db, 'users', 'user-1')));
    await assertSucceeds(getDoc(doc(adminDb, 'users', 'user-1')));
    // Legitimate profile & address updates (up to 10 addresses) must stay within rules expression limits
    await assertSucceeds(
      updateDoc(doc(user1Db, 'users', 'user-1'), {
        name: 'User One Updated',
        addresses: Array.from({ length: 10 }, (_, i) => ({
          id: `addr_${i}`,
          label: i === 0 ? 'Home' : 'Office',
          fullName: 'User One',
          phone: '9876543210',
          line1: `${12 + i} MG Road`,
          city: 'Bengaluru',
          state: 'KA',
          pincode: '560001',
          country: 'India',
          isDefault: i === 0,
        })),
      })
    );
    // Reject >10 addresses or bad address schema
    await assertFails(
      updateDoc(doc(user1Db, 'users', 'user-1'), {
        addresses: Array.from({ length: 11 }, (_, i) => ({
          id: `a_${i}`,
          fullName: 'Test',
          phone: '9999999999',
          line1: 'Line 1',
          city: 'City',
          state: 'State',
          pincode: '560001',
        })),
      })
    );
    // Deactivated user blocked from updating profile
    await assertFails(updateDoc(doc(disabledDb, 'users', 'user-disabled'), { name: 'Should Fail' }));
  });

  await t.test('Wishlist & Cart: strictly owner-only with schema validation', async () => {
    await assertSucceeds(setDoc(doc(user1Db, 'users', 'user-1', 'wishlist', 'prod-active'), { productId: 'prod-active' }));
    await assertFails(getDoc(doc(user2Db, 'users', 'user-1', 'wishlist', 'prod-active')));
    await assertSucceeds(
      setDoc(doc(user1Db, 'users', 'user-1', 'cart', 'prod-active--'), {
        key: 'prod-active--',
        productId: 'prod-active',
        qty: 2,
        price: 2999,
      })
    );
    await assertSucceeds(
      setDoc(
        doc(user1Db, 'users', 'user-1', 'cart', 'prod-active--'),
        {
          key: 'prod-active--',
          productId: 'prod-active',
          qty: 3,
          price: 2999,
        },
        { merge: true }
      )
    );
    await assertFails(
      setDoc(doc(user1Db, 'users', 'user-1', 'cart', 'prod-active--'), {
        key: 'prod-active--',
        productId: 'prod-active',
        qty: 0,
        price: 2999,
      })
    );
  });

  await t.test('Reviews: 1 per user, active parent product required, verifiedPurchase must start false, active users only, owner/admin delete only', async () => {
    await assertFails(
      setDoc(doc(user1Db, 'products', 'nonexistent-product', 'reviews', 'user-1'), {
        productId: 'nonexistent-product',
        userId: 'user-1',
        name: 'User One',
        rating: 5,
        comment: 'Missing parent!',
        verifiedPurchase: false,
      })
    );
    await assertFails(
      setDoc(doc(user1Db, 'products', 'prod-inactive', 'reviews', 'user-1'), {
        productId: 'prod-inactive',
        userId: 'user-1',
        name: 'User One',
        rating: 5,
        comment: 'Inactive parent!',
        verifiedPurchase: false,
      })
    );
    await assertFails(
      setDoc(doc(user1Db, 'products', 'prod-active', 'reviews', 'user-1'), {
        productId: 'prod-active',
        userId: 'user-1',
        name: 'User One',
        rating: 5,
        comment: 'Great!',
        verifiedPurchase: true,
      })
    );
    await assertFails(
      setDoc(doc(user1Db, 'products', 'prod-active', 'reviews', 'user-2'), {
        productId: 'prod-active',
        userId: 'user-1',
        name: 'User One',
        rating: 5,
        comment: 'Wrong doc id!',
        verifiedPurchase: false,
      })
    );
    await assertFails(
      setDoc(doc(user1Db, 'products', 'prod-active', 'reviews', 'user-1'), {
        productId: 'prod-active',
        userId: 'user-2',
        name: 'User One',
        rating: 5,
        comment: 'Spoofed userId!',
        verifiedPurchase: false,
      })
    );
    await assertFails(
      setDoc(doc(disabledDb, 'products', 'prod-active', 'reviews', 'user-disabled'), {
        productId: 'prod-active',
        userId: 'user-disabled',
        name: 'Disabled User',
        rating: 5,
        comment: 'Blocked review!',
        verifiedPurchase: false,
      })
    );
    await assertSucceeds(
      setDoc(doc(user1Db, 'products', 'prod-active', 'reviews', 'user-1'), {
        productId: 'prod-active',
        userId: 'user-1',
        name: 'User One',
        rating: 5,
        comment: 'Great product!',
        verifiedPurchase: false,
      })
    );
    await assertFails(deleteDoc(doc(user2Db, 'products', 'prod-active', 'reviews', 'user-1')));
    await assertSucceeds(deleteDoc(doc(user1Db, 'products', 'prod-active', 'reviews', 'user-1')));
  });

  await t.test('Orders, Coupons, ContactMessages, Server-Only & Default-Deny collections', async () => {
    await assertSucceeds(getDoc(doc(user1Db, 'orders', 'order-u1')));
    await assertFails(getDoc(doc(user2Db, 'orders', 'order-u1')));
    await assertSucceeds(getDoc(doc(adminDb, 'orders', 'order-u1')));
    await assertFails(updateDoc(doc(user1Db, 'orders', 'order-u1'), { status: 'delivered', isPaid: true }));
    await assertFails(setDoc(doc(user1Db, 'orders', 'order-fake'), { userId: 'user-1', totalPrice: 1 }));
    await assertFails(getDoc(doc(user1Db, 'coupons', 'SAVE10')));
    await assertFails(getDoc(doc(user1Db, 'contactMessages', 'msg-1')));
    await assertSucceeds(getDocs(collection(adminDb, 'contactMessages')));
    await assertFails(getDoc(doc(adminDb, 'razorpayPayments', 'pay_seed1')));
    await assertFails(getDoc(doc(adminDb, 'razorpayWebhookEvents', 'evt_seed1')));
    await assertFails(getDoc(doc(adminDb, 'rateLimits', 'contact_127.0.0.1')));
    await assertFails(setDoc(doc(adminDb, 'arbitraryUnknown', 'doc1'), { x: 1 }));
    await assertFails(getDoc(doc(user1Db, 'arbitraryUnknown', 'doc1')));
  });

  if (STORAGE_HOST) {
    await t.test('Storage Security Rules: public product read, admin-only image <=5MB upload, default deny', async () => {
      const anonStorage = anonCtx.storage();
      const userStorage = user1Ctx.storage();
      const adminStorage = adminCtx.storage();

      const validPng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
      await assertSucceeds(
        uploadBytes(ref(adminStorage, 'products/prod-active/photo.png'), validPng, {
          contentType: 'image/png',
        })
      );
      await assertSucceeds(getBytes(ref(anonStorage, 'products/prod-active/photo.png')));

      // Non-admin upload denied
      await assertFails(
        uploadBytes(ref(userStorage, 'products/prod-active/hack.png'), validPng, {
          contentType: 'image/png',
        })
      );
      await assertFails(
        uploadBytes(ref(anonStorage, 'products/prod-active/hack.png'), validPng, {
          contentType: 'image/png',
        })
      );

      // Non-image contentType denied
      await assertFails(
        uploadBytes(ref(adminStorage, 'products/prod-active/bad.txt'), new Uint8Array([65, 66]), {
          contentType: 'text/plain',
        })
      );

      // Oversized > 5MB upload denied
      const oversized = new Uint8Array(5 * 1024 * 1024 + 10);
      await assertFails(
        uploadBytes(ref(adminStorage, 'products/prod-active/huge.png'), oversized, {
          contentType: 'image/png',
        })
      );

      // Outside /products/ denied even for admin
      await assertFails(
        uploadBytes(ref(adminStorage, 'users/user-1/avatar.png'), validPng, {
          contentType: 'image/png',
        })
      );
    });
  }

  assert.ok(true);
});
