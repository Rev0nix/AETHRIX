const express = require('express');
const { searchAmazonProducts } = require('../controllers/searchImportController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

router.get('/amazon', protect, admin, searchAmazonProducts);

module.exports = router;
