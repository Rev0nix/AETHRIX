const express = require('express');
const { importAmazonProduct } = require('../controllers/importController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

router.post('/amazon', protect, admin, importAmazonProduct);

module.exports = router;
