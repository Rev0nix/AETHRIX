import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, serializeDoc } from '../lib/firebase';
import { resolveWishlistItemsWithClient } from '../utils/catalogHelpers';

export const wishlistService = {
  async getWishlist() {
    const user = auth.currentUser;
    if (!user) return { items: [] };

    const snap = await getDocs(collection(db, 'users', user.uid, 'wishlist'));
    if (snap.empty) return { items: [] };

    const items = await resolveWishlistItemsWithClient({
      wishlistDocs: snap.docs,
      getProductDoc: (productId) => getDoc(doc(db, 'products', productId)),
      serialize: serializeDoc,
    });

    return { items };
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
