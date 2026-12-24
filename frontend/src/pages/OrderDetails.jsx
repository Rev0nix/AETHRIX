import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { orderService } from '../services/orderService';
import { downloadInvoice } from '../utils/invoiceGenerator';
import OrderTrackingTimeline from '../components/OrderTracking/OrderTrackingTimeline';
import Loader from '../components/Loader/Loader';

const statusBadge = (status) => {
  if (status === 'delivered' || status === 'confirmed') return 'sym-badge-forest';
  if (status === 'cancelled') return 'sym-badge-crimson';
  if (['packed', 'shipped', 'out_for_delivery'].includes(status)) return 'sym-badge-amber';
  return 'sym-badge-neutral';
};

const getStatusMessage = (status) =>
  ({
    pending: 'Your order has been received.',
    confirmed: 'Your order has been confirmed.',
    packed: 'Your order has been packed.',
    shipped: 'Your package has been shipped.',
    out_for_delivery: 'Your package is out for delivery.',
    delivered: 'Your order has been delivered.',
    cancelled: 'This order has been cancelled.',
  }[status] || '');

const OrderDetails = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    setCancelling(true);
    try {
      const updated = await orderService.cancelOrder(order._id);
      setOrder(updated);
      alert('Order cancelled successfully.');
    } catch (err) {
      console.error('Cancel order failed:', err);
      alert(err?.message || 'Unable to cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    const loadOrder = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await orderService.getById(id);
        setOrder(data);
      } catch (err) {
        console.error(err);
        setError(err?.message || 'Could not load order details.');
      } finally {
        setLoading(false);
      }
    };
    loadOrder();
  }, [id]);

  if (loading) return <Loader />;

  if (error || !order) {
    return (
      <div className="max-w-xl mx-auto py-24 px-6 text-center">
        <p className="text-sym-crimson mb-6 font-mono text-sm">{error || 'Order not found.'}</p>
        <Link to="/orders" className="btn-primary">Back to Orders</Link>
      </div>
    );
  }

  const addr = order.shippingAddress || {};

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <div className="eyebrow mb-2">Order Record</div>
      <h1 className="section-title mb-8">#{order.orderNumber}</h1>

      <div className="grid lg:grid-cols-[1fr_340px] gap-8">
        <div className="space-y-6">
          <div className="sym-panel-gloss sym-corner-marks p-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
              <div>
                <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold">Status</h2>
                <p className="text-sym-ink mt-2 text-sm">{getStatusMessage(order.status)}</p>
                <div className="mt-4 font-mono text-xs text-sym-muted space-y-1.5">
                  <p>Order Date: {new Date(order.createdAt).toLocaleDateString('en-IN')}</p>
                  <p>Payment: {(order.paymentStatus || (order.isPaid ? 'paid' : 'pending')).replaceAll('_', ' ')}</p>
                  {order.courier && <p>Courier: {order.courier}</p>}
                  {order.trackingNumber && <p>Tracking No: {order.trackingNumber}</p>}
                  {order.estimatedDelivery && (
                    <p className="text-[#7cc09e]">
                      Estimated Delivery: {new Date(order.estimatedDelivery).toLocaleDateString('en-IN')}
                    </p>
                  )}
                </div>
              </div>
              <span className={`sym-badge self-start ${statusBadge(order.status)}`}>
                {order.status.replaceAll('_', ' ')}
              </span>
            </div>
          </div>

          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-5 pb-3 border-b border-white/10">
              Products
            </h2>
            {(order.items || []).map((item, idx) => (
              <div
                key={`${item.product}-${item.size || ''}-${item.color || ''}-${idx}`}
                className="flex items-center justify-between gap-4 border-b border-white/10 py-4 last:border-b-0"
              >
                <div className="flex gap-4 min-w-0">
                  <Link to={`/product/${item.product}`} className="w-20 h-20 bg-sym-ink border border-white/15 shrink-0 overflow-hidden">
                    {item.image ? (
                      <img src={item.image} alt={item.name} className="w-full h-full object-contain p-1" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-mono text-xs text-neutral-500">AX</div>
                    )}
                  </Link>
                  <div className="min-w-0">
                    <Link to={`/product/${item.product}`} className="font-semibold hover:text-[#7cc09e] block truncate">
                      {item.name}
                    </Link>
                    <p className="font-mono text-xs text-sym-muted mt-1">Qty: {item.qty}</p>
                    {item.size && <p className="font-mono text-xs text-sym-muted">Size: {item.size}</p>}
                    {item.color && <p className="font-mono text-xs text-sym-muted">Color: {item.color}</p>}
                  </div>
                </div>
                <div className="font-mono text-[#7cc09e] text-lg font-bold shrink-0">
                  ₹{Number(item.price || 0).toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>

          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-5 pb-3 border-b border-white/10">
              Order Timeline
            </h2>
            <OrderTrackingTimeline steps={order.trackingSteps || []} />
          </div>
        </div>

        <div className="space-y-6">
          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4 pb-3 border-b border-white/10">
              Shipping Address
            </h2>
            <div className="text-sm text-sym-muted space-y-1">
              <p className="font-semibold text-sym-ink">{addr.fullName}</p>
              {addr.phone && <p>{addr.phone}</p>}
              {addr.line1 && <p>{addr.line1}</p>}
              {addr.line2 && <p>{addr.line2}</p>}
              <p>{[addr.city, addr.state].filter(Boolean).join(', ')}</p>
              {addr.pincode && <p>{addr.pincode}</p>}
              {addr.country && <p>{addr.country}</p>}
            </div>
          </div>

          <div className="sym-panel p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4 pb-3 border-b border-white/10">
              Payment Summary
            </h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-sym-muted">Method</span>
                <span className="font-mono uppercase">{order.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sym-muted">Status</span>
                <span className="font-mono capitalize">{(order.paymentStatus || (order.isPaid ? 'paid' : 'pending')).replaceAll('_', ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sym-muted">Subtotal</span>
                <span className="font-mono">₹{Number(order.itemsPrice || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sym-muted">Shipping</span>
                <span className="font-mono">₹{Number(order.shippingPrice || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sym-muted">Discount</span>
                <span className="font-mono">₹{Number(order.discountAmount || 0).toLocaleString('en-IN')}</span>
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

          <div className="flex flex-col gap-3">
            <button type="button" onClick={() => downloadInvoice(order)} className="btn-primary w-full">
              Download Invoice
            </button>
            <Link to="/shop" className="btn-outline w-full">Buy Again</Link>
            {['pending', 'confirmed', 'packed'].includes(order.status) && (
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancel}
                className="sym-btn-crimson w-full"
              >
                {cancelling ? 'Cancelling...' : 'Cancel Order'}
              </button>
            )}
            <Link to="/orders" className="btn-outline w-full">Back to Orders</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetails;
