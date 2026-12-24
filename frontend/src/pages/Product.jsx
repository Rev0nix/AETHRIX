import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { TbStarFilled, TbTruckDelivery, TbRotate, TbShieldCheck, TbRuler, TbX } from 'react-icons/tb';
import { productService } from '../services/productService';
import { useCart } from '../hooks/useCart';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../hooks/useAuth';
import Loader from '../components/Loader/Loader';
import ProductCard from '../components/ProductCard/ProductCard';
import SizeGuide from '../components/SizeGuide/SizeGuide';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const Product = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { isAuthenticated } = useAuth();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [selectedBundle, setSelectedBundle] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [size, setSize] = useState('M');
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [activeTab, setActiveTab] = useState('description');
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [bundleAdded, setBundleAdded] = useState(false);

  useEffect(() => {
    setLoading(true);
    setActiveImg(0);
    setQty(1);
    productService
      .getById(id)
      .then((data) => {
        if (!data) {
          setProduct(null);
          return [[], []];
        }
        setProduct(data);
        return Promise.all([productService.getRelated(data._id), productService.getReviews(data._id)]);
      })
      .then(([relatedData, reviewsData]) => {
        setRelated(relatedData || []);
        setSelectedBundle((relatedData || []).slice(0, 2));
        setReviews(reviewsData || []);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  const submitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    try {
      const created = await productService.createReview(product._id, reviewForm);
      setReviews((r) => [created, ...r]);
      setReviewForm({ rating: 5, title: '', comment: '' });
    } catch (err) {
      alert(err.message || 'Could not submit review');
    }
  };

  if (loading) return <Loader full />;
  if (!product) {
    return (
      <div className="text-center py-32 px-6">
        <div className="eyebrow mb-3">404</div>
        <h1 className="font-display text-4xl tracking-wider mb-6">Product Not Found</h1>
        <Link to="/shop" className="btn-primary">Return to Shop</Link>
      </div>
    );
  }

  const wished = isWishlisted(product._id);
  const fashionLike = ['fashion'].includes(product.category);
  const selectedSize = fashionLike ? size : null;
  const maxStock = Math.max(0, Number(product.stock ?? 0));
  const inStock = maxStock > 0;

  const handleToggleWishlist = async () => {
    const res = await toggleWishlist(product);
    if (res?.requiresAuth) navigate('/login');
  };

  return (
    <div className="pb-20 bg-sym-charcoal">
      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-6 font-mono text-[11px] uppercase tracking-[0.14em] text-sym-muted border-b border-white/10">
        <Link to="/" className="hover:text-sym-ink">Home</Link>
        <span className="mx-2 text-sym-crimson">/</span>
        <Link to={`/shop?category=${product.category}`} className="hover:text-sym-ink">
          {product.category}
        </Link>
        <span className="mx-2 text-sym-crimson">/</span>
        <span className="text-sym-ink">{product.name}</span>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8">
        <div className="flex gap-4">
          <div className="hidden md:flex flex-col gap-3">
            {product.images?.map((img, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveImg(i)}
                className={`w-20 h-20 bg-sym-ink overflow-hidden border-2 transition-colors ${
                  i === activeImg ? 'border-sym-crimson' : 'border-white/15 hover:border-sym-forest'
                }`}
              >
                <img src={img.url} alt="" className="w-full h-full object-contain p-1" />
              </button>
            ))}
          </div>

          <div className="flex-1 min-w-0">
            <div className="aspect-[4/5] bg-sym-ink border border-white/20 overflow-hidden">
              {product.images?.[activeImg]?.url ? (
                <img
                  src={product.images[activeImg].url}
                  alt={product.name}
                  onClick={() => setImageViewerOpen(true)}
                  className="w-full h-full object-contain p-4 transition-transform duration-500 hover:scale-105 cursor-zoom-in"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display text-7xl text-neutral-300">
                  AX
                </div>
              )}
            </div>

            <div className="md:hidden flex gap-2.5 mt-4 overflow-x-auto">
              {product.images?.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`w-16 h-16 shrink-0 bg-sym-ink overflow-hidden border-2 ${
                    i === activeImg ? 'border-sym-crimson' : 'border-white/15'
                  }`}
                >
                  <img src={img.url} alt="" className="w-full h-full object-contain p-1" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sym-panel-gloss sym-corner-marks p-6 sm:p-8 h-fit">
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            {product.badge && <span className="sym-badge sym-badge-crimson">{product.badge}</span>}
            <span className="sym-badge sym-badge-neutral">{product.category?.replace('-', ' ')}</span>
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-sym-ink mb-4 leading-tight">
            {product.name}
          </h1>

          <div className="flex items-center gap-2 mb-5">
            <div className="flex gap-0.5 text-sym-crimson text-sm">
              {Array.from({ length: 5 }).map((_, i) => (
                <TbStarFilled key={i} className={i < Math.round(product.rating || 0) ? '' : 'opacity-20'} />
              ))}
            </div>
            <span className="font-mono text-xs text-sym-muted">
              {Number(product.rating || 0).toFixed(1)} · {product.numReviews || 0} reviews
            </span>
          </div>

          <div className="flex items-baseline gap-3 flex-wrap mb-4">
            <span className="font-mono text-4xl font-bold text-[#7cc09e]">
              ₹{Number(product.price || 0).toLocaleString('en-IN')}
            </span>
            {product.compareAtPrice > product.price && (
              <>
                <span className="font-mono text-lg text-sym-dim line-through">
                  ₹{Number(product.compareAtPrice).toLocaleString('en-IN')}
                </span>
                <span className="sym-badge sym-badge-crimson">
                  {Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)}% OFF
                </span>
              </>
            )}
          </div>

          <div className="mb-6">
            <span className={`sym-badge ${inStock ? 'sym-badge-forest' : 'sym-badge-crimson'}`}>
              {inStock ? `In Stock (${maxStock} left)` : 'Out of Stock'}
            </span>
          </div>

          <hr className="border-white/15 my-6" />

          {fashionLike && (
            <>
              <div className="flex justify-between items-center mb-3">
                <span className="sym-label mb-0">Select Size</span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="font-mono text-[10px] uppercase tracking-wider text-[#7cc09e] underline"
                >
                  Size Guide
                </button>
              </div>
              <div className="flex gap-2 flex-wrap mb-6">
                {SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`w-12 h-11 font-mono text-xs font-bold border transition-colors ${
                      size === s
                        ? 'bg-sym-forest text-sym-ink border-sym-crimson'
                        : 'bg-sym-void border-white/20 text-sym-muted hover:text-sym-ink'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="sym-label">Quantity</div>
          <div className="flex items-center border border-white/25 bg-sym-void w-fit mb-6">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="w-11 h-11 text-lg hover:bg-sym-forest/40"
            >
              −
            </button>
            <span className="w-14 text-center font-mono font-bold">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => (maxStock > 0 ? Math.min(maxStock, q + 1) : q + 1))}
              aria-label="Increase quantity"
              className="w-11 h-11 text-lg hover:bg-sym-forest/40"
            >
              +
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <button
              type="button"
              disabled={!inStock}
              onClick={() => {
                addToCart(product, qty, selectedSize);
                setAddedFeedback(true);
                setTimeout(() => setAddedFeedback(false), 1800);
              }}
              className="btn-outline w-full"
            >
              {!inStock ? 'Out of Stock' : addedFeedback ? 'Added ✓' : 'Add to Cart'}
            </button>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => {
                addToCart(product, qty, selectedSize);
                navigate('/checkout');
              }}
              className="btn-primary w-full"
            >
              Buy Now →
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleWishlist}
            className={`w-full font-mono text-[11px] tracking-[0.18em] uppercase py-3 border transition-colors mb-6 ${
              wished
                ? 'border-sym-crimson bg-sym-crimson/20 text-sym-ink'
                : 'border-white/20 text-sym-muted hover:border-sym-crimson hover:text-sym-ink'
            }`}
          >
            {wished ? '♥ Saved in Wishlist' : '♡ Add to Wishlist'}
          </button>

          <div className="space-y-3 text-xs text-sym-muted border-t border-white/10 pt-5">
            <div className="flex items-center gap-3">
              <TbTruckDelivery className="text-[#7cc09e] shrink-0" size={16} />
              <span>Free delivery across India on orders ₹999+</span>
            </div>
            <div className="flex items-center gap-3">
              <TbRotate className="text-[#7cc09e] shrink-0" size={16} />
              <span>7-day easy returns</span>
            </div>
            <div className="flex items-center gap-3">
              <TbShieldCheck className="text-sym-crimson shrink-0" size={16} />
              <span>Quality checked before dispatch</span>
            </div>
            {(product.shortDescription || product.description) && (
              <div className="flex items-start gap-3">
                <TbRuler className="text-[#7cc09e] mt-0.5 shrink-0" size={16} />
                <span className="leading-relaxed">{product.shortDescription || product.description}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 mt-16">
        <div className="flex gap-6 sm:gap-8 border-b border-white/15 mb-8 overflow-x-auto">
          {['description', 'specifications', 'reviews', 'shipping'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-4 font-mono text-xs uppercase tracking-[0.18em] whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab
                  ? 'border-sym-crimson text-sym-ink font-bold'
                  : 'border-transparent text-sym-muted hover:text-sym-ink'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'description' && (
          <div className="sym-panel p-6 sm:p-8">
            <h2 className="font-display text-2xl tracking-wider mb-4">Product Description</h2>
            <p className="text-sym-muted leading-8 text-sm sm:text-base">{product.description}</p>
          </div>
        )}

        {activeTab === 'specifications' && (
          <div className="sym-panel overflow-hidden">
            <table className="sym-table">
              <tbody>
                <tr>
                  <th className="w-48 font-mono text-xs uppercase text-sym-muted p-4 bg-sym-void">Brand</th>
                  <td className="p-4 text-sym-ink">{product.brand || 'AETHRIX'}</td>
                </tr>
                <tr>
                  <th className="font-mono text-xs uppercase text-sym-muted p-4 bg-sym-void">Category</th>
                  <td className="p-4 text-sym-ink capitalize">{product.category}</td>
                </tr>
                <tr>
                  <th className="font-mono text-xs uppercase text-sym-muted p-4 bg-sym-void">Stock</th>
                  <td className="p-4 font-mono text-[#7cc09e]">{product.stock}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'shipping' && (
          <div className="sym-panel p-6 sm:p-8 space-y-3 text-sm text-sym-muted">
            <p>• Free Delivery Across India on orders ₹999+</p>
            <p>• Dispatch within 24 Hours</p>
            <p>• 7 Days Easy Returns</p>
            <p>• Genuine Products Guaranteed</p>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="max-w-3xl">
            <h2 className="font-display text-3xl tracking-wider mb-6">Reviews ({reviews.length})</h2>

            {isAuthenticated && (
              <form onSubmit={submitReview} className="mb-10 sym-panel p-6">
                <div className="flex gap-1.5 mb-4 text-xl">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-label={`Rate ${n} stars`}
                      onClick={() => setReviewForm((f) => ({ ...f, rating: n }))}
                    >
                      <TbStarFilled className={n <= reviewForm.rating ? 'text-sym-crimson' : 'text-white/15'} />
                    </button>
                  ))}
                </div>
                <input
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Review title"
                  className="sym-input mb-3"
                />
                <textarea
                  required
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                  placeholder="Share your experience..."
                  rows={3}
                  className="sym-textarea mb-4 resize-none"
                />
                <button type="submit" className="btn-primary py-2.5 px-6">
                  Submit Review
                </button>
              </form>
            )}

            {reviews.length === 0 ? (
              <div className="sym-panel p-6 text-sm text-sym-muted">
                No customer reviews yet. {isAuthenticated ? 'Be the first to leave one.' : 'Sign in to leave a review.'}
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((r) => (
                  <div key={r._id} className="sym-panel p-5">
                    <div className="flex items-center gap-1 mb-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <TbStarFilled
                          key={i}
                          className={`text-sm ${i < r.rating ? 'text-sym-crimson' : 'text-white/15'}`}
                        />
                      ))}
                    </div>
                    {r.title && <div className="font-semibold text-sm mb-1">{r.title}</div>}
                    <p className="text-sm text-sym-muted leading-relaxed mb-2">{r.comment}</p>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-sym-dim">
                      {r.name} {r.verifiedPurchase ? '· Verified Purchase' : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bundle */}
      {selectedBundle.length > 0 && inStock && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 mt-16 border-t border-white/15">
          <h2 className="font-display text-3xl tracking-wider mb-8">Frequently Bought Together</h2>
          <div className="sym-panel p-6 grid lg:grid-cols-4 gap-6 items-center">
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 bg-sym-ink border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                {product.images?.[0]?.url ? (
                  <img src={product.images[0].url} alt={product.name} className="w-full h-full object-contain p-1" />
                ) : (
                  <span className="text-neutral-500 text-xs font-mono">AX</span>
                )}
              </div>
              <span className="font-display text-4xl text-sym-crimson">+</span>
            </div>

            {selectedBundle.map((item) => (
              <Link
                key={item._id}
                to={`/product/${item.slug || item._id}`}
                className="flex items-center gap-4 group"
              >
                <div className="w-24 h-24 bg-sym-ink border border-white/15 group-hover:border-sym-forest overflow-hidden flex items-center justify-center shrink-0">
                  {item.images?.[0]?.url ? (
                    <img src={item.images[0].url} alt={item.name} className="w-full h-full object-contain p-1" />
                  ) : (
                    <span className="text-neutral-500 text-xs font-mono">AX</span>
                  )}
                </div>
                <span className="text-xs font-medium text-sym-muted group-hover:text-sym-ink line-clamp-2">
                  {item.name}
                </span>
              </Link>
            ))}

            <div>
              <div className="font-mono text-2xl font-bold text-[#7cc09e] mb-4">
                ₹{(product.price + selectedBundle.reduce((sum, p) => sum + p.price, 0)).toLocaleString('en-IN')}
              </div>
              <button
                type="button"
                className="btn-primary w-full"
                onClick={() => {
                  addToCart(product, 1, selectedSize);
                  selectedBundle.forEach((item) => {
                    if (Number(item.stock ?? 0) > 0) addToCart(item, 1);
                  });
                  setBundleAdded(true);
                  setTimeout(() => setBundleAdded(false), 1800);
                }}
              >
                {bundleAdded ? 'Bundle Added ✓' : 'Add All To Cart'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Related */}
      {related.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 border-t border-white/15">
          <h2 className="font-display text-3xl tracking-wider mb-8">Recommended For You</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {related.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </div>
      )}

      <SizeGuide open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />

      {imageViewerOpen && product.images?.[activeImg]?.url && (
        <div className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close image viewer"
            onClick={() => setImageViewerOpen(false)}
            className="absolute top-6 right-6 w-11 h-11 border border-white/25 bg-sym-void flex items-center justify-center text-sym-ink hover:border-sym-crimson"
          >
            <TbX size={22} />
          </button>

          {product.images.length > 1 && (
            <button
              type="button"
              aria-label="Previous image"
              onClick={() => setActiveImg((prev) => (prev === 0 ? product.images.length - 1 : prev - 1))}
              className="absolute left-6 w-11 h-11 border border-white/25 bg-sym-void text-sym-ink hover:border-sym-forest text-xl"
            >
              ‹
            </button>
          )}

          <img
            src={product.images[activeImg].url}
            alt={product.name}
            className="max-w-[90vw] max-h-[88vh] object-contain bg-sym-ink border border-white/20 p-4"
          />

          {product.images.length > 1 && (
            <button
              type="button"
              aria-label="Next image"
              onClick={() => setActiveImg((prev) => (prev === product.images.length - 1 ? 0 : prev + 1))}
              className="absolute right-6 w-11 h-11 border border-white/25 bg-sym-void text-sym-ink hover:border-sym-forest text-xl"
            >
              ›
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default Product;
