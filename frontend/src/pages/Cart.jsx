import { Link } from 'react-router-dom';
import { TbMinus, TbPlus, TbShoppingBag } from 'react-icons/tb';
import { useCart } from '../hooks/useCart';

const Cart = () => {
  const { cart, removeFromCart, updateQty, itemsPrice, shippingPrice, totalPrice, discount } = useCart();

  if (cart.length === 0) {
    return (
      <div className="text-center py-32 px-6">
        <TbShoppingBag className="text-6xl mx-auto mb-6 text-sym-dim" />
        <h1 className="font-display text-4xl tracking-[0.12em] mb-4">Your Bag Is Empty</h1>
        <p className="text-sm text-sym-muted mb-8">Add items from the catalog to begin checkout.</p>
        <Link to="/shop" className="btn-primary">
          Start Shopping →
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <div className="eyebrow mb-2">Review Your Order</div>
      <h1 className="section-title mb-10">Shopping Bag</h1>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-10">
        <div className="sym-panel divide-y divide-white/10">
          {cart.map((item) => (
            <div key={item.key} className="flex gap-4 sm:gap-6 p-5 sm:p-6">
              <div className="w-[84px] h-[104px] bg-sym-ink border border-white/15 shrink-0 overflow-hidden">
                {item.image && (
                  <img src={item.image} alt={item.name} className="w-full h-full object-contain p-1.5" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-heading font-semibold text-sym-ink">{item.name}</div>
                <p className="font-mono text-[#7cc09e] font-bold mt-1.5">
                  ₹{Number(item.price || 0).toLocaleString('en-IN')}
                </p>
                {item.size && (
                  <div className="font-mono text-[11px] uppercase text-sym-muted mt-1">Size: {item.size}</div>
                )}
                <div className="flex items-center gap-4 mt-4 flex-wrap">
                  <div className="flex items-center border border-white/25 bg-sym-charcoal">
                    <button
                      type="button"
                      onClick={() => updateQty(item.key, item.qty - 1)}
                      aria-label="Decrease quantity"
                      className="w-8 h-8 flex items-center justify-center hover:bg-sym-forest/40"
                    >
                      <TbMinus size={13} />
                    </button>
                    <span className="w-9 text-center font-mono text-sm font-bold">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.key, item.qty + 1)}
                      aria-label="Increase quantity"
                      className="w-8 h-8 flex items-center justify-center hover:bg-sym-forest/40"
                    >
                      <TbPlus size={13} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.key)}
                    className="font-mono text-[10px] text-sym-muted hover:text-sym-crimson uppercase tracking-[0.16em]"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="font-mono font-bold text-sym-ink shrink-0">
                ₹{(item.price * item.qty).toLocaleString('en-IN')}
              </div>
            </div>
          ))}
        </div>

        <div className="sym-panel-gloss sym-corner-marks p-7 h-fit">
          <div className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#7cc09e] font-bold mb-5 pb-3 border-b border-white/15">
            Order Summary
          </div>
          <Row label="Subtotal" value={`₹${itemsPrice.toLocaleString('en-IN')}`} />
          <Row label="Shipping" value={shippingPrice === 0 ? 'Free' : `₹${shippingPrice}`} />
          {discount > 0 && <Row label="Discount" value={`−₹${discount.toLocaleString('en-IN')}`} />}
          <Row label="Total" value={`₹${totalPrice.toLocaleString('en-IN')}`} bold />
          <Link to="/checkout" className="btn-primary w-full mt-6">
            Checkout →
          </Link>
          <Link to="/shop" className="btn-outline w-full mt-3">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
};

const Row = ({ label, value, bold }) => (
  <div
    className={`flex justify-between py-2.5 ${
      bold
        ? 'border-t border-white/20 mt-2 pt-4 font-mono font-bold text-base text-sym-ink'
        : 'text-sm text-sym-muted border-b border-white/5'
    }`}
  >
    <span>{label}</span>
    <span className={bold ? 'text-[#7cc09e]' : 'font-mono'}>{value}</span>
  </div>
);

export default Cart;
