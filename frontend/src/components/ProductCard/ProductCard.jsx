import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TbHeart, TbHeartFilled, TbStarFilled } from 'react-icons/tb';
import { useCart } from '../../hooks/useCart';
import { useWishlist } from '../../context/WishlistContext';

const ProductCard = ({ product }) => {
  const [imageError, setImageError] = useState(false);
  const [added, setAdded] = useState(false);
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const image =
    product.images?.[0]?.url ||
    product.images?.[0] ||
    product.image ||
    '';

  const rating = Number(product.rating || 0);
  const reviews = product.numReviews || product.reviewCount || 0;
  const comparePrice = product.compareAtPrice || product.originalPrice;
  const inStock = Number(product.stock ?? 0) > 0;
  const wished = isWishlisted(product._id);

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const res = await toggleWishlist(product);
      if (res?.requiresAuth) {
        navigate('/login');
      }
    } catch (err) {
      console.error('Wishlist toggle failed:', err);
    }
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    addToCart(product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <article className="group h-full sym-panel sym-hover-brutal flex flex-col overflow-hidden">
      {/* Image Block */}
      <Link to={`/product/${product.slug || product._id}`} className="block relative">
        <div className="relative bg-sym-ink border-b border-white/15">
          <div className="aspect-square overflow-hidden">
            {!imageError && image ? (
              <img
                src={image}
                alt={product.name}
                onError={() => setImageError(true)}
                className="w-full h-full object-contain p-3 transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-mono text-xs uppercase text-neutral-500">
                No Image
              </div>
            )}
          </div>

          {product.badge && (
            <span className="absolute top-2 left-2 sym-badge sym-badge-crimson bg-sym-void">
              {product.badge}
            </span>
          )}

          <button
            type="button"
            onClick={handleWishlist}
            className={`absolute top-2 right-2 w-9 h-9 border flex items-center justify-center transition-colors ${
              wished
                ? 'bg-sym-crimson border-sym-crimson text-sym-ink'
                : 'bg-sym-void/90 border-white/25 text-sym-ink hover:border-sym-crimson'
            }`}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            {wished ? <TbHeartFilled size={17} /> : <TbHeart size={17} />}
          </button>
        </div>
      </Link>

      {/* Content */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col bg-sym-void">
        {product.brand && (
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sym-dim mb-1 truncate">
            {product.brand}
          </p>
        )}

        <Link to={`/product/${product.slug || product._id}`}>
          <h3 className="font-heading text-sm sm:text-base font-semibold text-sym-ink leading-5 line-clamp-2 min-h-[40px] group-hover:text-[#7cc09e] transition-colors">
            {product.name}
          </h3>
        </Link>

        <div className="flex items-center gap-1.5 mt-2 font-mono text-xs">
          <TbStarFilled size={13} className="text-[#7cc09e]" />
          <span className="font-semibold text-sym-ink">{rating.toFixed(1)}</span>
          <span className="text-sym-dim">({reviews})</span>
        </div>

        <div className="mt-2.5 flex items-baseline gap-2 flex-wrap">
          <span className="font-mono text-lg sm:text-xl font-bold text-sym-ink">
            ₹{Number(product.price || 0).toLocaleString('en-IN')}
          </span>
          {comparePrice && Number(comparePrice) > Number(product.price) && (
            <span className="font-mono text-xs text-sym-dim line-through">
              ₹{Number(comparePrice).toLocaleString('en-IN')}
            </span>
          )}
        </div>

        <div className="mt-2 mb-3">
          <span className={`sym-badge ${inStock ? 'sym-badge-forest' : 'sym-badge-crimson'}`}>
            {inStock ? 'In Stock' : 'Out of Stock'}
          </span>
        </div>

        <button
          type="button"
          disabled={!inStock}
          onClick={handleAddToCart}
          className={`mt-auto w-full py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            added
              ? 'bg-sym-crimson border-sym-crimson text-sym-ink'
              : 'bg-sym-forest border-sym-forest-bright text-sym-ink hover:bg-sym-forest-bright hover:border-sym-ink'
          }`}
        >
          {!inStock ? 'Unavailable' : added ? 'Added ✓' : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
};

export default ProductCard;
