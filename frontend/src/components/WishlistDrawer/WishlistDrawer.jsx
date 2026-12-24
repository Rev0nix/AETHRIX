import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { TbX, TbHeart } from 'react-icons/tb';
import { useWishlist } from '../../hooks/useWishlist';
import { useCart } from '../../hooks/useCart';

const WishlistDrawer = ({ open, onClose }) => {
  const { wishlist, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();

  const items = wishlist.filter((entry) => entry?.product || entry?.name);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 z-[199]"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-[420px] bg-sym-void border-l-2 border-sym-crimson z-[200] flex flex-col"
          >
            <div className="flex items-center justify-between p-6 border-b border-white/15 bg-sym-charcoal">
              <span className="font-display text-2xl tracking-[0.2em] text-sym-ink">WISHLIST</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close wishlist"
                className="w-9 h-9 border border-white/20 flex items-center justify-center text-sym-ink hover:border-sym-crimson"
              >
                <TbX />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {items.length === 0 ? (
                <div className="text-center py-16 text-sym-muted">
                  <TbHeart className="text-5xl mx-auto mb-4 opacity-40" />
                  <p className="font-mono text-xs tracking-wider uppercase">Nothing wishlisted yet</p>
                </div>
              ) : (
                items.map((entry) => {
                  const p = entry.product || entry;
                  return (
                    <div key={p._id} className="flex gap-4 py-4 border-b border-white/10 items-center">
                      <Link
                        to={`/product/${p.slug || p._id}`}
                        onClick={onClose}
                        className="w-[60px] h-[75px] bg-sym-ink shrink-0 border border-white/15 overflow-hidden"
                      >
                        {p.images?.[0]?.url && (
                          <img src={p.images[0].url} alt={p.name} className="w-full h-full object-contain p-1" />
                        )}
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link
                          to={`/product/${p.slug || p._id}`}
                          onClick={onClose}
                          className="text-xs font-semibold uppercase tracking-wide block mb-1 truncate hover:text-[#7cc09e]"
                        >
                          {p.name}
                        </Link>
                        <div className="font-mono text-sm font-bold text-[#7cc09e]">
                          ₹{Number(p.price || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => addToCart(p)}
                          className="font-mono text-[10px] font-bold bg-sym-forest hover:bg-sym-forest-bright border border-white/20 px-3 py-1.5 uppercase tracking-wider text-sym-ink"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleWishlist(p)}
                          className="font-mono text-[10px] text-sym-muted hover:text-sym-crimson uppercase tracking-wider"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default WishlistDrawer;
