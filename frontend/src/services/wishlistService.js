import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, serializeDoc } from '../lib/firebase';

export const wishlistService = {
  async getWishlist() {
    const user = auth.currentUser;
    if (!user) return { items: [] };

    const snap = await getDocs(collection(db, 'users', user.uid, 'wishlist'));
    if (snap.empty) return { items: [] };

    const entries = await Promise.all(
      snap.docs.map(async (wDoc) => {
        const productSnap = await getDoc(doc(db, 'products', wDoc.id));
        if (!productSnap.exists()) return null;
        const product = serializeDoc(productSnap);
        if (!product || product.isActive === false) return null;
        return {
          _id: wDoc.id,
          product,
          addedAt: wDoc.data().addedAt,
        };
      })
    );

    return { items: entries.filter(Boolean) };
  },

  async addToWishlist(productId) {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required');

    await setDoc(doc(db, 'users', user.uid, 'wishlist', productId), {
      productId,
      addedAt: serverTimestamp(),
    });
    return { success: true };
  },

  async removeFromWishlist(productId) {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required');

    await deleteDoc(doc(db, 'users', user.uid, 'wishlist', productId));
    return { success: true };
  },
};
