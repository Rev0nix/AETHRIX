import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { orderService } from '../services/orderService';
import OrderTrackingTimeline from '../components/OrderTracking/OrderTrackingTimeline';

const TrackOrder = () => {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e) => {
    e?.preventDefault();
    if (!orderNumber.trim()) return;
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const data = await orderService.track(orderNumber.trim());
      setOrder(data);
    } catch (err) {
      setError(err.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchParams.get('order')) handleTrack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20">
      <div className="text-center mb-10">
        <div className="eyebrow mb-3">Order Status</div>
        <h1 className="section-title">Track Order</h1>
      </div>

      <form onSubmit={handleTrack} className="flex flex-col sm:flex-row gap-3 mb-10">
        <input
          value={orderNumber}
          aria-label="Order number"
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="AX2026-1A2B3C"
          className="sym-input font-mono uppercase"
        />
        <button type="submit" disabled={loading} className="btn-primary shrink-0">
          {loading ? 'Tracking...' : 'Track →'}
        </button>
      </form>

      {error && <p className="text-center text-sym-crimson font-mono text-xs mb-8">{error}</p>}

      {order && (
        <div className="sym-panel-gloss sym-corner-marks p-7 sm:p-8">
          <div className="flex justify-between items-start gap-4 mb-8 pb-5 border-b border-white/15">
            <div>
              <div className="font-mono text-xl font-bold text-sym-ink">{order.orderNumber}</div>
              <div className="font-mono text-[11px] text-sym-muted mt-1">
                Placed {new Date(order.createdAt).toLocaleDateString('en-IN')}
              </div>
              {(order.courier || order.trackingNumber) && (
                <div className="font-mono text-[11px] text-[#7cc09e] mt-1">
                  {order.courier ? `${order.courier} · ` : ''}{order.trackingNumber || ''}
                </div>
              )}
            </div>
            <div className="font-mono text-lg font-bold text-[#7cc09e]">
              ₹{Number(order.totalPrice || 0).toLocaleString('en-IN')}
            </div>
          </div>
          <OrderTrackingTimeline steps={order.trackingSteps} />
        </div>
      )}
    </div>
  );
};

export default TrackOrder;
