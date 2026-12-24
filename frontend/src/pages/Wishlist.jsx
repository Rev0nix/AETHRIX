import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import { CartContext } from '../context/CartContext';
import { useAuth } from '../hooks/useAuth';
import Loader from '../components/Loader/Loader';

const Wishlist = () => {
  const { wishlist, loading, removeFromWishlist } = useWishlist();
  const { addToCart } = useContext(CartContext);
  const { isAuthenticated } = useAuth();

  if (loading) {
    return <Loader />;
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="eyebrow mb-2">Saved Items</div>
        <h1 className="section-title mb-6">Wishlist</h1>
        <p className="text-sym-muted text-sm mb-8">Sign in to view and manage your saved items.</p>
        <Link to="/login" className="btn-primary">
          Sign In →
        </Link>
      </div>
    );
  }

  const validItems = wishlist.filter((item) => Boolean(item?.product));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <div className="eyebrow mb-2">Saved Items</div>
      <h1 className="section-title mb-10">Wishlist</h1>

      {validItems.length === 0 ? (
        <div className="sym-panel p-16 text-center max-w-xl mx-auto">
          <h2 className="font-display text-3xl tracking-wider mb-3">Your wishlist is empty</h2>
          <p className="text-sm text-sym-muted mb-8">Save items from the catalog to track them here.</p>
          <Link to="/shop" className="btn-primary">
            Explore Products →
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {validItems.map((item, index) => {
            const p = item.product;
            const inStock = Number(p.stock ?? 0) > 0;

            return (
              <div
                key={item._id || p._id || index}
                className="sym-panel sym-hover-brutal overflow-hidden flex flex-col"
              >
                <div className="w-full h-64 bg-sym-ink border-b border-white/15 flex items-center justify-center overflow-hidden">
                  {p.images?.[0]?.url ? (
                    <img src={p.images[0].url} alt={p.name} className="w-full h-full object-contain p-4" />
                  ) : (
                    <span className="font-mono text-neutral-500 text-xs uppercase">No Image</span>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <h2 className="font-heading text-base font-bold text-sym-ink line-clamp-2">{p.name}</h2>
                  <p className="font-mono text-[#7cc09e] text-xl font-bold mt-3">
                    ₹{Number(p.price || 0).toLocaleString('en-IN')}
                  </p>

                  <div className="flex flex-col gap-2.5 mt-auto pt-5">
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => {
                        addToCart(p, 1);
                        removeFromWishlist(p._id);
                      }}
                      className="btn-primary w-full"
                    >
                      {inStock ? 'Move to Cart' : 'Out of Stock'}
                    </button>

                    <div className="flex gap-2.5">
                      <Link
                        to={`/product/${p.slug || p._id}`}
                        className="btn-outline flex-1 py-2.5 px-3"
                      >
                        View
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromWishlist(p._id)}
                        className="sym-btn-outline flex-1 py-2.5 px-3 hover:border-sym-crimson"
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
