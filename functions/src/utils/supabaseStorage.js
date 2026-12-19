const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { HttpsError } = require('firebase-functions/v2/https');

const DEFAULT_SUPABASE_URL = 'https://vltmyhcqiklzhhdtseei.supabase.co';
const DEFAULT_SUPABASE_BUCKET = 'product-images';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MIME_ALIASES = {
  'image/jpg': 'image/jpeg',
};
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

function getSupabaseConfig() {
  const url = String(process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL)
    .trim()
    .replace(/\/+$/, '');
  const bucket = String(process.env.SUPABASE_STORAGE_BUCKET || DEFAULT_SUPABASE_BUCKET).trim();
  const serviceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url || !/^https:\/\/[a-z0-9.-]+/i.test(url)) {
    throw new HttpsError('failed-precondition', 'SUPABASE_URL is not validly configured.');
  }
  if (!bucket || !/^[a-z0-9._-]{1,100}$/i.test(bucket)) {
    throw new HttpsError('failed-precondition', 'SUPABASE_STORAGE_BUCKET is not validly configured.');
  }
  if (!serviceRoleKey) {
    throw new HttpsError('failed-precondition', 'Supabase storage service credentials are not configured.');
  }

  return { url, bucket, serviceRoleKey };
}

function getSupabaseClient() {
  const { url, bucket, serviceRoleKey } = getSupabaseConfig();
  const client = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return { client, url, bucket };
}

function normalizeMimeType(mimeType) {
  const normalized = String(mimeType || '')
    .trim()
    .toLowerCase()
    .split(';')[0]
    .trim();
  return MIME_ALIASES[normalized] || normalized;
}

function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 3) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }

  return null;
}

function parseValidatedImagePayload({ productId, contentType, dataBase64 }) {
  const cleanProductId = typeof productId === 'string' ? productId.trim() : '';
  if (!SAFE_ID_RE.test(cleanProductId)) {
    throw new HttpsError('invalid-argument', 'Valid product ID is required.');
  }

  const normalizedMime = normalizeMimeType(contentType);
  if (!ALLOWED_MIME_TYPES.includes(normalizedMime)) {
    throw new HttpsError(
      'invalid-argument',
      'Unsupported image type. Only JPEG, PNG, and WebP images are allowed.'
    );
  }

  if (typeof dataBase64 !== 'string' || !dataBase64.trim()) {
    throw new HttpsError('invalid-argument', 'Image data is required.');
  }

  let rawBase64 = dataBase64.trim();
  if (rawBase64.startsWith('data:')) {
    const dataUrlMatch = rawBase64.match(/^data:([^;,]+);base64,(.+)$/s);
    if (!dataUrlMatch) {
      throw new HttpsError('invalid-argument', 'Invalid base64 image payload.');
    }
    const embeddedMime = normalizeMimeType(dataUrlMatch[1]);
    if (embeddedMime !== normalizedMime) {
      throw new HttpsError('invalid-argument', 'Image MIME type does not match data payload header.');
    }
    rawBase64 = dataUrlMatch[2];
  }

  const cleanedBase64 = rawBase64.replace(/[\r\n\s]+/g, '');
  if (
    !cleanedBase64 ||
    cleanedBase64.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanedBase64)
  ) {
    throw new HttpsError('invalid-argument', 'Invalid base64 image encoding.');
  }

  const maxBase64Length = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
  if (cleanedBase64.length > maxBase64Length) {
    throw new HttpsError('invalid-argument', 'Image exceeds the 5 MB maximum size limit.');
  }

  const buffer = Buffer.from(cleanedBase64, 'base64');
  if (!buffer.length) {
    throw new HttpsError('invalid-argument', 'Image payload is empty.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new HttpsError('invalid-argument', 'Image exceeds the 5 MB maximum size limit.');
  }

  const signature = detectImageSignature(buffer);
  if (!signature) {
    throw new HttpsError(
      'invalid-argument',
      'Invalid or spoofed image file signature. Only genuine JPEG, PNG, and WebP files are accepted.'
    );
  }
  if (signature.mime !== normalizedMime) {
    throw new HttpsError(
      'invalid-argument',
      'Image file signature does not match declared MIME type.'
    );
  }

  const storagePath = `products/${cleanProductId}/${Date.now()}-${crypto.randomUUID()}.${signature.ext}`;

  return {
    productId: cleanProductId,
    mimeType: signature.mime,
    ext: signature.ext,
    buffer,
    storagePath,
  };
}

function isSafeProductObjectPath(storagePath, expectedProductId = '') {
  if (typeof storagePath !== 'string') return false;
  const trimmed = storagePath.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\\') || trimmed.startsWith('/')) {
    return false;
  }
  const prefix = expectedProductId ? `products/${expectedProductId}/` : 'products/';
  if (!trimmed.startsWith(prefix)) {
    return false;
  }
  return /^products\/[A-Za-z0-9_-]{1,128}\/[A-Za-z0-9._-]+$/.test(trimmed);
}

function extractSupabaseDeleteTarget(img, expectedProductId = '') {
  if (!img || typeof img !== 'object') {
    return null;
  }

  const defaultUrl = String(process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL)
    .trim()
    .replace(/\/+$/, '');
  const defaultBucket = String(process.env.SUPABASE_STORAGE_BUCKET || DEFAULT_SUPABASE_BUCKET).trim();

  if (img.storageProvider === 'supabase') {
    const bucket = typeof img.bucket === 'string' && img.bucket.trim() ? img.bucket.trim() : defaultBucket;
    if (isSafeProductObjectPath(img.storagePath, expectedProductId)) {
      return { bucket, storagePath: img.storagePath.trim() };
    }
    return null;
  }

  if (img.storageProvider && img.storageProvider !== 'supabase') {
    return null;
  }

  if (typeof img.url === 'string' && defaultUrl && defaultBucket) {
    const publicPrefix = `${defaultUrl}/storage/v1/object/public/${defaultBucket}/`;
    if (img.url.startsWith(publicPrefix)) {
      const candidatePath = img.url.slice(publicPrefix.length).split('?')[0];
      if (isSafeProductObjectPath(candidatePath, expectedProductId)) {
        return { bucket: defaultBucket, storagePath: candidatePath };
      }
    }
  }

  return null;
}

async function uploadProductImageObject({ storagePath, buffer, contentType }) {
  const { client, url, bucket } = getSupabaseClient();
  const { error } = await client.storage.from(bucket).upload(storagePath, buffer, {
    contentType,
    upsert: false,
  });

  if (error) {
    throw new HttpsError('internal', `Failed to upload image: ${error.message || 'Storage error'}`);
  }

  const { data } = client.storage.from(bucket).getPublicUrl(storagePath);
  const publicUrl = data?.publicUrl || `${url}/storage/v1/object/public/${bucket}/${storagePath}`;

  return {
    url: publicUrl,
    storagePath,
    storageProvider: 'supabase',
    bucket,
  };
}

async function deleteSupabaseObjects(targets = []) {
  if (!Array.isArray(targets) || targets.length === 0) {
    return { deletedCount: 0 };
  }

  const grouped = new Map();
  for (const target of targets) {
    if (!target || !target.bucket || !target.storagePath) continue;
    if (!grouped.has(target.bucket)) {
      grouped.set(target.bucket, new Set());
    }
    grouped.get(target.bucket).add(target.storagePath);
  }

  if (grouped.size === 0) {
    return { deletedCount: 0 };
  }

  const { client } = getSupabaseClient();
  let deletedCount = 0;
  for (const [bucket, pathSet] of grouped.entries()) {
    const paths = Array.from(pathSet);
    const { error } = await client.storage.from(bucket).remove(paths);
    if (error) {
      throw new Error(error.message || 'Supabase Storage delete failed');
    }
    deletedCount += paths.length;
  }

  return { deletedCount };
}

module.exports = {
  MAX_IMAGE_BYTES,
  ALLOWED_MIME_TYPES,
  getSupabaseConfig,
  getSupabaseClient,
  normalizeMimeType,
  detectImageSignature,
  parseValidatedImagePayload,
  isSafeProductObjectPath,
  extractSupabaseDeleteTarget,
  uploadProductImageObject,
  deleteSupabaseObjects,
};
