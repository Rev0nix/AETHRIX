import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { wishlistService } from "../services/wishlistService";
import { useAuth } from "../hooks/useAuth";

export const WishlistContext = createContext();

export const WishlistProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setWishlist([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await wishlistService.getWishlist();
      const validItems = (data?.items || []).filter((item) => Boolean(item?.product));
      setWishlist(validItems);
    } catch (error) {
      console.error("Failed to load wishlist:", error);
      setWishlist([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const addToWishlist = async (productId) => {
    if (!isAuthenticated) return { requiresAuth: true };
    await wishlistService.addToWishlist(productId);
    await loadWishlist();
    return { requiresAuth: false };
  };

  const removeFromWishlist = async (productId) => {
    if (!isAuthenticated) return { requiresAuth: true };
    await wishlistService.removeFromWishlist(productId);
    await loadWishlist();
    return { requiresAuth: false };
  };

  const isWishlisted = (productId) => {
    return wishlist.some(
      (item) =>
        item?.product?._id === productId ||
        item?.product === productId
    );
  };

  const toggleWishlist = async (product) => {
    if (!isAuthenticated) {
      return { requiresAuth: true };
    }
    const productId = product._id || product;

    if (isWishlisted(productId)) {
      await removeFromWishlist(productId);
    } else {
      await addToWishlist(productId);
    }
    return { requiresAuth: false };
  };

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        loading,
        addToWishlist,
        removeFromWishlist,
        toggleWishlist,
        isWishlisted,
        reloadWishlist: loadWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => useContext(WishlistContext);
