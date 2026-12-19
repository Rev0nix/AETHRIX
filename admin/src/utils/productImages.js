export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PRODUCT_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PRODUCT_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';

const MIME_ALIASES = {
  'image/jpg': 'image/jpeg',
};

const EXT_TO_MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export function normalizeImageMimeType(mimeType, fileName = '') {
  const raw = String(mimeType || '')
    .trim()
    .toLowerCase()
    .split(';')[0]
    .trim();
  if (raw) {
    return MIME_ALIASES[raw] || raw;
  }
  const extMatch = String(fileName || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return extMatch ? EXT_TO_MIME[extMatch[1]] || '' : '';
}

export function validateProductImageFile(file) {
  if (!file || typeof file !== 'object') {
    throw new Error('Invalid image file selected.');
  }

  const fileName = file.name || 'image';
  const contentType = normalizeImageMimeType(file.type, fileName);

  if (!ALLOWED_PRODUCT_IMAGE_MIME_TYPES.includes(contentType)) {
    throw new Error(`Unsupported format for ${fileName}. Only JPEG, PNG, and WebP images are allowed.`);
  }

  const size = Number(file.size || 0);
  if (!Number.isFinite(size) || size <= 0) {
    throw new Error(`${fileName} is empty.`);
  }

  if (size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error(`${fileName} exceeds the 5 MB image size limit.`);
  }

  return { fileName, contentType, size };
}

export function validateProductImageFiles(files) {
  const list = Array.from(files || []);
  return list.map((file) => ({
    file,
    ...validateProductImageFile(file),
  }));
}

export function arrayBufferToBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function fileToBase64(file) {
  if (typeof file?.arrayBuffer === 'function') {
    const buffer = await file.arrayBuffer();
    return arrayBufferToBase64(buffer);
  }
  throw new Error('Unable to read image file contents in this browser.');
}

export function getProductImageUrl(img) {
  if (typeof img === 'string') return img.trim();
  if (img && typeof img === 'object' && typeof img.url === 'string') {
    return img.url.trim();
  }
  return '';
}

export function getProductImageKey(img, index = 0) {
  if (img && typeof img === 'object' && img.storagePath) {
    return String(img.storagePath);
  }
  const url = getProductImageUrl(img);
  return url || `image-${index}`;
}

export function getProductImageProviderLabel(img) {
  const url = getProductImageUrl(img).toLowerCase();
  if (img && typeof img === 'object') {
    if (img.storageProvider === 'supabase' || url.includes('.supabase.co/storage/v1/object/public/')) {
      return 'Supabase';
    }
    if (img.storageProvider === 'firebase' || img.storagePath || url.includes('firebasestorage.googleapis.com')) {
      return 'Firebase';
    }
    if (img.publicId || url.includes('res.cloudinary.com')) {
      return 'Cloudinary';
    }
  }
  if (url.includes('.supabase.co/storage/v1/object/public/')) return 'Supabase';
  if (url.includes('firebasestorage.googleapis.com')) return 'Firebase';
  if (url.includes('res.cloudinary.com')) return 'Cloudinary';
  if (url.includes('amazon.') || url.includes('media-amazon.com')) return 'Amazon';
  return 'External';
}

export async function uploadProductImagesWithClient({
  productId,
  files,
  alt = 'Product',
  callFn,
  assertAdmin,
  onProgress,
}) {
  if (typeof assertAdmin === 'function') {
    await assertAdmin();
  }

  const cleanProductId = typeof productId === 'string' ? productId.trim() : '';
  if (!cleanProductId) {
    throw new Error('Product ID is required before uploading images.');
  }

  const validated = validateProductImageFiles(files);
  if (validated.length === 0) return [];

  let latestImages = [];
  for (let i = 0; i < validated.length; i += 1) {
    const { file, fileName, contentType } = validated[i];
    onProgress?.({
      stage: 'uploading',
      completed: i,
      total: validated.length,
      fileName,
    });

    const dataBase64 = await fileToBase64(file);
    const res = await callFn('adminUploadProductImage', {
      productId: cleanProductId,
      contentType,
      dataBase64,
      alt: String(alt || fileName || 'Product').trim().slice(0, 200),
    });

    if (Array.isArray(res?.images)) {
      latestImages = res.images;
    } else if (res?.image) {
      latestImages = [...latestImages, res.image];
    }

    onProgress?.({
      stage: 'uploaded',
      completed: i + 1,
      total: validated.length,
      fileName,
    });
  }

  return latestImages;
}

export async function deleteProductImageWithClient({
  productId,
  image,
  callFn,
  assertAdmin,
}) {
  if (typeof assertAdmin === 'function') {
    await assertAdmin();
  }

  const cleanProductId = typeof productId === 'string' ? productId.trim() : '';
  if (!cleanProductId) {
    throw new Error('Product ID is required.');
  }

  const storagePath =
    image && typeof image === 'object' && typeof image.storagePath === 'string'
      ? image.storagePath.trim()
      : '';
  const url = getProductImageUrl(image);

  if (!storagePath && !url) {
    throw new Error('Image identifier is required.');
  }

  const payload = {
    productId: cleanProductId,
    ...(storagePath ? { storagePath } : { url }),
  };

  const res = await callFn('adminDeleteProductImage', payload);
  return Array.isArray(res?.images) ? res.images : [];
}
