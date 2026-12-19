import { collection, doc, getDoc, getDocs, orderBy, query, where } from 'firebase/firestore';
import { auth, db, callFunction, normalizeFirebaseError, serializeDoc } from '../lib/firebase';

export const orderService = {
  createRazorpayOrder: (payload) =>
    callFunction('createRazorpayOrder', typeof payload === 'number' ? { amount: payload } : payload),

  createOrder: (data) => callFunction('createOrder', data),

  async getMyOrders() {
    const user = auth.currentUser;
    if (!user) return [];
    try {
      const snap = await getDocs(
        query(collection(db, 'orders'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'))
      );
      return snap.docs.map(serializeDoc);
    } catch (err) {
      throw normalizeFirebaseError(err, 'Unable to load orders');
    }
  },

  async getById(id) {
    try {
      const snap = await getDoc(doc(db, 'orders', id));
      if (!snap.exists()) throw new Error('Order not found');
      return serializeDoc(snap);
    } catch (err) {
      throw normalizeFirebaseError(err, 'Order not found');
    }
  },

  track: (orderNumber) => callFunction('trackOrder', { orderNumber }),

  cancelOrder: (orderId) => callFunction('cancelOrder', { orderId }),
};

export const couponService = {
  validate: (code, orderValue) => callFunction('validateCoupon', { code, orderValue }),
};
