import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { orderService } from '../services/orderService';
import Loader from '../components/Loader/Loader';
import { TbShoppingBag, TbSearch, TbRefresh } from 'react-icons/tb';
import { downloadInvoice } from '../utils/invoiceGenerator';

const statusBadgeClass = (status) => {
  switch (status) {
    case 'delivered':
    case 'confirmed':
      return 'sym-badge-forest';
    case 'cancelled':
      return 'sym-badge-crimson';
    case 'packed':
    case 'shipped':
    case 'out_for_delivery':
      return 'sym-badge-amber';
    default:
      return 'sym-badge-neutral';
  }
};

const MyOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const loadOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await orderService.getMyOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load orders:', err);
      setError(err?.message || 'Unable to load your orders. Please try again.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const filteredOrders = Array.isArray(orders)
    ? orders.filter((order) =>
        (order.orderNumber || '').toLowerCase().includes(search.toLowerCase())
      )
    : [];

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-28 text-center">
        <Loader />
        <p className="font-mono text-xs text-sym-muted mt-4 tracking-wider uppercase">
          Loading your orders...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto px-6 py-28 text-center">
        <div className="sym-panel-crimson p-8">
          <p className="text-sym-ink mb-6 text-sm">{error}</p>
          <button onClick={loadOrders} className="btn-primary inline-flex items-center gap-2">
            <TbRefresh />
            <span>Try Again</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <div className="eyebrow mb-2">Purchase History</div>
      <h1 className="section-title mb-8">My Orders</h1>

      {orders.length > 0 && (
        <div className="relative w-full lg:w-96 mb-8">
          <TbSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sym-muted" size={18} />
          <input
            type="text"
            aria-label="Search order ID"
            placeholder="SEARCH ORDER ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sym-input pl-10 pr-8 font-mono text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-sym-muted hover:text-sym-ink"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="sym-panel p-12 text-center max-w-xl mx-auto">
          <TbShoppingBag className="text-6xl text-sym-dim mx-auto mb-4" />
          <h2 className="font-display text-3xl tracking-wider mb-2">No Orders Found</h2>
          <p className="text-sym-muted text-sm mb-8">
            You have not placed any orders yet. Explore the catalog to place your first order.
          </p>
          <Link to="/shop" className="btn-primary">Start Shopping →</Link>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="sym-panel p-10 text-center max-w-xl mx-auto">
          <p className="text-sym-muted mb-4 text-sm">
            No orders match &quot;{search}&quot;.
          </p>
          <button type="button" onClick={() => setSearch('')} className="btn-outline">
            Clear Filter
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredOrders.map((order) => (
            <div key={order._id} className="sym-panel sym-hover-brutal p-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="font-mono text-lg sm:text-xl font-bold text-sym-ink">
                      #{order.orderNumber}
                    </h2>
                    <span className={`sym-badge ${statusBadgeClass(order.status)}`}>
                      {order.status?.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-sym-muted mt-2">
                    <span>
                      {new Date(order.createdAt).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <span>/</span>
                    <span>
                      {(order.items || []).length} Item{(order.items || []).length !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                <div className="text-left md:text-right">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-sym-dim">Total</div>
                  <div className="font-mono text-[#7cc09e] text-2xl font-bold mt-0.5">
                    ₹{Number(order.totalPrice || 0).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {Array.isArray(order.items) && order.items.length > 0 && (
                <div className="flex items-center gap-3 my-5 overflow-x-auto pb-1">
                  {order.items.slice(0, 5).map((item, idx) => (
                    <div
                      key={idx}
                      className="w-16 h-16 bg-sym-ink border border-white/15 shrink-0 overflow-hidden"
                      title={item.name}
                    >
                      {item.image && (
                        <img src={item.image} alt={item.name || 'Item'} className="w-full h-full object-contain p-1" />
                      )}
                    </div>
                  ))}
                  {order.items.length > 5 && (
                    <div className="w-16 h-16 bg-sym-charcoal border border-white/15 flex items-center justify-center font-mono text-xs font-bold text-sym-muted shrink-0">
                      +{order.items.length - 5}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2.5 pt-4 border-t border-white/10">
                <Link to={`/orders/${order._id}`} className="btn-primary py-2 px-4">
                  View Details
                </Link>
                <button type="button" onClick={() => downloadInvoice(order)} className="btn-outline py-2 px-4">
                  Invoice
                </button>
                <Link
                  to={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}
                  className="btn-outline py-2 px-4"
                >
                  Track
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyOrders;
