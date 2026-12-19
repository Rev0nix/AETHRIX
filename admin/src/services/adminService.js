import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, storage, callFunction, normalizeFirebaseError, serializeDoc } from '../lib/firebase';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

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

  async uploadProductImages(productId, files) {
    if (!files || files.length === 0) return [];
    const prodSnap = await getDoc(doc(db, 'products', productId));
    const existingImages = prodSnap.exists() ? prodSnap.data().images || [] : [];
    const productName = prodSnap.exists() ? prodSnap.data().name : 'Product';

    const uploaded = [];
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        throw new Error(`Invalid file type for ${file.name}. Only images are allowed.`);
      }
      if (file.size > MAX_IMAGE_BYTES) {
        throw new Error(`${file.name} exceeds the 5 MB image size limit.`);
      }
      const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const storagePath = `products/${productId}/${safeName}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const url = await getDownloadURL(storageRef);
      uploaded.push({ url, storagePath, alt: productName });
    }

    const combined = [...existingImages, ...uploaded];
    await callFunction('adminUpdateProduct', { id: productId, images: combined });
    return combined;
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

  // Customers
  listUsers: (limitCount = 100) => callFunction('adminListUsers', { limit: limitCount }),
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
