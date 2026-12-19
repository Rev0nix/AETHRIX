const { onCall, onRequest } = require('firebase-functions/v2/https');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');

const { TRUSTED_ORIGINS } = require('./src/utils/auth');
const {
  syncUserProfileHandler,
  adminListUsersHandler,
  adminUpdateUserHandler,
  updateOwnProfileHandler,
} = require('./src/handlers/auth');
const {
  adminCreateProductHandler,
  adminUpdateProductHandler,
  adminUploadProductImageHandler,
  adminDeleteProductImageHandler,
  adminDeleteProductHandler,
  adminBulkUpdateProductsHandler,
  adminFetchProductFromUrlHandler,
  adminImportAmazonProductHandler,
  adminSearchAmazonProductsHandler,
} = require('./src/handlers/products');
const {
  createRazorpayOrderHandler,
  createOrderHandler,
  cancelOrderHandler,
  trackOrderHandler,
  adminListOrdersHandler,
  adminUpdateOrderStatusHandler,
  adminGetDashboardStatsHandler,
  razorpayWebhookHandler,
} = require('./src/handlers/orders');
const {
  validateCouponHandler,
  adminListCouponsHandler,
  adminCreateCouponHandler,
  adminUpdateCouponHandler,
  adminDeleteCouponHandler,
} = require('./src/handlers/coupons');
const {
  submitContactMessageHandler,
  adminListContactMessagesHandler,
  adminDeleteContactMessageHandler,
} = require('./src/handlers/contact');
const { onReviewWrittenHandler } = require('./src/triggers/reviews');

const RAZORPAY_KEY_ID = defineSecret('RAZORPAY_KEY_ID');
const RAZORPAY_KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
const RAZORPAY_WEBHOOK_SECRET = defineSecret('RAZORPAY_WEBHOOK_SECRET');
const RAINFOREST_API_KEY = defineSecret('RAINFOREST_API_KEY');
const SMTP_PASS = defineSecret('SMTP_PASS');
const SUPABASE_SERVICE_ROLE_KEY = defineSecret('SUPABASE_SERVICE_ROLE_KEY');

const callableOpts = { cors: TRUSTED_ORIGINS, region: 'asia-south1' };

// Auth & User Profile
exports.syncUserProfile = onCall(callableOpts, syncUserProfileHandler);
exports.updateOwnProfile = onCall(callableOpts, updateOwnProfileHandler);
exports.adminListUsers = onCall(callableOpts, adminListUsersHandler);
exports.adminUpdateUser = onCall(callableOpts, adminUpdateUserHandler);

// Products (Admin)
exports.adminCreateProduct = onCall(callableOpts, adminCreateProductHandler);
exports.adminUpdateProduct = onCall(callableOpts, adminUpdateProductHandler);
exports.adminUploadProductImage = onCall(
  { ...callableOpts, secrets: [SUPABASE_SERVICE_ROLE_KEY] },
  adminUploadProductImageHandler
);
exports.adminDeleteProductImage = onCall(
  { ...callableOpts, secrets: [SUPABASE_SERVICE_ROLE_KEY] },
  adminDeleteProductImageHandler
);
exports.adminDeleteProduct = onCall(
  { ...callableOpts, secrets: [SUPABASE_SERVICE_ROLE_KEY] },
  adminDeleteProductHandler
);
exports.adminBulkUpdateProducts = onCall(callableOpts, adminBulkUpdateProductsHandler);
exports.adminFetchProductFromUrl = onCall(
  { ...callableOpts, secrets: [RAINFOREST_API_KEY] },
  adminFetchProductFromUrlHandler
);
exports.adminImportAmazonProduct = onCall(
  { ...callableOpts, secrets: [RAINFOREST_API_KEY] },
  adminImportAmazonProductHandler
);
exports.adminSearchAmazonProducts = onCall(
  { ...callableOpts, secrets: [RAINFOREST_API_KEY] },
  adminSearchAmazonProductsHandler
);

// Orders & Payments
exports.createRazorpayOrder = onCall(
  { ...callableOpts, secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET] },
  createRazorpayOrderHandler
);
exports.createOrder = onCall(
  { ...callableOpts, secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, SMTP_PASS] },
  createOrderHandler
);
exports.cancelOrder = onCall(callableOpts, cancelOrderHandler);
exports.trackOrder = onCall(callableOpts, trackOrderHandler);
exports.adminListOrders = onCall(callableOpts, adminListOrdersHandler);
exports.adminUpdateOrderStatus = onCall(
  { ...callableOpts, secrets: [SMTP_PASS] },
  adminUpdateOrderStatusHandler
);
exports.adminGetDashboardStats = onCall(callableOpts, adminGetDashboardStatsHandler);
exports.razorpayWebhook = onRequest(
  { region: 'asia-south1', secrets: [RAZORPAY_WEBHOOK_SECRET] },
  razorpayWebhookHandler
);

// Coupons
exports.validateCoupon = onCall(callableOpts, validateCouponHandler);
exports.adminListCoupons = onCall(callableOpts, adminListCouponsHandler);
exports.adminCreateCoupon = onCall(callableOpts, adminCreateCouponHandler);
exports.adminUpdateCoupon = onCall(callableOpts, adminUpdateCouponHandler);
exports.adminDeleteCoupon = onCall(callableOpts, adminDeleteCouponHandler);

// Contact
exports.submitContactMessage = onCall(callableOpts, submitContactMessageHandler);
exports.adminListContactMessages = onCall(callableOpts, adminListContactMessagesHandler);
exports.adminDeleteContactMessage = onCall(callableOpts, adminDeleteContactMessageHandler);

// Firestore Triggers
// NOTE: Eventarc requires the trigger `region` to match the Firestore database location
// (provision Firestore in asia-south1, or set FIRESTORE_REGION before deploying functions).
exports.onReviewWritten = onDocumentWritten(
  {
    document: 'products/{productId}/reviews/{reviewId}',
    region: process.env.FIRESTORE_REGION || 'asia-south1',
  },
  onReviewWrittenHandler
);
