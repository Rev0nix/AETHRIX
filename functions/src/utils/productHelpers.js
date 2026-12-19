const slugify = require('slugify');

const ALLOWED_CATEGORIES = [
  'electronics',
  'fashion',
  'home-kitchen',
  'beauty',
  'sports-fitness',
  'gaming',
  'books',
  'automotive',
  'baby-toys',
  'groceries',
  'pet-supplies',
  'office',
  'health',
  'jewellery',
];

const ALLOWED_BADGES = ['NEW', 'SALE', 'BESTSELLER', 'LIMITED', 'TRENDING', ''];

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

function makeSlug(name) {
  const base = slugify(String(name || 'product'), { lower: true, strict: true }) || 'product';
  return `${base}-${Math.random().toString(36).substring(2, 7)}`;
}

function buildSearchTokens({ name = '', brand = '', category = '', subCategory = '', tags = [] }) {
  const tokens = new Set();
  const rawParts = [name, brand, category, subCategory, ...(Array.isArray(tags) ? tags : [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);

  for (const word of rawParts) {
    tokens.add(word);
    // Add prefixes (len >= 2 up to 10) for instant search suggestions
    const maxLen = Math.min(word.length, 10);
    for (let i = 2; i <= maxLen; i += 1) {
      tokens.add(word.slice(0, i));
    }
  }

  return Array.from(tokens).slice(0, 80);
}

function pickProductFields(body = {}) {
  const payload = {};
  for (const field of ALLOWED_PRODUCT_FIELDS) {
    if (body[field] !== undefined) {
      payload[field] = body[field];
    }
  }
  return payload;
}

module.exports = {
  ALLOWED_CATEGORIES,
  ALLOWED_BADGES,
  makeSlug,
  buildSearchTokens,
  pickProductFields,
};
