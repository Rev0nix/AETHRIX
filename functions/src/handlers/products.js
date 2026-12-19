const { HttpsError } = require('firebase-functions/v2/https');
const axios = require('axios');
const { db, storage, FieldValue } = require('../firebase');
const { requireAdmin } = require('../utils/auth');
const {
  ALLOWED_CATEGORIES,
  ALLOWED_BADGES,
  makeSlug,
  buildSearchTokens,
  pickProductFields,
} = require('../utils/productHelpers');
const {
  parseValidatedImagePayload,
  extractSupabaseDeleteTarget,
  uploadProductImageObject,
  deleteSupabaseObjects,
} = require('../utils/supabaseStorage');

const ALLOWED_AMAZON_HOSTS = /(^|\.)amazon\.(in|com|co\.uk|de|fr|jp|ca|ae)$/i;

function validateProductPayload(payload, { isCreate = false } = {}) {
  if (isCreate && (!payload.name || typeof payload.name !== 'string' || !payload.name.trim())) {
    throw new HttpsError('invalid-argument', 'Product name is required.');
  }
  if (payload.name !== undefined) {
    payload.name = String(payload.name).trim();
    if (!payload.name) throw new HttpsError('invalid-argument', 'Product name cannot be empty.');
  }
  if (isCreate && (!payload.description || typeof payload.description !== 'string' || !payload.description.trim())) {
    throw new HttpsError('invalid-argument', 'Product description is required.');
  }
  if (payload.category !== undefined && !ALLOWED_CATEGORIES.includes(payload.category)) {
    throw new HttpsError('invalid-argument', `Invalid category: ${payload.category}`);
  }
  if (isCreate && !payload.category) {
    throw new HttpsError('invalid-argument', 'Product category is required.');
  }
  if (payload.badge !== undefined && !ALLOWED_BADGES.includes(payload.badge)) {
    throw new HttpsError('invalid-argument', `Invalid badge: ${payload.badge}`);
  }
  if (payload.price !== undefined) {
    payload.price = Number(payload.price);
    if (!Number.isFinite(payload.price) || payload.price < 0) {
      throw new HttpsError('invalid-argument', 'Price must be a non-negative number.');
    }
  } else if (isCreate) {
    throw new HttpsError('invalid-argument', 'Product price is required.');
  }
  if (payload.compareAtPrice !== undefined && payload.compareAtPrice !== null && payload.compareAtPrice !== '') {
    payload.compareAtPrice = Number(payload.compareAtPrice);
    if (!Number.isFinite(payload.compareAtPrice) || payload.compareAtPrice < 0) {
      throw new HttpsError('invalid-argument', 'Compare-at price must be a non-negative number.');
    }
  } else if (payload.compareAtPrice === '' || payload.compareAtPrice === null) {
    delete payload.compareAtPrice;
  }
  if (payload.stock !== undefined) {
    payload.stock = Math.max(0, Math.floor(Number(payload.stock)));
    if (!Number.isFinite(payload.stock)) {
      throw new HttpsError('invalid-argument', 'Stock must be a valid integer.');
    }
  } else if (isCreate) {
    payload.stock = 0;
  }
}

async function adminCreateProductHandler(request) {
  await requireAdmin(request);
  const raw = request.data || {};
  const payload = pickProductFields(raw);
  validateProductPayload(payload, { isCreate: true });

  let images = [];
  if (Array.isArray(raw.images) && raw.images.length > 0) {
    images = raw.images;
  } else if (typeof raw.imageUrl === 'string' && raw.imageUrl.trim()) {
    images = [{ url: raw.imageUrl.trim(), alt: payload.name }];
  }

  const docData = {
    brand: 'AETHRIX',
    subCategory: '',
    productUrl: '',
    variants: [],
    tags: [],
    badge: '',
    rating: 0,
    numReviews: 0,
    isFeatured: false,
    todaysDeal: false,
    isFlashSale: false,
    isActive: true,
    ...payload,
    images,
    slug: makeSlug(payload.name),
    searchTokens: buildSearchTokens(payload),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  const ref = await db.collection('products').add(docData);
  const created = await ref.get();
  return { _id: ref.id, id: ref.id, ...created.data() };
}

async function adminUpdateProductHandler(request) {
  await requireAdmin(request);
  const raw = request.data || {};
  const productId = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!productId) {
    throw new HttpsError('invalid-argument', 'Product ID is required.');
  }

  const ref = db.collection('products').doc(productId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Product not found.');
  }

  const existing = snap.data();
  const payload = pickProductFields(raw);
  validateProductPayload(payload, { isCreate: false });

  const merged = { ...existing, ...payload };

  let nextImages = Array.isArray(raw.images) ? raw.images : existing.images || [];
  if (typeof raw.imageUrl === 'string' && raw.imageUrl.trim()) {
    const url = raw.imageUrl.trim();
    if (!nextImages.some((img) => img.url === url)) {
      nextImages = [{ url, alt: merged.name }, ...nextImages];
    }
  }

  const updates = {
    ...payload,
    images: nextImages,
    slug: existing.slug || makeSlug(merged.name),
    searchTokens: buildSearchTokens(merged),
    updatedAt: FieldValue.serverTimestamp(),
  };

  await ref.update(updates);
  const updatedSnap = await ref.get();
  return { _id: productId, id: productId, ...updatedSnap.data() };
}

async function adminUploadProductImageHandler(request) {
  await requireAdmin(request);
  const raw = request.data || {};
  const { productId, mimeType, buffer, storagePath } = parseValidatedImagePayload(raw);

  const productRef = db.collection('products').doc(productId);
  const preSnap = await productRef.get();
  if (!preSnap.exists) {
    throw new HttpsError('not-found', 'Product not found.');
  }

  const rawAlt = typeof raw.alt === 'string' ? raw.alt.trim() : '';
  const alt = (rawAlt || preSnap.data()?.name || 'Product').slice(0, 200);

  const uploaded = await uploadProductImageObject({
    storagePath,
    buffer,
    contentType: mimeType,
  });
  const imageRecord = { ...uploaded, alt };

  let nextImages;
  try {
    nextImages = await db.runTransaction(async (tx) => {
      const txSnap = await tx.get(productRef);
      if (!txSnap.exists) {
        throw new HttpsError('not-found', 'Product not found.');
      }
      const existingImages = Array.isArray(txSnap.data().images) ? txSnap.data().images : [];
      const combined = [...existingImages, imageRecord];
      tx.update(productRef, {
        images: combined,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return combined;
    });
  } catch (err) {
    try {
      await deleteSupabaseObjects([{ bucket: uploaded.bucket, storagePath: uploaded.storagePath }]);
    } catch (cleanupErr) {
      console.error('Supabase compensation cleanup warning:', cleanupErr.message);
    }
    throw err;
  }

  return { image: imageRecord, images: nextImages };
}

async function cleanupProductStorageImages(images = [], productId = '') {
  const supabaseTargets = [];
  const legacyFirebasePaths = [];

  for (const img of images || []) {
    const supabaseTarget = extractSupabaseDeleteTarget(img, productId);
    if (supabaseTarget) {
      supabaseTargets.push(supabaseTarget);
    } else if (
      img &&
      typeof img === 'object' &&
      typeof img.storagePath === 'string' &&
      img.storagePath.trim() &&
      (!img.storageProvider || img.storageProvider === 'firebase')
    ) {
      legacyFirebasePaths.push(img.storagePath.trim());
    }
  }

  if (supabaseTargets.length > 0) {
    try {
      await deleteSupabaseObjects(supabaseTargets);
    } catch (err) {
      console.error('Supabase delete warning:', err.message);
    }
  }

  for (const legacyPath of legacyFirebasePaths) {
    try {
      await storage.bucket().file(legacyPath).delete({ ignoreNotFound: true });
    } catch (err) {
      console.error('Storage delete warning:', err.message);
    }
  }
}

async function adminDeleteProductImageHandler(request) {
  await requireAdmin(request);
  const raw = request.data || {};
  const productId = typeof raw.productId === 'string' ? raw.productId.trim() : '';
  const targetStoragePath = typeof raw.storagePath === 'string' ? raw.storagePath.trim() : '';
  const targetUrl = typeof raw.url === 'string' ? raw.url.trim() : '';

  if (!productId) {
    throw new HttpsError('invalid-argument', 'Product ID is required.');
  }
  if (!targetStoragePath && !targetUrl) {
    throw new HttpsError('invalid-argument', 'Image storagePath or url is required.');
  }

  const productRef = db.collection('products').doc(productId);
  const removed = [];
  const remaining = await db.runTransaction(async (tx) => {
    const snap = await tx.get(productRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Product not found.');
    }
    const existingImages = Array.isArray(snap.data().images) ? snap.data().images : [];
    const nextImages = [];

    for (const img of existingImages) {
      const matchesPath = Boolean(targetStoragePath && img && typeof img === 'object' && img.storagePath === targetStoragePath);
      const matchesUrl = Boolean(targetUrl && ((img && typeof img === 'object' && img.url === targetUrl) || img === targetUrl));
      if (matchesPath || matchesUrl) {
        removed.push(img);
      } else {
        nextImages.push(img);
      }
    }

    if (removed.length === 0) {
      throw new HttpsError('not-found', 'Product image not found.');
    }

    tx.update(productRef, {
      images: nextImages,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return nextImages;
  });

  await cleanupProductStorageImages(removed, productId);

  return { success: true, images: remaining };
}

async function adminDeleteProductHandler(request) {
  await requireAdmin(request);
  const productId = typeof request.data?.id === 'string' ? request.data.id.trim() : '';
  if (!productId) {
    throw new HttpsError('invalid-argument', 'Product ID is required.');
  }

  const ref = db.collection('products').doc(productId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Product not found.');
  }

  const product = snap.data();
  await cleanupProductStorageImages(product.images || [], productId);

  if (typeof db.recursiveDelete === 'function') {
    await db.recursiveDelete(ref);
  } else {
    const revSnap = typeof ref.collection === 'function' ? await ref.collection('reviews').get() : { docs: [] };
    for (const rDoc of revSnap.docs) {
      await rDoc.ref.delete();
    }
    await ref.delete();
  }
  return { success: true, message: 'Product deleted' };
}

async function adminBulkUpdateProductsHandler(request) {
  await requireAdmin(request);
  const ids = Array.isArray(request.data?.ids) ? request.data.ids.filter((x) => typeof x === 'string' && x.trim()) : [];
  const updatesRaw = pickProductFields(request.data?.updates || {});

  if (ids.length === 0 || ids.length > 200) {
    throw new HttpsError('invalid-argument', 'Provide between 1 and 200 product IDs.');
  }
  validateProductPayload(updatesRaw, { isCreate: false });

  const batch = db.batch();
  for (const id of ids) {
    const ref = db.collection('products').doc(id);
    batch.update(ref, {
      ...updatesRaw,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();

  return { success: true, updatedCount: ids.length };
}

function validateAmazonUrl(rawUrl) {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!url) {
    throw new HttpsError('invalid-argument', 'Product URL is required.');
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new HttpsError('invalid-argument', 'Invalid URL format.');
  }

  if (!['http:', 'https:'].includes(parsed.protocol) || !ALLOWED_AMAZON_HOSTS.test(parsed.hostname)) {
    throw new HttpsError('invalid-argument', 'Currently only Amazon URLs are supported.');
  }

  return { url, parsed };
}

async function adminFetchProductFromUrlHandler(request) {
  await requireAdmin(request);
  const { url } = validateAmazonUrl(request.data?.url);

  if (!process.env.RAINFOREST_API_KEY) {
    throw new HttpsError('failed-precondition', 'RAINFOREST_API_KEY is not configured.');
  }

  const response = await axios.get('https://api.rainforestapi.com/request', {
    params: {
      api_key: process.env.RAINFOREST_API_KEY,
      type: 'product',
      url,
    },
    timeout: 15000,
  });

  const p = response.data?.product;
  if (!p) {
    throw new HttpsError('not-found', response.data?.message || 'Product not found.');
  }

  return {
    name: p.title,
    description: p.description || p.title || '',
    price: Number(p.buybox_winner?.price?.value) || 0,
    image: p.main_image?.link || '',
    rating: Number(p.rating) || 0,
    numReviews: Number(p.ratings_total) || 0,
    productUrl: url,
  };
}

async function adminImportAmazonProductHandler(request) {
  await requireAdmin(request);
  const { url, parsed } = validateAmazonUrl(request.data?.url);

  const asinMatch = url.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
  if (!asinMatch) {
    throw new HttpsError('invalid-argument', 'Could not extract Amazon ASIN from URL.');
  }

  if (!process.env.RAINFOREST_API_KEY) {
    throw new HttpsError('failed-precondition', 'RAINFOREST_API_KEY is not configured.');
  }

  const asin = asinMatch[1].toUpperCase();
  const canonicalUrl = `https://${parsed.hostname}/dp/${asin}`;

  const existingBySku = await db.collection('products').where('sku', '==', asin).limit(1).get();
  if (!existingBySku.empty) {
    const doc = existingBySku.docs[0];
    return { message: 'Product already exists', data: { _id: doc.id, id: doc.id, ...doc.data() } };
  }

  const existingByUrl = await db.collection('products').where('productUrl', '==', canonicalUrl).limit(1).get();
  if (!existingByUrl.empty) {
    const doc = existingByUrl.docs[0];
    return { message: 'Product already exists', data: { _id: doc.id, id: doc.id, ...doc.data() } };
  }

  const amazonDomain = parsed.hostname.replace(/^www\./i, '');
  const response = await axios.get('https://api.rainforestapi.com/request', {
    params: {
      api_key: process.env.RAINFOREST_API_KEY,
      type: 'product',
      amazon_domain: amazonDomain,
      asin,
    },
    timeout: 15000,
  });

  const p = response.data?.product || response.data?.product_results;
  if (!p) {
    throw new HttpsError('not-found', 'Product not found on Amazon.');
  }

  const price = Number(p.buybox_winner?.price?.value) || 0;
  const listPrice = Number(p.list_price?.value) || price;
  const tags = Array.isArray(p.categories) ? p.categories.map((c) => c.name).filter(Boolean) : [];

  const docData = {
    name: p.title,
    slug: makeSlug(p.title),
    description: p.description || p.title,
    shortDescription: p.feature_bullets?.join(' ') || p.description || '',
    brand: p.brand || 'AETHRIX',
    category: 'electronics',
    subCategory: '',
    price,
    ...(listPrice > price ? { compareAtPrice: listPrice } : {}),
    images: p.main_image?.link ? [{ url: p.main_image.link, alt: p.title }] : [],
    productUrl: canonicalUrl,
    sku: asin,
    stock: 100,
    rating: Number(p.rating) || 0,
    numReviews: Number(p.ratings_total || p.ratings_count) || 0,
    tags,
    searchTokens: buildSearchTokens({ name: p.title, brand: p.brand || 'AETHRIX', category: 'electronics', tags }),
    badge: 'NEW',
    isFeatured: false,
    todaysDeal: false,
    isFlashSale: false,
    isActive: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  const ref = await db.collection('products').add(docData);
  const created = await ref.get();
  return {
    message: 'Product imported successfully',
    data: { _id: ref.id, id: ref.id, ...created.data() },
  };
}

async function adminSearchAmazonProductsHandler(request) {
  await requireAdmin(request);
  const q = typeof request.data?.query === 'string' ? request.data.query.trim() : '';
  if (q.length < 2) {
    throw new HttpsError('invalid-argument', 'Search query must be at least 2 characters.');
  }
  if (!process.env.RAINFOREST_API_KEY) {
    throw new HttpsError('failed-precondition', 'RAINFOREST_API_KEY is not configured.');
  }

  const response = await axios.get('https://api.rainforestapi.com/request', {
    params: {
      api_key: process.env.RAINFOREST_API_KEY,
      type: 'search',
      amazon_domain: 'amazon.in',
      search_term: q.slice(0, 120),
    },
    timeout: 15000,
  });

  return { data: response.data?.search_results || [] };
}

module.exports = {
  adminCreateProductHandler,
  adminUpdateProductHandler,
  adminUploadProductImageHandler,
  adminDeleteProductImageHandler,
  adminDeleteProductHandler,
  adminBulkUpdateProductsHandler,
  adminFetchProductFromUrlHandler,
  adminImportAmazonProductHandler,
  adminSearchAmazonProductsHandler,
};
