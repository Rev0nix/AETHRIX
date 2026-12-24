import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Topbar from '../components/Topbar';
import { adminService } from '../services/adminService';

const OrderDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [status, setStatus] = useState('');
  const [courier, setCourier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getOrderById(id)
      .then((data) => {
        setOrder(data);
        setStatus(data.status);
        setCourier(data.courier || '');
        setTrackingNumber(data.trackingNumber || '');
      })
      .catch((err) => {
        console.error(err);
        setError(err.message || 'Failed to load order.');
      });
  }, [id]);

  if (error) return <div className="p-8 font-mono text-sm text-sym-crimson">{error}</div>;
  if (!order) return <div className="p-8 font-mono text-xs uppercase text-sym-muted">Loading...</div>;

  const updateOrderStatus = async () => {
    try {
      const updated = await adminService.updateOrderStatus(id, {
        status,
        courier,
        trackingNumber,
      });
      setOrder(updated);
      setStatus(updated.status);
      setCourier(updated.courier || '');
      setTrackingNumber(updated.trackingNumber || '');
      alert('Order updated successfully!');
    } catch (err) {
      console.error(err);
      alert(err.message || 'Failed to update order.');
    }
  };

  const addr = order.shippingAddress || {};

  return (
    <div>
      <Topbar title={`Order ${order.orderNumber}`} subtitle="Order Record" />

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left */}
        <div className="lg:col-span-2 space-y-6">
          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4 pb-3 border-b border-white/10">
              Customer
            </h2>
            <p className="font-semibold text-sym-ink">{order.user?.name || addr.fullName || 'Customer'}</p>
            <p className="font-mono text-xs text-sym-muted mt-1">{order.user?.email || '—'}</p>

            <div className="flex flex-wrap gap-3 mt-5">
              {order.user?.email && (
                <a href={`mailto:${order.user.email}`} className="btn-primary py-2 px-4">
                  Email
                </a>
              )}
              {addr.phone && (
                <a href={`tel:${addr.phone}`} className="btn-outline py-2 px-4">
                  Call
                </a>
              )}
            </div>
          </div>

          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4 pb-3 border-b border-white/10">
              Shipping Address
            </h2>
            <div className="text-sm text-sym-muted space-y-1">
              <p className="font-semibold text-sym-ink">{addr.fullName || '—'}</p>
              {addr.phone && <p>{addr.phone}</p>}
              {addr.line1 && <p>{addr.line1}</p>}
              {addr.line2 && <p>{addr.line2}</p>}
              <p>{[addr.city, addr.state].filter(Boolean).join(', ')}</p>
              {addr.pincode && <p className="font-mono">PIN: {addr.pincode}</p>}
              {addr.country && <p>{addr.country}</p>}
            </div>
          </div>

          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4 pb-3 border-b border-white/10">
              Products
            </h2>
            <div className="space-y-3">
              {(order.orderItems || order.items || []).map((item, idx) => (
                <div
                  key={`${item.product || item._id}-${idx}`}
                  className="flex items-center gap-4 border border-white/10 bg-sym-charcoal p-4"
                >
                  <img
                    src={item.image || 'https://placehold.co/80x80/171717/f2f1ec?text=AX'}
                    alt={item.name}
                    className="w-16 h-16 bg-sym-ink border border-white/15 object-contain p-1 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sym-ink truncate">{item.name}</h3>
                    <p className="font-mono text-xs text-sym-muted mt-1">Qty: {item.qty}</p>
                    {item.size && <p className="font-mono text-xs text-sym-muted">Size: {item.size}</p>}
                    {item.color && <p className="font-mono text-xs text-sym-muted">Color: {item.color}</p>}
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <div className="font-bold text-[#7cc09e]">₹{item.price}</div>
                    <div className="text-sym-dim text-xs">
                      ₹{(item.price || 0) * (item.qty || 0)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right */}
        <div className="space-y-6">
          <div className="sym-panel-gloss sym-corner-marks p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-5 pb-3 border-b border-white/10">
              Order Control
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-sym-muted">Order No</span>
                <span className="font-mono font-bold">{order.orderNumber}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-sym-muted">Status</span>
                <span className={`sym-badge ${order.status === 'cancelled' ? 'sym-badge-crimson' : 'sym-badge-forest'}`}>
                  {order.status.replaceAll('_', ' ')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-sym-muted">Payment</span>
                <span
                  className={`font-mono text-xs uppercase ${
                    (order.paymentStatus || (order.isPaid ? 'paid' : 'pending')) === 'paid'
                      ? 'text-[#7cc09e]'
                      : 'text-sym-crimson'
                  }`}
                >
                  {(order.paymentStatus || (order.isPaid ? 'paid' : 'pending')).replaceAll('_', ' ')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-sym-muted">Method</span>
                <span className="font-mono uppercase text-xs">{order.paymentMethod}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-sym-muted">Ordered</span>
                <span className="font-mono text-xs">{new Date(order.createdAt).toLocaleDateString('en-IN')}</span>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/10">
              <label className="sym-label" htmlFor="order-status-select">Update Status</label>
              <select
                id="order-status-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="sym-select"
              >
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="packed">Packed</option>
                <option value="shipped">Shipped</option>
                <option value="out_for_delivery">Out for Delivery</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <input
              placeholder="Courier Name"
              aria-label="Courier name"
              value={courier}
              onChange={(event) => setCourier(event.target.value)}
              className="sym-input mt-3"
            />
            <input
              placeholder="Tracking Number"
              aria-label="Tracking number"
              value={trackingNumber}
              onChange={(event) => setTrackingNumber(event.target.value)}
              className="sym-input mt-3 font-mono"
            />

            <button type="button" onClick={updateOrderStatus} className="btn-primary mt-5 w-full">
              Save Status & Tracking
            </button>
          </div>

          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4 pb-3 border-b border-white/10">
              Summary
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-sym-muted">Items</span>
                <span className="font-mono">₹{Number(order.itemsPrice || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sym-muted">Shipping</span>
                <span className="font-mono">₹{Number(order.shippingPrice || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sym-muted">Discount</span>
                <span className="font-mono">-₹{Number(order.discountAmount || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sym-muted">Tax</span>
                <span className="font-mono">₹{Number(order.taxPrice || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between border-t border-white/20 pt-3 mt-2 font-mono font-bold text-lg text-[#7cc09e]">
                <span>Total</span>
                <span>₹{Number(order.totalPrice || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4 pb-3 border-b border-white/10">
              Tracking
            </h2>
            <div className="space-y-3 text-sm">
              {(order.trackingSteps || []).map((step) => (
                <div key={step.label} className="flex justify-between items-center gap-2">
                  <span className={step.completed ? 'text-sym-ink font-semibold' : 'text-sym-dim'}>
                    {step.completed ? '■' : '□'} {step.label}
                  </span>
                  <span className="font-mono text-[10px] text-sym-muted">
                    {step.completedAt ? new Date(step.completedAt).toLocaleDateString('en-IN') : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => navigate(`/invoice/${order._id}`)}
              className="btn-primary w-full"
            >
              Print Invoice
            </button>
            {order.user?.email && (
              <a href={`mailto:${order.user.email}`} className="btn-outline w-full text-center">
                Send Email
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetails;
