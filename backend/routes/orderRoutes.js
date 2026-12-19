const express = require('express');
const router = express.Router();
const {
  createRazorpayOrder,
  createOrder,
  getMyOrders,
  getOrderById,
  trackOrder,
  getAllOrders,
  updateOrderStatus,
  getDashboardStats,
  cancelOrder,
} = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');

const trackLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many tracking requests. Please try again shortly.',
});

router.get('/track/:orderNumber', trackLimiter, trackOrder);

router.post('/razorpay', protect, createRazorpayOrder);
router.route('/').post(protect, createOrder).get(protect, admin, getAllOrders);
router.get('/myorders', protect, getMyOrders);
router.get('/stats/dashboard', protect, admin, getDashboardStats);
router.get('/:id', protect, getOrderById);
router.put('/:id/cancel', protect, cancelOrder);
router.put('/:id/status', protect, admin, updateOrderStatus);

module.exports = router;
