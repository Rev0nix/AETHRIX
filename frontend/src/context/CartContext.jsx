import {
  createContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';

export const CartContext = createContext(null);

const STORAGE_KEY = 'aethrix_cart';

function sanitizeCartKey(raw) {
  return String(raw).replace(/[/#?[\]]/g, '_').slice(0, 150);
}

export const CartProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [cart, setCart] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [couponCode, setCouponCode] = useState(null);
  const [discount, setDiscount] = useState(0);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  // Sync guest cart to Firestore when user logs in
  useEffect(() => {
    if (!isAuthenticated || !user?.uid && !auth.currentUser?.uid) return;
    const uid = auth.currentUser?.uid || user?.id || user?._id;
    if (!uid) return;

    let cancelled = false;
    (async () => {
      try {
        const cartCol = collection(db, 'users', uid, 'cart');
        const snap = await getDocs(cartCol);
        const cloudItems = snap.docs.map((d) => d.data());

        setCart((localItems) => {
          if (cancelled) return localItems;
          const mergedMap = new Map();
          for (const item of cloudItems) {
            mergedMap.set(item.key, {
              ...item,
              product: item.product || item.productId,
            });
          }
          for (const item of localItems) {
            const existing = mergedMap.get(item.key);
            if (existing) {
              mergedMap.set(item.key, {
                ...existing,
                product: existing.product || existing.productId || item.product,
                qty: Math.min(100, Math.max(Number(existing.qty || 1), Number(item.qty || 1))),
              });
            } else {
              mergedMap.set(item.key, item);
            }
          }
          const merged = Array.from(mergedMap.values());
          // Mirror newly added local items to Firestore without mutating existing addedAt
          const cloudKeySet = new Set(cloudItems.map((c) => c.key));
          const batch = writeBatch(db);
          for (const item of localItems) {
            const key = sanitizeCartKey(item.key);
            const payload = {
              key,
              productId: String(item.product || item.productId),
              name: String(item.name || '').slice(0, 200),
              image: String(item.image || '').slice(0, 500),
              price: Number(item.price || 0),
              qty: Math.min(100, Math.max(1, Number(item.qty || 1))),
              size: item.size || null,
              color: item.color || null,
              updatedAt: serverTimestamp(),
            };
            if (!cloudKeySet.has(key)) {
              payload.addedAt = serverTimestamp();
            }
            batch.set(doc(db, 'users', uid, 'cart', key), payload, { merge: true });
          }
          batch.commit().catch(() => {});
          return merged;
        });
      } catch (err) {
        console.error('Cart sync failed:', err.message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.id, user?._id, user?.uid]);

  const syncItemToFirestore = useCallback((item, isCreate = false) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !item) return;
    const key = sanitizeCartKey(item.key);
    const payload = {
      key,
      productId: String(item.product || item.productId),
      name: String(item.name || '').slice(0, 200),
      image: String(item.image || '').slice(0, 500),
      price: Number(item.price || 0),
      qty: Math.min(100, Math.max(1, Number(item.qty || 1))),
      size: item.size || null,
      color: item.color || null,
      updatedAt: serverTimestamp(),
    };
    if (isCreate) {
      payload.addedAt = serverTimestamp();
    }
    setDoc(doc(db, 'users', uid, 'cart', key), payload, { merge: true }).catch((err) =>
      console.error('Cart write error:', err.message)
    );
  }, []);

  const addToCart = useCallback(
    (product, qty = 1, size = null, color = null) => {
      const safeQty = Math.min(100, Math.max(1, Math.floor(Number(qty) || 1)));
      const key = sanitizeCartKey(`${product._id}-${size || ''}-${color || ''}`);

      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        let nextItem;
        let nextCart;

        if (existing) {
          nextItem = { ...existing, qty: Math.min(100, existing.qty + safeQty) };
          nextCart = prev.map((i) => (i.key === key ? nextItem : i));
        } else {
          nextItem = {
            key,
            product: product._id,
            productId: product._id,
            name: product.name,
            image: product.images?.[0]?.url || '',
            price: Number(product.price || 0),
            qty: safeQty,
            size,
            color,
          };
          nextCart = [...prev, nextItem];
        }

        syncItemToFirestore(nextItem);
        return nextCart;
      });
    },
    [syncItemToFirestore]
  );

  const removeFromCart = useCallback((key) => {
    const cleanKey = sanitizeCartKey(key);
    setCart((prev) => prev.filter((i) => i.key !== cleanKey && i.key !== key));
    const uid = auth.currentUser?.uid;
    if (uid) {
      deleteDoc(doc(db, 'users', uid, 'cart', cleanKey)).catch(() => {});
    }
  }, []);

  const updateQty = useCallback(
    (key, qty) => {
      const cleanKey = sanitizeCartKey(key);
      const uid = auth.currentUser?.uid;

      if (qty <= 0) {
        setCart((prev) => prev.filter((i) => i.key !== cleanKey && i.key !== key));
        if (uid) deleteDoc(doc(db, 'users', uid, 'cart', cleanKey)).catch(() => {});
        return;
      }

      const safeQty = Math.min(100, Math.floor(Number(qty)));
      setCart((prev) =>
        prev.map((i) => {
          if (i.key === cleanKey || i.key === key) {
            const updated = { ...i, qty: safeQty };
            syncItemToFirestore(updated);
            return updated;
          }
          return i;
        })
      );
    },
    [syncItemToFirestore]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setCouponCode(null);
    setDiscount(0);

    const uid = auth.currentUser?.uid;
    if (uid) {
      getDocs(collection(db, 'users', uid, 'cart'))
        .then((snap) => {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          return batch.commit();
        })
        .catch(() => {});
    }
  }, []);

  const applyCoupon = useCallback((code, discountAmount) => {
    setCouponCode(code);
    setDiscount(discountAmount);
  }, []);

  const itemsPrice = useMemo(() => cart.reduce((sum, i) => sum + i.price * i.qty, 0), [cart]);
  const shippingPrice = itemsPrice >= 999 || itemsPrice === 0 ? 0 : 99;
  const totalPrice = Math.max(itemsPrice + shippingPrice - discount, 0);
  const itemCount = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart]);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQty,
        clearCart,
        applyCoupon,
        couponCode,
        discount,
        itemsPrice,
        shippingPrice,
        totalPrice,
        itemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
