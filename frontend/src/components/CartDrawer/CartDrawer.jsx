import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { TbX, TbMinus, TbPlus, TbShoppingBag } from 'react-icons/tb';
import { useCart } from '../../hooks/useCart';

const CartDrawer = ({ open, onClose }) => {
  const { cart, removeFromCart, updateQty, itemsPrice } = useCart();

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
            className="fixed top-0 right-0 bottom-0 w-full max-w-[420px] bg-sym-void border-l-2 border-sym-forest z-[200] flex flex-col"
          >
            <div className="flex items-center justify-between p-6 border-b border-white/15 bg-sym-charcoal">
              <span className="font-display text-2xl tracking-[0.2em] text-sym-ink">YOUR BAG</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close bag"
                className="w-9 h-9 border border-white/20 flex items-center justify-center text-sym-ink hover:border-sym-crimson"
              >
                <TbX />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {cart.length === 0 ? (
                <div className="text-center py-16 text-sym-muted">
                  <TbShoppingBag className="text-5xl mx-auto mb-4 opacity-40" />
                  <p className="font-mono text-xs tracking-wider uppercase">Your bag is empty</p>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.key} className="flex gap-4 py-4 border-b border-white/10">
                    <div className="w-[72px] h-[88px] bg-sym-ink shrink-0 border border-white/15 overflow-hidden">
                      {item.image && (
                        <img src={item.image} alt={item.name} className="w-full h-full object-contain p-1" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs uppercase font-semibold tracking-wide mb-1 truncate">{item.name}</div>
                      {item.size && <div className="font-mono text-[10px] text-sym-muted mb-2">Size: {item.size}</div>}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center border border-white/20 bg-sym-charcoal">
                          <button
                            type="button"
                            onClick={() => updateQty(item.key, item.qty - 1)}
                            aria-label="Decrease quantity"
                            className="w-7 h-7 flex items-center justify-center text-sym-ink hover:bg-sym-forest/40"
                          >
                            <TbMinus size={12} />
                          </button>
                          <span className="font-mono text-xs w-6 text-center">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.key, item.qty + 1)}
                            aria-label="Increase quantity"
                            className="w-7 h-7 flex items-center justify-center text-sym-ink hover:bg-sym-forest/40"
                          >
                            <TbPlus size={12} />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-bold text-[#7cc09e]">
                          ₹{(item.price * item.qty).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        className="font-mono text-[10px] uppercase tracking-wider text-sym-muted hover:text-sym-crimson mt-2"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t border-white/15 bg-sym-charcoal">
                <div className="flex justify-between font-mono text-sm font-bold mb-4">
                  <span className="uppercase tracking-wider">Subtotal</span>
                  <span className="text-[#7cc09e]">₹{itemsPrice.toLocaleString('en-IN')}</span>
                </div>
                <Link to="/checkout" onClick={onClose} className="btn-primary w-full text-center">
                  Proceed to Checkout →
                </Link>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default CartDrawer;
