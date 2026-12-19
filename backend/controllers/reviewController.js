const asyncHandler = require('express-async-handler');
const Review = require('../models/Review');
const Product = require('../models/Product');
const Order = require('../models/Order');

// @desc    Get reviews for a product
// @route   GET /api/products/:productId/reviews
// @access  Public
const getProductReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ product: req.params.productId }).sort({ createdAt: -1 });
  res.json({ success: true, data: reviews });
});

// @desc    Create a review
// @route   POST /api/products/:productId/reviews
// @access  Private
const createReview = asyncHandler(async (req, res) => {
  const rating = Number(req.body.rating);
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';

  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    res.status(400);
    throw new Error('Rating must be between 1 and 5');
  }

  if (!comment) {
    res.status(400);
    throw new Error('Review comment is required');
  }

  const product = await Product.findById(req.params.productId);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  const alreadyReviewed = await Review.findOne({ product: req.params.productId, user: req.user._id });
  if (alreadyReviewed) {
    res.status(400);
    throw new Error('You have already reviewed this product');
  }

  const verifiedPurchase = await Order.exists({
    user: req.user._id,
    'items.product': req.params.productId,
    $or: [
      { paymentStatus: 'paid' },
      { paymentStatus: { $exists: false }, isPaid: true },
    ],
  });

  const review = await Review.create({
    product: req.params.productId,
    user: req.user._id,
    name: req.user.name,
    rating,
    title,
    comment,
    verifiedPurchase: !!verifiedPurchase,
  });

  res.status(201).json({ success: true, data: review });
});

// @desc    Delete a review
// @route   DELETE /api/reviews/:id
// @access  Private
const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) {
    res.status(404);
    throw new Error('Review not found');
  }
  if (review.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to delete this review');
  }
  const productId = review.product;
  await review.deleteOne();
  await Review.recalculateProductRating(productId);
  res.json({ success: true, message: 'Review deleted' });
});

module.exports = { getProductReviews, createReview, deleteReview };
