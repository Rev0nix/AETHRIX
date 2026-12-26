import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import { orderService, couponService } from '../services/orderService';
import IndianPhoneInput from '../components/ui/IndianPhoneInput/IndianPhoneInput';
import LocationSelectors from '../components/ui/LocationSelectors/LocationSelectors';
import { resolveSavedAddressPhone, validateIndianPhone } from '../utils/phoneHelpers';
import { resolveLegacyAddressLocation, validateLocationSelection } from '../utils/locationHelpers';

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const Checkout = () => {
  const { cart, itemsPrice, shippingPrice, totalPrice, discount, couponCode, applyCoupon, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: '',
    state: '',
    district: '',
    city: '',
    pincode: '',
  });
  const [phoneError, setPhoneError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [locationManual, setLocationManual] = useState(false);
  const [locationNote, setLocationNote] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [processing, setProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('razorpay');

  const fillFromAddress = (addr) => {
    if (!addr) return;
    const parts = (addr.fullName || '').trim().split(/\s+/);
    const resolved = resolveLegacyAddressLocation(addr);
    setPhoneError('');
    setLocationError('');
    setLocationManual(resolved.manual);
    setLocationNote(resolved.note);
    setForm((prev) => ({
      ...prev,
      firstName: parts[0] || '',
      lastName: parts.slice(1).join(' '),
      email: user?.email || prev.email,
      phone: resolveSavedAddressPhone(addr),
      address: [addr.line1, addr.line2].filter(Boolean).join(', '),
      state: resolved.state,
      district: resolved.district,
      city: resolved.city,
      pincode: addr.pincode || '',
    }));
  };

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      email: prev.email || user.email || '',
      phone: prev.phone || user.phone || '',
    }));
    const defaultAddr = user.addresses?.find((a) => a.isDefault) || user.addresses?.[0];
    if (defaultAddr && !form.address) {
      fillFromAddress(defaultAddr);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleApplyCoupon = async () => {
    if (!coupon.trim()) return;
    try {
      const res = await couponService.validate(coupon.trim(), itemsPrice);
      applyCoupon(res.code, res.discount);
      setCouponMsg(`✓ ${res.code} applied — saved ₹${res.discount}`);
    } catch (err) {
      setCouponMsg(err.message || 'Invalid coupon');
    }
  };

  const buildShippingAddress = () => ({
    fullName: `${form.firstName} ${form.lastName}`.trim(),
    phone: form.phone,
    line1: form.address,
    city: form.city,
    state: form.state,
    pincode: form.pincode,
    country: 'India',
  });

  const buildItems = () =>
    cart.map((i) => ({ product: i.product, name: i.name, image: i.image, price: i.price, qty: i.qty, size: i.size, color: i.color }));

  const placeCodOrder = async () => {
    const order = await orderService.createOrder({
      items: buildItems(),
      shippingAddress: buildShippingAddress(),
      paymentMethod: 'cod',
      couponCode,
    });
    clearCart();
    navigate(`/order-success?order=${order.orderNumber}`, { state: { order } });
  };

  const placeRazorpayOrder = async () => {
    const ok = await loadRazorpayScript();
    if (!ok) {
      alert('Razorpay SDK failed to load. Check your connection.');
      setProcessing(false);
      return;
    }

    const { data: rzpOrder, key } = await orderService.createRazorpayOrder({
      items: buildItems(),
      couponCode,
    });

    const options = {
      key: key || import.meta.env.VITE_RAZORPAY_KEY_ID,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      name: 'AETHRIX',
      description: 'Order Payment',
      order_id: rzpOrder.id,
      handler: async (response) => {
        try {
          const order = await orderService.createOrder({
            items: buildItems(),
            shippingAddress: buildShippingAddress(),
            paymentMethod: 'razorpay',
            couponCode,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
          clearCart();
          navigate(`/order-success?order=${order.orderNumber}`, { state: { order } });
        } catch (err) {
          alert(err.message || 'Order creation failed after payment');
        } finally {
          setProcessing(false);
        }
      },
      modal: {
        ondismiss: () => setProcessing(false),
      },
      prefill: { name: `${form.firstName} ${form.lastName}`, email: form.email, contact: form.phone },
      theme: { color: '#2D493B' },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (resp) => {
      alert(resp?.error?.description || 'Payment failed. Please try again.');
      setProcessing(false);
    });
    rzp.open();
  };

  const handlePay = async (e) => {
    e.preventDefault();
    setPhoneError('');
    setLocationError('');

    const phoneCheck = validateIndianPhone(form.phone, { required: true });
    if (!phoneCheck.valid) {
      setPhoneError(phoneCheck.error);
      return;
    }

    const locCheck = validateLocationSelection({
      state: form.state,
      district: form.district,
      city: form.city,
      manual: locationManual,
    });
    if (!locCheck.valid) {
      setLocationError(locCheck.error);
      return;
    }

    setProcessing(true);
    try {
      if (paymentMethod === 'cod') {
        await placeCodOrder();
        setProcessing(false);
      } else {
        await placeRazorpayOrder();
      }
    } catch (err) {
      alert(err.message || 'Something went wrong');
      setProcessing(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="text-center py-32 text-sym-muted">
        Your cart is empty. <Link to="/shop" className="text-[#7cc09e] underline">Go shopping</Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-12 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10">
      <form onSubmit={handlePay}>
        <div className="eyebrow mb-2">Secure Checkout</div>
        <h1 className="section-title mb-6">Checkout</h1>

        <div className="flex items-center gap-2 sm:gap-3 mb-10 font-mono text-[10px] uppercase tracking-[0.16em]">
          <span className="sym-badge sym-badge-forest">01 / Cart</span>
          <span className="text-sym-dim">→</span>
          <span className="sym-badge sym-badge-crimson">02 / Checkout</span>
          <span className="text-sym-dim">→</span>
          <span className="sym-badge sym-badge-neutral">03 / Done</span>
        </div>

        {user?.addresses?.length > 0 && (
          <div className="mb-8">
            <div className="sym-label mb-3">Saved Addresses</div>
            <div className="flex flex-wrap gap-2">
              {user.addresses.map((addr, idx) => (
                <button
                  key={addr.id || addr._id || idx}
                  type="button"
                  onClick={() => fillFromAddress(addr)}
                  className="text-xs border border-white/20 bg-sym-void hover:border-sym-forest px-3.5 py-2 text-left transition-colors"
                >
                  <span className="font-mono uppercase text-[#7cc09e] font-bold">{addr.label || 'Home'}</span>: {addr.city}, {addr.pincode}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="font-mono text-[11px] tracking-[0.22em] uppercase text-[#7cc09e] font-bold mb-5 pb-2 border-b border-white/15">
          Shipping Information
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <Input label="First Name" name="firstName" value={form.firstName} onChange={handleChange} required />
          <Input label="Last Name" name="lastName" value={form.lastName} onChange={handleChange} required />
        </div>
        <Input label="Email" name="email" type="email" value={form.email} onChange={handleChange} required />
        <IndianPhoneInput
          id="checkout-phone"
          name="phone"
          label="Mobile Number"
          required
          value={form.phone}
          onChange={(phone) => {
            setPhoneError('');
            setForm((f) => ({ ...f, phone }));
          }}
          error={phoneError}
        />
        <Input label="Address" name="address" value={form.address} onChange={handleChange} required />
        <LocationSelectors
          idPrefix="checkout"
          state={form.state}
          district={form.district}
          city={form.city}
          manual={locationManual}
          manualNote={locationNote}
          error={locationError}
          required
          onChange={({ state, district, city, manual }) => {
            setLocationError('');
            const nextManual = Boolean(manual);
            setLocationManual(nextManual);
            if (!nextManual || (state !== form.state || city !== form.city)) {
              setLocationNote('');
            }
            setForm((f) => ({ ...f, state, district, city }));
          }}
        />
        <div className="max-w-[220px]">
          <Input label="Pincode" name="pincode" value={form.pincode} onChange={handleChange} required />
        </div>

        <div className="font-mono text-[11px] tracking-[0.22em] uppercase text-[#7cc09e] font-bold mt-8 mb-4 pb-2 border-b border-white/15">
          Payment Method
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
          <button
            type="button"
            onClick={() => setPaymentMethod('razorpay')}
            className={`border p-4 text-left text-sm transition-colors ${
              paymentMethod === 'razorpay'
                ? 'border-sym-crimson bg-sym-forest/25 shadow-[3px_3px_0_#2D493B]'
                : 'border-white/15 bg-sym-void hover:border-white/35'
            }`}
          >
            <div className="font-mono text-xs font-bold uppercase tracking-wider">Razorpay</div>
            <div className="text-xs text-sym-muted mt-1">UPI · Cards · Net Banking · Wallets</div>
          </button>
          <button
            type="button"
            onClick={() => setPaymentMethod('cod')}
            className={`border p-4 text-left text-sm transition-colors ${
              paymentMethod === 'cod'
                ? 'border-sym-crimson bg-sym-forest/25 shadow-[3px_3px_0_#2D493B]'
                : 'border-white/15 bg-sym-void hover:border-white/35'
            }`}
          >
            <div className="font-mono text-xs font-bold uppercase tracking-wider">Cash on Delivery</div>
            <div className="text-xs text-sym-muted mt-1">Pay when it arrives</div>
          </button>
        </div>

        <button type="submit" disabled={processing} className="btn-primary w-full">
          {processing ? 'Processing...' : paymentMethod === 'cod' ? 'Place Order →' : 'Pay Now with Razorpay →'}
        </button>
        <p className="text-center font-mono text-[10px] uppercase tracking-[0.14em] text-sym-dim mt-4">
          Payments verified server-side via Razorpay.
        </p>
      </form>

      <div className="sym-panel-gloss sym-corner-marks p-7 h-fit sticky top-24">
        <div className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#7cc09e] font-bold mb-5 pb-3 border-b border-white/15">
          Order Summary
        </div>
        {cart.map((item) => (
          <div key={item.key} className="flex justify-between gap-3 text-sm py-2.5 border-b border-white/5">
            <span className="text-sym-muted truncate">
              {item.name} {item.size && `(${item.size})`} ×{item.qty}
            </span>
            <span className="font-mono font-semibold shrink-0">
              ₹{(item.price * item.qty).toLocaleString('en-IN')}
            </span>
          </div>
        ))}

        <div className="flex mt-5 mb-2">
          <input
            value={coupon}
            aria-label="Coupon code"
            onChange={(e) => setCoupon(e.target.value)}
            placeholder="COUPON CODE"
            className="sym-input font-mono text-xs uppercase border-r-0"
          />
          <button
            type="button"
            onClick={handleApplyCoupon}
            className="bg-sym-forest hover:bg-sym-forest-bright border border-white/20 px-4 font-mono text-[10px] font-bold uppercase tracking-wider text-sym-ink shrink-0"
          >
            Apply
          </button>
        </div>
        {couponMsg && <p className="font-mono text-[11px] text-[#7cc09e] mb-3">{couponMsg}</p>}

        <Row label="Subtotal" value={`₹${itemsPrice.toLocaleString('en-IN')}`} />
        <Row label="Shipping" value={shippingPrice === 0 ? 'Free' : `₹${shippingPrice}`} />
        {discount > 0 && <Row label="Discount" value={`−₹${discount.toLocaleString('en-IN')}`} />}
        <Row label="Total" value={`₹${totalPrice.toLocaleString('en-IN')}`} bold />
      </div>
    </div>
  );
};

const Input = ({ label, ...props }) => (
  <div className="mb-4">
    <label className="sym-label">{label}</label>
    <input {...props} className="sym-input" />
  </div>
);

const Row = ({ label, value, bold }) => (
  <div
    className={`flex justify-between py-2 ${
      bold ? 'border-t border-white/20 mt-2 pt-4 font-mono font-bold text-base' : 'text-sm text-sym-muted'
    }`}
  >
    <span>{label}</span>
    <span className={bold ? 'text-[#7cc09e]' : 'font-mono'}>{value}</span>
  </div>
);

export default Checkout;
