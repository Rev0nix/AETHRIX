const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/productController');
const { getProductReviews, createReview } = require('../controllers/reviewController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.get('/featured', getFeaturedProducts);
router.get('/flash-sale', getFlashSaleProducts);
router.get('/todays-deals', getTodaysDeals);
router.get('/search-suggestions', getSearchSuggestions);
router.get('/admin', protect, admin, getAdminProducts);
router.post('/import-product', protect, admin, importProductFromUrl);

router.route('/').get(getProducts).post(protect, admin, createProduct);

router
  .route('/:id')
  .get(getProductById)
  .put(protect, admin, updateProduct)
  .delete(protect, admin, deleteProduct);

router.get('/:id/related', getRelatedProducts);
router.post('/:id/images', protect, admin, upload.array('images', 6), uploadProductImages);

router.route('/:productId/reviews').get(getProductReviews).post(protect, createReview);

module.exports = router;
