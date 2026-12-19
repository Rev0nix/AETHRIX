const axios = require('axios');
const Product = require('../models/Product');

const ALLOWED_AMAZON_HOSTS = /(^|\.)amazon\.(in|com|co\.uk|de|fr|jp|ca|ae)$/i;

const importAmazonProduct = async (req, res) => {
  try {
    const rawUrl = typeof req.body.url === 'string' ? req.body.url.trim() : '';

    if (!rawUrl) {
      return res.status(400).json({
        success: false,
        message: 'Amazon URL is required',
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

    if (!['http:', 'https:'].includes(parsedUrl.protocol) || !ALLOWED_AMAZON_HOSTS.test(parsedUrl.hostname)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid Amazon product URL',
      });
    }

    const asinMatch = rawUrl.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    if (!asinMatch) {
      return res.status(400).json({
        success: false,
        message: 'Could not extract Amazon ASIN from URL',
      });
    }

    if (!process.env.RAINFOREST_API_KEY) {
      return res.status(503).json({
        success: false,
        message: 'Product import service is not configured (RAINFOREST_API_KEY missing)',
      });
    }

    const asin = asinMatch[1].toUpperCase();
    const canonicalUrl = `https://${parsedUrl.hostname}/dp/${asin}`;

    // Check if product already exists by productUrl (or SKU matching ASIN)
    const existing = await Product.findOne({
      $or: [{ productUrl: canonicalUrl }, { productUrl: rawUrl }, { sku: asin }],
    });

    if (existing) {
      return res.json({
        success: true,
        message: 'Product already exists',
        data: existing,
      });
    }

    const amazonDomain = parsedUrl.hostname.replace(/^www\./i, '');

    const response = await axios.get('https://api.rainforestapi.com/request', {
      params: {
        api_key: process.env.RAINFOREST_API_KEY,
        type: 'product',
        amazon_domain: amazonDomain,
        asin,
      },
      timeout: 15000,
    });

    const p = response.data.product || response.data.product_results;
    if (!p) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const parsedPrice = Number(p.buybox_winner?.price?.value) || 0;
    const parsedCompare = Number(p.list_price?.value) || parsedPrice;

    const product = await Product.create({
      name: p.title,
      description: p.description || p.title,
      shortDescription: p.feature_bullets?.join(' ') || p.description || '',
      brand: p.brand || 'AETHRIX',
      category: 'electronics',
      price: parsedPrice,
      compareAtPrice: parsedCompare >= parsedPrice ? parsedCompare : undefined,
      images: p.main_image?.link
        ? [{ url: p.main_image.link, alt: p.title }]
        : [],
      productUrl: canonicalUrl,
      sku: asin,
      stock: 100,
      rating: Number(p.rating) || 0,
      numReviews: Number(p.ratings_total || p.ratings_count) || 0,
      tags: Array.isArray(p.categories) ? p.categories.map((c) => c.name).filter(Boolean) : [],
      badge: 'NEW',
      isFeatured: false,
      isFlashSale: false,
      isActive: true,
    });

    res.status(201).json({
      success: true,
      message: 'Product imported successfully',
      data: product,
    });
  } catch (err) {
    console.error('Amazon import error:', err.response?.data?.message || err.message);

    res.status(500).json({
      success: false,
      message: err.response?.data?.message || err.message || 'Import failed',
    });
  }
};

module.exports = {
  importAmazonProduct,
};
