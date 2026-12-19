const express = require('express');
const {
  createMessage,
  getMessages,
  deleteMessage,
} = require('../controllers/contactController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many messages submitted. Please try again later.',
});

const router = express.Router();

router.route('/')
  .post(contactLimiter, createMessage)
  .get(protect, admin, getMessages);

router.route('/:id')
  .delete(protect, admin, deleteMessage);

module.exports = router;
