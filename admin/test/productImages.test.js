import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PRODUCT_IMAGE_BYTES,
  PRODUCT_IMAGE_ACCEPT,
  validateProductImageFile,
  validateProductImageFiles,
  getProductImageUrl,
  getProductImageKey,
  getProductImageProviderLabel,
  uploadProductImagesWithClient,
  deleteProductImageWithClient,
} from '../src/utils/productImages.js';

function makeTestFile(bytes, name, type) {
  return new File([bytes], name, { type });
}

test('admin productImages: UI validation enforces 5 MB limit and JPEG/PNG/WebP formats', () => {
  assert.equal(PRODUCT_IMAGE_ACCEPT, 'image/jpeg,image/png,image/webp');

  const png = makeTestFile(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'photo.png', 'image/png');
  const jpg = makeTestFile(new Uint8Array([0xff, 0xd8, 0xff]), 'photo.jpg', 'image/jpg');
  const webp = makeTestFile(new Uint8Array([0x52, 0x49, 0x46, 0x46]), 'photo.webp', 'image/webp');

  assert.equal(validateProductImageFile(png).contentType, 'image/png');
  assert.equal(validateProductImageFile(jpg).contentType, 'image/jpeg');
  assert.equal(validateProductImageFile(webp).contentType, 'image/webp');

  const gif = makeTestFile(new Uint8Array([0x47, 0x49, 0x46]), 'anim.gif', 'image/gif');
  assert.throws(() => validateProductImageFile(gif), /Only JPEG, PNG, and WebP/);

  const svg = makeTestFile(new TextEncoder().encode('<svg/>'), 'xss.svg', 'image/svg+xml');
  assert.throws(() => validateProductImageFile(svg), /Only JPEG, PNG, and WebP/);

  const empty = makeTestFile(new Uint8Array(0), 'empty.png', 'image/png');
  assert.throws(() => validateProductImageFile(empty), /empty/);

  const oversized = makeTestFile(new Uint8Array(MAX_PRODUCT_IMAGE_BYTES + 1), 'huge.jpg', 'image/jpeg');
  assert.throws(() => validateProductImageFile(oversized), /5 MB image size limit/);

  // Batch validation rejects if any file in the selection is invalid
  assert.throws(() => validateProductImageFiles([png, gif]), /Only JPEG, PNG, and WebP/);
});

test('admin productImages: uploadProductImagesWithClient requires admin access and calls adminUploadProductImage', async () => {
  let called = false;
  await assert.rejects(
    () =>
      uploadProductImagesWithClient({
        productId: 'prod-1',
        files: [makeTestFile(new Uint8Array([1, 2, 3]), 'a.png', 'image/png')],
        assertAdmin: async () => {
          throw new Error('Admin privileges required.');
        },
        callFn: async () => {
          called = true;
          return {};
        },
      }),
    /Admin privileges required/
  );
  assert.equal(called, false);

  const calls = [];
  const progressEvents = [];
  const files = [
    makeTestFile(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'front.png', 'image/png'),
    makeTestFile(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'side.jpg', 'image/jpeg'),
  ];

  const finalImages = await uploadProductImagesWithClient({
    productId: 'prod-1',
    files,
    alt: 'Aero Sneakers',
    assertAdmin: async () => true,
    onProgress: (ev) => progressEvents.push(ev),
    callFn: async (fnName, payload) => {
      calls.push({ fnName, payload });
      const idx = calls.length;
      return {
        image: {
          url: `https://vltmyhcqiklzhhdtseei.supabase.co/storage/v1/object/public/product-images/products/prod-1/${idx}.png`,
          storagePath: `products/prod-1/${idx}.png`,
          storageProvider: 'supabase',
          bucket: 'product-images',
          alt: payload.alt,
        },
        images: calls.map((_, i) => ({
          url: `https://vltmyhcqiklzhhdtseei.supabase.co/storage/v1/object/public/product-images/products/prod-1/${i + 1}.png`,
          storagePath: `products/prod-1/${i + 1}.png`,
          storageProvider: 'supabase',
          bucket: 'product-images',
          alt: payload.alt,
        })),
      };
    },
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].fnName, 'adminUploadProductImage');
  assert.equal(calls[0].payload.productId, 'prod-1');
  assert.equal(calls[0].payload.contentType, 'image/png');
  assert.equal(calls[0].payload.alt, 'Aero Sneakers');
  assert.equal(Buffer.from(calls[0].payload.dataBase64, 'base64').length, 4);
  assert.equal(calls[1].payload.contentType, 'image/jpeg');
  assert.equal(finalImages.length, 2);
  assert.equal(progressEvents.length, 4);
  assert.deepEqual(progressEvents[0], { stage: 'uploading', completed: 0, total: 2, fileName: 'front.png' });
  assert.deepEqual(progressEvents[3], { stage: 'uploaded', completed: 2, total: 2, fileName: 'side.jpg' });
});

test('admin productImages: failed upload surfaces error cleanly', async () => {
  const file = makeTestFile(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'bad.png', 'image/png');
  await assert.rejects(
    () =>
      uploadProductImagesWithClient({
        productId: 'prod-1',
        files: [file],
        assertAdmin: async () => true,
        callFn: async () => {
          throw new Error('Failed to upload image: bucket unavailable');
        },
      }),
    /bucket unavailable/
  );
});

test('admin productImages: deleteProductImageWithClient deletes safely and preserves external/legacy image compatibility', async () => {
  const amazonImg = { url: 'https://m.media-amazon.com/images/I/watch.jpg', alt: 'Amazon' };
  const cloudinaryImg = { url: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg', publicId: 'sample', alt: 'Cloudinary' };
  const firebaseImg = {
    url: 'https://firebasestorage.googleapis.com/v0/b/demo/o/products%2Fp1%2Fold.png',
    storagePath: 'products/p1/old.png',
    alt: 'Legacy Firebase',
  };
  const supabaseImg = {
    url: 'https://vltmyhcqiklzhhdtseei.supabase.co/storage/v1/object/public/product-images/products/p1/supa.webp',
    storagePath: 'products/p1/supa.webp',
    storageProvider: 'supabase',
    bucket: 'product-images',
    alt: 'Supabase',
  };
  const plainStringImg = 'https://cdn.example.com/item.jpg';

  assert.equal(getProductImageUrl(plainStringImg), plainStringImg);
  assert.equal(getProductImageUrl(supabaseImg), supabaseImg.url);
  assert.equal(getProductImageKey(supabaseImg), 'products/p1/supa.webp');
  assert.equal(getProductImageProviderLabel(supabaseImg), 'Supabase');
  assert.equal(getProductImageProviderLabel(firebaseImg), 'Firebase');
  assert.equal(getProductImageProviderLabel(amazonImg), 'Amazon');
  assert.equal(getProductImageProviderLabel(cloudinaryImg), 'Cloudinary');
  assert.equal(getProductImageProviderLabel(plainStringImg), 'External');

  // Unauthorized delete blocked before calling backend
  let invoked = false;
  await assert.rejects(
    () =>
      deleteProductImageWithClient({
        productId: 'p1',
        image: supabaseImg,
        assertAdmin: async () => {
          throw new Error('Admin authentication required.');
        },
        callFn: async () => {
          invoked = true;
          return {};
        },
      }),
    /Admin authentication required/
  );
  assert.equal(invoked, false);

  // Successful Supabase image deletion preserves Amazon, Cloudinary, and legacy Firebase entries
  const deleteCalls = [];
  const remainingAfterDelete = await deleteProductImageWithClient({
    productId: 'p1',
    image: supabaseImg,
    assertAdmin: async () => true,
    callFn: async (fnName, payload) => {
      deleteCalls.push({ fnName, payload });
      return {
        success: true,
        images: [amazonImg, cloudinaryImg, firebaseImg],
      };
    },
  });

  assert.equal(deleteCalls.length, 1);
  assert.equal(deleteCalls[0].fnName, 'adminDeleteProductImage');
  assert.deepEqual(deleteCalls[0].payload, {
    productId: 'p1',
    storagePath: 'products/p1/supa.webp',
  });
  assert.equal(remainingAfterDelete.length, 3);
  assert.deepEqual(remainingAfterDelete, [amazonImg, cloudinaryImg, firebaseImg]);

  // Deleting an external image without storagePath targets only that image's URL
  const externalCalls = [];
  await deleteProductImageWithClient({
    productId: 'p1',
    image: amazonImg,
    assertAdmin: async () => true,
    callFn: async (fnName, payload) => {
      externalCalls.push({ fnName, payload });
      return { success: true, images: [cloudinaryImg, firebaseImg] };
    },
  });
  assert.deepEqual(externalCalls[0].payload, {
    productId: 'p1',
    url: amazonImg.url,
  });

  // Failed delete propagates error without silently succeeding
  await assert.rejects(
    () =>
      deleteProductImageWithClient({
        productId: 'p1',
        image: firebaseImg,
        assertAdmin: async () => true,
        callFn: async () => {
          throw new Error('Product image not found.');
        },
      }),
    /Product image not found/
  );
});
