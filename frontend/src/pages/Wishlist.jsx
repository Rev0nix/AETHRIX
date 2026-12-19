import { useContext } from "react";
import { Link } from "react-router-dom";
import { useWishlist } from "../context/WishlistContext";
import { CartContext } from "../context/CartContext";
import { useAuth } from "../hooks/useAuth";

const Wishlist = () => {
  const { wishlist, loading, removeFromWishlist } = useWishlist();
  const { addToCart } = useContext(CartContext);
  const { isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto py-20 text-center">
        Loading Wishlist...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="eyebrow mb-2">✦ Your Favorites</div>
        <h1 className="section-title mb-6">Wishlist</h1>
        <p className="text-white/50 text-sm mb-8">Sign in to view and manage your saved items.</p>
        <Link to="/login" className="btn-primary">
          Sign In →
        </Link>
      </div>
    );
  }

  const validItems = wishlist.filter((item) => Boolean(item?.product));

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="eyebrow mb-2">✦ Your Favorites</div>
      <h1 className="section-title mb-10">Wishlist</h1>

      {validItems.length === 0 ? (
        <div className="text-center py-20">
          <h2 className="text-2xl font-semibold mb-4">Your wishlist is empty ❤️</h2>
          <Link to="/shop" className="btn-primary">
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {validItems.map((item, index) => {
            const p = item.product;
            const inStock = Number(p.stock ?? 0) > 0;

            return (
              <div
                key={item._id || p._id || index}
                className="bg-[#111111] border border-white/10 rounded-2xl overflow-hidden hover:border-brand-gold transition-all"
              >
                <div className="w-full h-72 bg-white/5 flex items-center justify-center overflow-hidden">
                  {p.images?.[0]?.url ? (
                    <img
                      src={p.images[0].url}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-white/25 text-sm">No Image</span>
                  )}
                </div>

                <div className="p-5">
                  <h2 className="text-lg font-semibold text-white line-clamp-2">{p.name}</h2>
                  <p className="text-brand-gold text-2xl font-bold mt-3">
                    ₹{Number(p.price || 0).toLocaleString('en-IN')}
                  </p>

                  <div className="flex flex-col gap-3 mt-5">
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => {
                        addToCart(p, 1);
                        removeFromWishlist(p._id);
                      }}
                      className="btn-primary w-full disabled:opacity-40"
                    >
                      {inStock ? 'Move to Cart' : 'Out of Stock'}
                    </button>

                    <div className="flex gap-3">
                      <Link
                        to={`/product/${p.slug || p._id}`}
                        className="btn-outline flex-1 text-center"
                      >
                        View
                      </Link>

                      <button
                        type="button"
                        onClick={() => removeFromWishlist(p._id)}
                        className="btn-outline flex-1"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Wishlist;
