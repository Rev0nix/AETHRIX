/**
 * Safe, idempotent, restartable MongoDB -> Firebase Auth & Firestore migration script.
 *
 * - Runs in DRY-RUN mode by default (reads MongoDB, validates records, logs counts, writes NOTHING).
 * - Pass `--apply` to write to Firebase Auth & Firestore.
 * - Existing Firestore documents are NOT overwritten unless `--overwrite` is explicitly passed.
 * - Never deletes or mutates MongoDB documents.
 *
 * Usage:
 *   MONGO_URI="..." GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node migration/migrateMongoToFirestore.js
 *   MONGO_URI="..." GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node migration/migrateMongoToFirestore.js --apply
 *   MONGO_URI="..." GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node migration/migrateMongoToFirestore.js --apply --overwrite
 */
const { ALLOWED_CATEGORIES, buildSearchTokens, makeSlug } = require('../functions/src/utils/productHelpers');

const APPLY = process.argv.includes('--apply');
const OVERWRITE = process.argv.includes('--overwrite');

async function commitBatch(db, ops) {
  const BATCH_LIMIT = 400;
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = db.batch();
    for (const fn of ops.slice(i, i + BATCH_LIMIT)) {
      fn(batch);
    }
    await batch.commit();
  }
}

async function fetchExistingIdSet(colRef) {
  const snap = await colRef.select().get();
  return new Set(snap.docs.map((d) => d.id));
}

async function fetchExistingPathSet(colGroup) {
  const snap = await colGroup.select().get();
  return new Set(snap.docs.map((d) => d.ref.path));
}

function shouldSkipExistingPath(docPath, existingPaths, overwrite) {
  return !overwrite && existingPaths.has(docPath);
}

function validateRecords({ users, products, orders, reviews, coupons, wishlists, contacts }) {
  const warnings = [];
  const validUsers = [];
  for (const u of users) {
    const email = String(u.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      warnings.push(`Skipped malformed User ${u._id}: invalid/missing email`);
      continue;
    }
    validUsers.push({ ...u, email });
  }

  const validProducts = [];
  for (const p of products) {
    if (!p.name || !p.category || !ALLOWED_CATEGORIES.includes(p.category) || !Number.isFinite(Number(p.price))) {
      warnings.push(`Skipped malformed Product ${p._id}: missing name, price, or unsupported category (${p.category})`);
      continue;
    }
    validProducts.push(p);
  }

  const validCoupons = [];
  for (const c of coupons) {
    const code = String(c.code || '').trim().toUpperCase();
    if (!code || !['percent', 'flat'].includes(c.type) || !Number.isFinite(Number(c.value))) {
      warnings.push(`Skipped malformed Coupon ${c._id}: invalid code/type/value`);
      continue;
    }
    validCoupons.push({ ...c, code });
  }

  const validOrders = [];
  for (const o of orders) {
    if (!o.orderNumber || !o.user || !Array.isArray(o.items) || o.items.length === 0) {
      warnings.push(`Skipped malformed Order ${o._id}: missing orderNumber, user, or items`);
      continue;
    }
    validOrders.push(o);
  }

  const validReviews = [];
  for (const r of reviews) {
    const rating = Number(r.rating);
    if (!r.product || !r.user || !Number.isFinite(rating) || rating < 1 || rating > 5 || !r.comment) {
      warnings.push(`Skipped malformed Review ${r._id}: missing product/user/comment or invalid rating`);
      continue;
    }
    validReviews.push(r);
  }

  const validContacts = [];
  for (const m of contacts) {
    if (!m.name || !m.email || !m.message) {
      warnings.push(`Skipped malformed Contact ${m._id}: missing name/email/message`);
      continue;
    }
    validContacts.push(m);
  }

  return {
    warnings,
    validUsers,
    validProducts,
    validCoupons,
    validOrders,
    validReviews,
    validWishlists: wishlists,
    validContacts,
  };
}

async function main() {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI environment variable is required.');
    process.exit(1);
  }

  const mongoose = require('../backend/node_modules/mongoose');
  const UserModel = require('../backend/models/User');
  const ProductModel = require('../backend/models/Product');
  const OrderModel = require('../backend/models/Order');
  const ReviewModel = require('../backend/models/Review');
  const CouponModel = require('../backend/models/Coupon');
  const WishlistModel = require('../backend/models/Wishlist');
  const ContactModel = require('../backend/models/Contact');

  console.log(`Mode: ${APPLY ? 'APPLY (writing to Firebase)' : 'DRY-RUN (read-only)'}`);
  console.log(`Overwrite existing Firestore docs: ${OVERWRITE ? 'YES (--overwrite)' : 'NO (skip existing)'}`);

  await mongoose.connect(process.env.MONGO_URI);

  const [users, products, orders, reviews, coupons, wishlists, contacts] = await Promise.all([
    UserModel.find().lean(),
    ProductModel.find().lean(),
    OrderModel.find().lean(),
    ReviewModel.find().lean(),
    CouponModel.find().lean(),
    WishlistModel.find().lean(),
    ContactModel.find().lean(),
  ]);

  const {
    warnings,
    validUsers,
    validProducts,
    validCoupons,
    validOrders,
    validReviews,
    validWishlists,
    validContacts,
  } = validateRecords({ users, products, orders, reviews, coupons, wishlists, contacts });

  console.log('Source MongoDB counts:', {
    users: users.length,
    products: products.length,
    orders: orders.length,
    reviews: reviews.length,
    coupons: coupons.length,
    wishlists: wishlists.length,
    contacts: contacts.length,
  });
  console.log('Validated record counts:', {
    users: validUsers.length,
    products: validProducts.length,
    orders: validOrders.length,
    reviews: validReviews.length,
    coupons: validCoupons.length,
    wishlists: validWishlists.length,
    contacts: validContacts.length,
    warnings: warnings.length,
  });

  if (warnings.length > 0) {
    console.warn('Validation warnings:\n - ' + warnings.join('\n - '));
  }

  if (!APPLY) {
    console.log('Dry-run complete. Re-run with --apply to migrate into Firebase.');
    await mongoose.disconnect();
    process.exit(0);
  }

  const admin = require('../functions/node_modules/firebase-admin');
  if (!admin.apps.length) {
    admin.initializeApp();
  }

  const db = admin.firestore();
  const auth = admin.auth();
  const { Timestamp } = admin.firestore;
  const toTs = (dateVal) => (dateVal ? Timestamp.fromDate(new Date(dateVal)) : Timestamp.fromDate(new Date()));

  const [existingUsers, existingProducts, existingCoupons, existingOrders, existingContacts] = await Promise.all([
    fetchExistingIdSet(db.collection('users')),
    fetchExistingIdSet(db.collection('products')),
    fetchExistingIdSet(db.collection('coupons')),
    fetchExistingIdSet(db.collection('orders')),
    fetchExistingIdSet(db.collection('contactMessages')),
  ]);

  const stats = {
    users: { written: 0, skippedExisting: 0 },
    products: { written: 0, skippedExisting: 0 },
    coupons: { written: 0, skippedExisting: 0 },
    orders: { written: 0, skippedExisting: 0, unmappedUser: 0 },
    reviews: { written: 0, skippedExisting: 0, skippedMissingUser: 0 },
    wishlistItems: { written: 0, skippedExisting: 0, skippedMissingUser: 0 },
    contacts: { written: 0, skippedExisting: 0 },
  };

  // 1. Users -> Firebase Auth + users/{uid}
  const mongoUserToUid = new Map();
  const mongoUserMeta = new Map();
  const userWriteOps = [];

  for (const u of validUsers) {
    let fbUser;
    try {
      fbUser = await auth.getUserByEmail(u.email);
    } catch {
      fbUser = await auth.createUser({
        email: u.email,
        displayName: u.name || 'Customer',
        disabled: u.isActive === false,
      });
    }

    const uid = fbUser.uid;
    mongoUserToUid.set(String(u._id), uid);
    mongoUserMeta.set(String(u._id), { uid, name: u.name || 'Customer', email: u.email });

    if (existingUsers.has(uid) && !OVERWRITE) {
      stats.users.skippedExisting += 1;
      continue;
    }

    const role = u.role === 'admin' ? 'admin' : 'customer';
    await auth.setCustomUserClaims(uid, { role, admin: role === 'admin' });

    const addresses = Array.isArray(u.addresses)
      ? u.addresses.map((a) => ({
          id: String(a._id || `addr_${Math.random().toString(36).slice(2, 8)}`),
          label: a.label || 'Home',
          fullName: a.fullName || '',
          phone: a.phone || '',
          line1: a.line1 || '',
          line2: a.line2 || '',
          city: a.city || '',
          state: a.state || '',
          pincode: a.pincode || '',
          country: a.country || 'India',
          isDefault: Boolean(a.isDefault),
        }))
      : [];

    stats.users.written += 1;
    userWriteOps.push((batch) =>
      batch.set(
        db.collection('users').doc(uid),
        {
          name: u.name || 'Customer',
          email: u.email,
          phone: u.phone || '',
          avatar: u.avatar || '',
          role,
          isActive: u.isActive !== false,
          addresses,
          mongoId: String(u._id),
          migratedFrom: 'mongodb',
          createdAt: toTs(u.createdAt),
          updatedAt: toTs(u.updatedAt),
        },
        { merge: OVERWRITE }
      )
    );
  }
  await commitBatch(db, userWriteOps);

  // 2. Products -> products/{mongoId}
  const productWriteOps = [];
  for (const p of validProducts) {
    const id = String(p._id);
    if (existingProducts.has(id) && !OVERWRITE) {
      stats.products.skippedExisting += 1;
      continue;
    }
    stats.products.written += 1;
    productWriteOps.push((batch) =>
      batch.set(
        db.collection('products').doc(id),
        {
          name: p.name,
          slug: p.slug || makeSlug(p.name),
          description: p.description || '',
          shortDescription: p.shortDescription || '',
          brand: p.brand || 'AETHRIX',
          category: p.category,
          subCategory: p.subCategory || '',
          price: Number(p.price || 0),
          ...(p.compareAtPrice ? { compareAtPrice: Number(p.compareAtPrice) } : {}),
          images: Array.isArray(p.images)
            ? p.images.map((img) => ({ url: img.url || '', publicId: img.publicId || '', alt: img.alt || p.name }))
            : [],
          productUrl: p.productUrl || '',
          variants: Array.isArray(p.variants) ? p.variants : [],
          stock: Number(p.stock || 0),
          ...(p.sku ? { sku: p.sku } : {}),
          tags: Array.isArray(p.tags) ? p.tags : [],
          searchTokens: buildSearchTokens(p),
          badge: p.badge || '',
          rating: Number(p.rating || 0),
          numReviews: Number(p.numReviews || 0),
          isFeatured: Boolean(p.isFeatured),
          todaysDeal: Boolean(p.todaysDeal),
          isFlashSale: Boolean(p.isFlashSale),
          ...(p.flashSaleEndsAt ? { flashSaleEndsAt: toTs(p.flashSaleEndsAt) } : {}),
          isActive: p.isActive !== false,
          migratedFrom: 'mongodb',
          createdAt: toTs(p.createdAt),
          updatedAt: toTs(p.updatedAt),
        },
        { merge: OVERWRITE }
      )
    );
  }
  await commitBatch(db, productWriteOps);

  // 3. Coupons -> coupons/{CODE}
  const couponWriteOps = [];
  for (const c of validCoupons) {
    if (existingCoupons.has(c.code) && !OVERWRITE) {
      stats.coupons.skippedExisting += 1;
      continue;
    }
    stats.coupons.written += 1;
    couponWriteOps.push((batch) =>
      batch.set(
        db.collection('coupons').doc(c.code),
        {
          code: c.code,
          type: c.type,
          value: Number(c.value || 0),
          minOrderValue: Number(c.minOrderValue || 0),
          ...(c.maxDiscount ? { maxDiscount: Number(c.maxDiscount) } : {}),
          usageLimit: Number(c.usageLimit || 0),
          usedCount: Number(c.usedCount || 0),
          ...(c.expiresAt ? { expiresAt: toTs(c.expiresAt) } : {}),
          isActive: c.isActive !== false,
          migratedFrom: 'mongodb',
          createdAt: toTs(c.createdAt),
          updatedAt: toTs(c.updatedAt),
        },
        { merge: OVERWRITE }
      )
    );
  }
  await commitBatch(db, couponWriteOps);

  // 4. Orders -> orders/{mongoId}
  const orderWriteOps = [];
  for (const o of validOrders) {
    const id = String(o._id);
    if (existingOrders.has(id) && !OVERWRITE) {
      stats.orders.skippedExisting += 1;
      continue;
    }
    const userMeta = mongoUserMeta.get(String(o.user));
    if (!userMeta) stats.orders.unmappedUser += 1;
    const uid = userMeta?.uid || String(o.user);

    stats.orders.written += 1;
    orderWriteOps.push((batch) =>
      batch.set(
        db.collection('orders').doc(id),
        {
          orderNumber: o.orderNumber,
          userId: uid,
          userName: userMeta?.name || o.shippingAddress?.fullName || 'Customer',
          userEmail: userMeta?.email || '',
          user: {
            _id: uid,
            name: userMeta?.name || o.shippingAddress?.fullName || 'Customer',
            email: userMeta?.email || '',
          },
          items: (o.items || []).map((i) => ({
            productId: String(i.product),
            product: String(i.product),
            name: i.name,
            image: i.image || '',
            price: Number(i.price || 0),
            qty: Number(i.qty || 1),
            ...(i.size ? { size: i.size } : {}),
            ...(i.color ? { color: i.color } : {}),
          })),
          shippingAddress: o.shippingAddress || {},
          paymentMethod: o.paymentMethod || 'cod',
          ...(o.paymentResult ? { paymentResult: o.paymentResult } : {}),
          ...(o.couponCode ? { couponCode: o.couponCode } : {}),
          itemsPrice: Number(o.itemsPrice || 0),
          shippingPrice: Number(o.shippingPrice || 0),
          discountAmount: Number(o.discountAmount || 0),
          taxPrice: Number(o.taxPrice || 0),
          totalPrice: Number(o.totalPrice || 0),
          isPaid: Boolean(o.isPaid),
          paymentStatus: o.paymentStatus || (o.isPaid ? 'paid' : 'pending'),
          ...(o.paidAt ? { paidAt: toTs(o.paidAt) } : {}),
          status: o.status || 'pending',
          trackingNumber: o.trackingNumber || '',
          courier: o.courier || '',
          trackingSteps: o.trackingSteps || [],
          ...(o.deliveredAt ? { deliveredAt: toTs(o.deliveredAt) } : {}),
          migratedFrom: 'mongodb',
          createdAt: toTs(o.createdAt),
          updatedAt: toTs(o.updatedAt),
        },
        { merge: OVERWRITE }
      )
    );
  }
  await commitBatch(db, orderWriteOps);

  // 5. Reviews -> products/{pid}/reviews/{uid}
  const existingReviewPaths = OVERWRITE
    ? new Set()
    : await fetchExistingPathSet(db.collectionGroup('reviews'));
  const reviewWriteOps = [];
  for (const r of validReviews) {
    const pid = String(r.product);
    const uid = mongoUserToUid.get(String(r.user));
    if (!uid) {
      stats.reviews.skippedMissingUser += 1;
      continue;
    }
    const reviewPath = `products/${pid}/reviews/${uid}`;
    if (shouldSkipExistingPath(reviewPath, existingReviewPaths, OVERWRITE)) {
      stats.reviews.skippedExisting += 1;
      continue;
    }
    stats.reviews.written += 1;
    reviewWriteOps.push((batch) =>
      batch.set(
        db.collection('products').doc(pid).collection('reviews').doc(uid),
        {
          productId: pid,
          userId: uid,
          name: r.name || 'Customer',
          rating: Number(r.rating || 5),
          title: r.title || '',
          comment: r.comment || '',
          verifiedPurchase: Boolean(r.verifiedPurchase),
          migratedFrom: 'mongodb',
          createdAt: toTs(r.createdAt),
          updatedAt: toTs(r.updatedAt),
        },
        { merge: OVERWRITE }
      )
    );
  }
  await commitBatch(db, reviewWriteOps);

  // 6. Wishlists (merge Wishlist collection + User.wishlist array) -> users/{uid}/wishlist/{pid}
  const existingWishlistPaths = OVERWRITE
    ? new Set()
    : await fetchExistingPathSet(db.collectionGroup('wishlist'));
  const wishlistOps = [];
  const seenWishlistKeys = new Set();
  for (const w of validWishlists) {
    const uid = mongoUserToUid.get(String(w.user));
    if (!uid) {
      stats.wishlistItems.skippedMissingUser += 1;
      continue;
    }
    for (const item of w.items || []) {
      const pid = String(item.product);
      const dedupeKey = `${uid}:${pid}`;
      if (seenWishlistKeys.has(dedupeKey)) continue;
      seenWishlistKeys.add(dedupeKey);
      const wishPath = `users/${uid}/wishlist/${pid}`;
      if (shouldSkipExistingPath(wishPath, existingWishlistPaths, OVERWRITE)) {
        stats.wishlistItems.skippedExisting += 1;
        continue;
      }
      stats.wishlistItems.written += 1;
      wishlistOps.push((batch) =>
        batch.set(
          db.collection('users').doc(uid).collection('wishlist').doc(pid),
          { productId: pid, addedAt: toTs(item.addedAt) },
          { merge: OVERWRITE }
        )
      );
    }
  }
  for (const u of validUsers) {
    const uid = mongoUserToUid.get(String(u._id));
    if (!uid || !Array.isArray(u.wishlist)) continue;
    for (const prodId of u.wishlist) {
      const pid = String(prodId);
      const dedupeKey = `${uid}:${pid}`;
      if (seenWishlistKeys.has(dedupeKey)) continue;
      seenWishlistKeys.add(dedupeKey);
      const wishPath = `users/${uid}/wishlist/${pid}`;
      if (shouldSkipExistingPath(wishPath, existingWishlistPaths, OVERWRITE)) {
        stats.wishlistItems.skippedExisting += 1;
        continue;
      }
      stats.wishlistItems.written += 1;
      wishlistOps.push((batch) =>
        batch.set(
          db.collection('users').doc(uid).collection('wishlist').doc(pid),
          { productId: pid, addedAt: toTs(u.updatedAt) },
          { merge: OVERWRITE }
        )
      );
    }
  }
  await commitBatch(db, wishlistOps);

  // 7. Contact messages -> contactMessages/{mongoId}
  const contactOps = [];
  for (const m of validContacts) {
    const id = String(m._id);
    if (existingContacts.has(id) && !OVERWRITE) {
      stats.contacts.skippedExisting += 1;
      continue;
    }
    stats.contacts.written += 1;
    contactOps.push((batch) =>
      batch.set(
        db.collection('contactMessages').doc(id),
        {
          name: m.name,
          email: m.email,
          message: m.message,
          migratedFrom: 'mongodb',
          createdAt: toTs(m.createdAt),
        },
        { merge: OVERWRITE }
      )
    );
  }
  await commitBatch(db, contactOps);

  // Post-migration reconciliation
  const [afterUsers, afterProducts, afterCoupons, afterOrders, afterContacts] = await Promise.all([
    fetchExistingIdSet(db.collection('users')),
    fetchExistingIdSet(db.collection('products')),
    fetchExistingIdSet(db.collection('coupons')),
    fetchExistingIdSet(db.collection('orders')),
    fetchExistingIdSet(db.collection('contactMessages')),
  ]);

  console.log('Migration write summary:', stats);
  console.log('Firestore reconciliation totals:', {
    users: afterUsers.size,
    products: afterProducts.size,
    coupons: afterCoupons.size,
    orders: afterOrders.size,
    contactMessages: afterContacts.size,
  });
  console.log('Migration complete. Migrated Auth users can use Forgot Password on first sign-in.');

  await mongoose.disconnect();
  process.exit(0);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}

module.exports = {
  validateRecords,
  shouldSkipExistingPath,
};
