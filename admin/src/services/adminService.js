import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { auth, db, callFunction, normalizeFirebaseError, serializeDoc } from '../lib/firebase';
import { uploadProductImagesWithClient, deleteProductImageWithClient } from '../utils/productImages';
import { projectCustomerList } from '../utils/customerHelpers';

export const adminService = {
  async login(email, password) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const tokenResult = await cred.user.getIdTokenResult(true);
      const isAdmin = tokenResult.claims?.admin === true || tokenResult.claims?.role === 'admin';
      if (!isAdmin) {
        await signOut(auth);
        throw new Error('This account does not have admin access');
      }
      return {
        uid: cred.user.uid,
        email: cred.user.email,
        role: 'admin',
      };
    } catch (err) {
      throw normalizeFirebaseError(err, 'Login failed');
    }
  },

  async logout() {
    await signOut(auth);
  },

  subscribeAdminAuth(callback) {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        callback({ loading: false, isAdmin: false, user: null });
        return;
      }
      try {
        const tokenResult = await user.getIdTokenResult();
        const isAdmin = tokenResult.claims?.admin === true || tokenResult.claims?.role === 'admin';
        if (!isAdmin) {
          callback({ loading: false, isAdmin: false, user: null });
          return;
        }
        callback({ loading: false, isAdmin: true, user });
      } catch {
        callback({ loading: false, isAdmin: false, user: null });
      }
    });
  },

  // Products
  async getProducts({ keyword = '', limitCount = 200 } = {}) {
    const snap = await getDocs(
      query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(limitCount))
    );
    let list = snap.docs.map(serializeDoc).filter(Boolean);
    if (keyword.trim()) {
      const q = keyword.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q)
      );
    }
    return list;
  },

  createProduct: (payload) => callFunction('adminCreateProduct', payload),
  updateProduct: (id, payload) => callFunction('adminUpdateProduct', { id, ...payload }),
  deleteProduct: (id) => callFunction('adminDeleteProduct', { id }),
  bulkUpdateProducts: (ids, updates) => callFunction('adminBulkUpdateProducts', { ids, updates }),
  fetchProductFromUrl: (url) => callFunction('adminFetchProductFromUrl', { url }),
  importAmazonProduct: (url) => callFunction('adminImportAmazonProduct', { url }),
  searchAmazonProducts: (queryText) => callFunction('adminSearchAmazonProducts', { query: queryText }).then((r) => r.data || []),

  async ensureAdminSession() {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Admin authentication required.');
    }
    const tokenResult = await user.getIdTokenResult();
    const isAdmin = tokenResult.claims?.admin === true || tokenResult.claims?.role === 'admin';
    if (!isAdmin) {
      throw new Error('Admin privileges required.');
    }
    return user;
  },

  async uploadProductImages(productId, files, { alt, onProgress } = {}) {
    return uploadProductImagesWithClient({
      productId,
      files,
      alt,
      onProgress,
      callFn: callFunction,
      assertAdmin: () => this.ensureAdminSession(),
    });
  },

  async deleteProductImage(productId, image) {
    return deleteProductImageWithClient({
      productId,
      image,
      callFn: callFunction,
      assertAdmin: () => this.ensureAdminSession(),
    });
  },

  // Orders & Analytics
  getDashboardStats: () => callFunction('adminGetDashboardStats'),
  getOrders: (params = {}) => callFunction('adminListOrders', params),
  async getOrderById(id) {
    const snap = await getDoc(doc(db, 'orders', id));
    if (!snap.exists()) throw new Error('Order not found');
    return serializeDoc(snap);
  },
  updateOrderStatus: (orderId, data) => callFunction('adminUpdateOrderStatus', { orderId, ...data }),

  // Customers (direct Firestore read governed by firestore.rules `isAdmin()`)
  async listUsers(limitCount = 100) {
    try {
      const safeLimit = Math.min(200, Math.max(1, Number(limitCount) || 100));
      const snap = await getDocs(
        query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(safeLimit))
      );
      return projectCustomerList(snap.docs);
    } catch (err) {
      throw normalizeFirebaseError(err, 'Failed to load customers');
    }
  },
  updateUser: (uid, updates) => callFunction('adminUpdateUser', { uid, ...updates }),

  // Coupons
  listCoupons: () => callFunction('adminListCoupons'),
  createCoupon: (data) => callFunction('adminCreateCoupon', data),
  updateCoupon: (id, data) => callFunction('adminUpdateCoupon', { id, ...data }),
  deleteCoupon: (id) => callFunction('adminDeleteCoupon', { id }),

  // Contact Messages
  listMessages: () => callFunction('adminListContactMessages'),
  deleteMessage: (id) => callFunction('adminDeleteContactMessage', { id }),
};
