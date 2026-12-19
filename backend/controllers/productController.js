const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const axios = require('axios');
const Product = require('../models/Product');
const cloudinary = require('../config/cloudinary');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ALLOWED_PRODUCT_FIELDS = [
  'name',
  'description',
  'shortDescription',
  'brand',
  'category',
  'subCategory',
  'price',
  'compareAtPrice',
  'costPrice',
  'productUrl',
  'variants',
  'stock',
  'sku',
  'tags',
  'badge',
  'rating',
  'numReviews',
  'isFeatured',
  'todaysDeal',
  'isFlashSale',
  'flashSaleEndsAt',
  'isActive',
  'weight',
  'dimensions',
];

const pickProductPayload = (body) => {
  const payload = {};
  for (const field of ALLOWED_PRODUCT_FIELDS) {
    if (body[field] !== undefined) {
      payload[field] = body[field];
    }
  }
  return payload;
};

const buildProductListQuery = (reqQuery, { includeInactive = false } = {}) => {
  const query = includeInactive ? {} : { isActive: true };
  const rawKeyword = typeof reqQuery.keyword === 'string' && reqQuery.keyword.trim()
    ? reqQuery.keyword.trim()
    : typeof reqQuery.search === 'string' && reqQuery.search.trim()
      ? reqQuery.search.trim()
      : '';

  if (rawKeyword) {
    const regex = new RegExp(escapeRegex(rawKeyword.slice(0, 100)), 'i');
    query.$or = [
      { name: regex },
      { brand: regex },
      { description: regex },
      { tags: regex },
      { category: regex },
      { subCategory: regex },
    ];
  }
  if (reqQuery.category) {
    query.category = reqQuery.category;
  }
  if (reqQuery.subCategory) {
    query.subCategory = reqQuery.subCategory;
  }
  if (reqQuery.minPrice || reqQuery.maxPrice) {
    query.price = {};
    if (reqQuery.minPrice !== undefined && reqQuery.minPrice !== '') {
      const minP = Number(reqQuery.minPrice);
      if (Number.isFinite(minP)) query.price.$gte = minP;
    }
    if (reqQuery.maxPrice !== undefined && reqQuery.maxPrice !== '') {
      const maxP = Number(reqQuery.maxPrice);
      if (Number.isFinite(maxP)) query.price.$lte = maxP;
    }
    if (Object.keys(query.price).length === 0) delete query.price;
  }
  if (reqQuery.badge) {
    query.badge = reqQuery.badge;
  }
  if (reqQuery.minRating) {
    const minR = Number(reqQuery.minRating);
    if (Number.isFinite(minR)) query.rating = { $gte: minR };
  }

  let sort = { createdAt: -1 };
  if (reqQuery.sort === 'price-asc') sort = { price: 1 };
  if (reqQuery.sort === 'price-desc') sort = { price: -1 };
  if (reqQuery.sort === 'rating') sort = { rating: -1 };
  if (reqQuery.sort === 'name') sort = { name: 1 };

  return { query, sort };
};

// @desc    Get all active products (filters, search, sort, pagination)
// @route   GET /api/products
// @access  Public
const getProducts = asyncHandler(async (req, res) => {
  const pageSize = Math.min(100, Math.max(1, Number(req.query.limit) || 12));
  const page = Math.max(1, Number(req.query.page) || 1);
  const { query, sort } = buildProductListQuery(req.query, { includeInactive: false });

  const count = await Product.countDocuments(query);
  const products = await Product.find(query)
    .sort(sort)
    .limit(pageSize)
    .skip(pageSize * (page - 1));

  res.json({
    success: true,
    data: products,
    page,
    pages: Math.ceil(count / pageSize),
    total: count,
  });
});

// @desc    Get all products including inactive (admin)
// @route   GET /api/products/admin
// @access  Private/Admin
const getAdminProducts = asyncHandler(async (req, res) => {
  const pageSize = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const page = Math.max(1, Number(req.query.page) || 1);
  const { query, sort } = buildProductListQuery(req.query, { includeInactive: true });

  const count = await Product.countDocuments(query);
  const products = await Product.find(query)
    .sort(sort)
    .limit(pageSize)
    .skip(pageSize * (page - 1));

  res.json({
    success: true,
    data: products,
    page,
    pages: Math.ceil(count / pageSize),
    total: count,
  });
});

// @desc    Get single product by slug or id
// @route   GET /api/products/:id
// @access  Public
const getProductById = asyncHandler(async (req, res) => {
  const param = req.params.id;
  const conditions = [{ slug: param }];
  if (mongoose.Types.ObjectId.isValid(param)) {
    conditions.unshift({ _id: param });
  }

  const product = await Product.findOne({ $or: conditions });

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  res.json({ success: true, data: product });
});

// @desc    Get featured products
// @route   GET /api/products/featured
// @access  Public
const getFeaturedProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ isFeatured: true, isActive: true }).limit(8);
  res.json({ success: true, data: products });
});

// @desc    Get flash sale products
// @route   GET /api/products/flash-sale
// @access  Public
const getFlashSaleProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({
    isFlashSale: true,
    isActive: true,
    $or: [{ flashSaleEndsAt: { $gt: new Date() } }, { flashSaleEndsAt: { $exists: false } }, { flashSaleEndsAt: null }],
  }).limit(12);

  res.json({
    success: true,
    data: products,
  });
});

// @desc    Get Today's Deals
// @route   GET /api/products/todays-deals
// @access  Public
const getTodaysDeals = asyncHandler(async (req, res) => {
  const products = await Product.find({
    todaysDeal: true,
    isActive: true,
  })
    .limit(8)
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    data: products,
  });
});

// @desc    Search suggestions (instant search)
// @route   GET /api/products/search-suggestions?q=
// @access  Public
const getSearchSuggestions = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  if (q.length < 2) return res.json({ success: true, data: [] });

  const regex = new RegExp(escapeRegex(q), 'i');
  const products = await Product.find({
    isActive: true,
    $or: [{ name: regex }, { tags: regex }, { brand: regex }],
  })
    .select('name slug price images category')
    .limit(8);

  res.json({ success: true, data: products });
});

// @desc    Get related products (same category)
// @route   GET /api/products/:id/related
// @access  Public
const getRelatedProducts = asyncHandler(async (req, res) => {
  const param = req.params.id;
  const product = mongoose.Types.ObjectId.isValid(param)
    ? await Product.findById(param)
    : await Product.findOne({ slug: param });

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  let related = await Product.find({
    category: product.category,
    ...(product.subCategory ? { subCategory: product.subCategory } : {}),
    _id: { $ne: product._id },
    isActive: true,
  }).limit(8);

  if (related.length === 0 && product.subCategory) {
    related = await Product.find({
      category: product.category,
      _id: { $ne: product._id },
      isActive: true,
    }).limit(8);
  }

  res.json({ success: true, data: related });
});

// @desc    Create product
// @route   POST /api/products
// @access  Private/Admin
const createProduct = asyncHandler(async (req, res) => {
  const payload = pickProductPayload(req.body);

  let images = [];
  if (Array.isArray(req.body.images) && req.body.images.length > 0) {
    images = req.body.images;
  } else if (typeof req.body.imageUrl === 'string' && req.body.imageUrl.trim()) {
    images = [{ url: req.body.imageUrl.trim(), alt: payload.name || 'Product' }];
  }

  const product = await Product.create({
    ...payload,
    images,
  });

  res.status(201).json({
    success: true,
    data: product,
  });
});

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private/Admin
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  const payload = pickProductPayload(req.body);
  Object.assign(product, payload);

  if (typeof req.body.imageUrl === 'string' && req.body.imageUrl.trim()) {
    const url = req.body.imageUrl.trim();
    const alreadyPresent = product.images?.some((img) => img.url === url);
    if (!alreadyPresent) {
      product.images = [{ url, alt: product.name }, ...(product.images || [])];
    }
  }

  const updated = await product.save();
  res.json({ success: true, data: updated });
});

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Private/Admin
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  // Clean up Cloudinary images
  for (const img of product.images || []) {
    if (img.publicId) {
      try {
        await cloudinary.uploader.destroy(img.publicId);
      } catch (e) {
        console.error('Cloudinary delete failed:', e.message);
      }
    }
  }

  await product.deleteOne();
  res.json({ success: true, message: 'Product deleted' });
});

// @desc    Upload product images
// @route   POST /api/products/:id/images
// @access  Private/Admin
const uploadProductImages = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (!req.files || req.files.length === 0) {
    return res.status(201).json({
      success: true,
      data: product.images,
    });
  }

  const uploadedImages = [];
  for (const file of req.files) {
    const b64 = Buffer.from(file.buffer).toString('base64');
    const dataUri = `data:${file.mimetype};base64,${b64}`;
    const result = await cloudinary.uploader.upload(dataUri, { folder: 'aethrix/products' });
    uploadedImages.push({ url: result.secure_url, publicId: result.public_id, alt: product.name });
  }

  product.images.push(...uploadedImages);
  await product.save();

  res.status(201).json({ success: true, data: product.images });
});

const detectPlatform = (hostname) => {
  const lower = hostname.toLowerCase();
  if (lower === 'amazon.in' || lower.endsWith('.amazon.in') || lower === 'amazon.com' || lower.endsWith('.amazon.com') || lower.includes('amazon.')) return 'amazon';
  if (lower.includes('flipkart.')) return 'flipkart';
  if (lower.includes('myntra.')) return 'myntra';
  if (lower.includes('ajio.')) return 'ajio';
  if (lower.includes('apple.')) return 'apple';
  if (lower.includes('samsung.')) return 'samsung';
  if (lower.includes('croma.')) return 'croma';
  if (lower.includes('reliancedigital.')) return 'reliance';
  return 'unknown';
};

// @desc    Fetch product metadata from external URL
// @route   POST /api/products/import-product
// @access  Private/Admin
const importProductFromUrl = asyncHandler(async (req, res) => {
  const rawUrl = typeof req.body.url === 'string' ? req.body.url.trim() : '';

  if (!rawUrl) {
    return res.status(400).json({
      success: false,
      message: 'Product URL is required',
    });
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return res.status(400).json({
      success: false,
      message: 'Invalid URL format',
    });
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    return res.status(400).json({
      success: false,
      message: 'Only HTTP/HTTPS URLs are supported',
    });
  }

  const platform = detectPlatform(parsedUrl.hostname);

  if (platform !== 'amazon') {
    return res.status(400).json({
      success: false,
      message: `${platform} import is coming soon.`,
    });
  }

  if (!process.env.RAINFOREST_API_KEY) {
    return res.status(503).json({
      success: false,
      message: 'Product import service is not configured (RAINFOREST_API_KEY missing)',
    });
  }

  try {
    const response = await axios.get('https://api.rainforestapi.com/request', {
      params: {
        api_key: process.env.RAINFOREST_API_KEY,
        type: 'product',
        url: rawUrl,
      },
      timeout: 15000,
    });

    if (!response.data.product) {
      return res.status(404).json({
        success: false,
        message: response.data.message || 'Product not found',
      });
    }

    const product = response.data.product;
    const payload = {
      name: product.title,
      description: product.description || product.title || '',
      price: Number(product.buybox_winner?.price?.value) || 0,
      image: product.main_image?.link || '',
      rating: Number(product.rating) || 0,
      numReviews: Number(product.ratings_total) || 0,
      productUrl: rawUrl,
    };

    res.json({
      success: true,
      data: payload,
      ...payload,
    });
  } catch (error) {
    console.error('RAINFOREST ERROR:', error.response?.data?.message || error.message);

    res.status(500).json({
      success: false,
      message: error.response?.data?.message || error.message || 'Failed to fetch product',
    });
  }
});

module.exports = {
  getProducts,
  getAdminProducts,
  getProductById,
  getFeaturedProducts,
  getFlashSaleProducts,
  getTodaysDeals,
  getSearchSuggestions,
  getRelatedProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImages,
  importProductFromUrl,
};
