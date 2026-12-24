import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Topbar from '../components/Topbar';
import StatCard from '../components/StatCard';
import RevenueChart from '../components/RevenueChart';
import { adminService } from '../services/adminService';

const STATUSES = ['pending', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];

const badgeClass = (status) => {
  if (status === 'delivered' || status === 'confirmed') return 'sym-badge-forest';
  if (status === 'cancelled') return 'sym-badge-crimson';
  if (['packed', 'shipped', 'out_for_delivery'].includes(status)) return 'sym-badge-amber';
  return 'sym-badge-neutral';
};

const paymentStatus = (order) => order.paymentStatus || (order.isPaid ? 'paid' : 'pending');

const Orders = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [stats, setStats] = useState(null);

  const load = useCallback(async () => {
    try {
      const [ordersRes, statsData] = await Promise.all([
        adminService.getOrders({
          limit: 50,
          status: filter || undefined,
          search: search || undefined,
        }),
        adminService.getDashboardStats(),
      ]);
      setOrders(ordersRes.data || []);
      setStats(statsData || {});
    } catch (err) {
      console.error(err);
    }
  }, [filter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id, status) => {
    try {
      await adminService.updateOrderStatus(id, { status });
      load();
    } catch (err) {
      alert(err.message || 'Status update failed');
      console.error(err);
    }
  };

  return (
    <div>
      <Topbar title="Orders" subtitle="Fulfillment Ledger" />

      <div className="flex flex-col md:flex-row gap-4 md:items-center mb-6">
        <input
          value={search}
          aria-label="Search order number or customer"
          onChange={(e) => setSearch(e.target.value)}
          placeholder="SEARCH ORDER NUMBER OR CUSTOMER..."
          className="sym-input font-mono text-xs max-w-md"
        />
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        <button
          type="button"
          onClick={() => setFilter('')}
          className={`font-mono text-[10px] uppercase tracking-[0.14em] px-3 py-2 border transition-colors ${
            !filter
              ? 'bg-sym-forest border-sym-crimson text-sym-ink font-bold'
              : 'bg-sym-void border-white/15 text-sym-muted hover:text-sym-ink'
          }`}
        >
          All
        </button>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`font-mono text-[10px] uppercase tracking-[0.14em] px-3 py-2 border transition-colors ${
              filter === s
                ? 'bg-sym-forest border-sym-crimson text-sym-ink font-bold'
                : 'bg-sym-void border-white/15 text-sym-muted hover:text-sym-ink'
            }`}
          >
            {s.replaceAll('_', ' ')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <StatCard label="Total Orders" value={stats?.totalOrders ?? 0} />
        <StatCard label="Revenue" value={`₹${(stats?.totalRevenue ?? 0).toLocaleString('en-IN')}`} />
        <StatCard label="Customers" value={stats?.totalCustomers ?? 0} />
        <StatCard label="Avg Order" value={`₹${(stats?.avgOrderValue ?? 0).toLocaleString('en-IN')}`} />
        <StatCard label="Showing" value={orders.length} />
        <StatCard label="Filter" value={filter ? filter.replaceAll('_', ' ') : 'All'} accent="crimson" />
      </div>

      {stats?.revenueTrend?.length > 0 && (
        <div className="mb-6">
          <RevenueChart data={stats.revenueTrend} />
        </div>
      )}

      <div className="sym-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/15 bg-sym-surface">
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-sym-ink font-bold">
            Recent Orders ({orders.length})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="sym-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Update</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o._id}>
                  <td className="font-mono font-bold whitespace-nowrap">{o.orderNumber}</td>
                  <td className="text-sym-muted">{o.user?.name || o.userName || '—'}</td>
                  <td className="font-mono font-bold text-[#7cc09e] whitespace-nowrap">
                    ₹{Number(o.totalPrice || 0).toLocaleString('en-IN')}
                  </td>
                  <td>
                    <div className="font-mono text-xs uppercase text-sym-ink">{o.paymentMethod}</div>
                    <div
                      className={`font-mono text-[10px] uppercase mt-0.5 ${
                        paymentStatus(o) === 'paid' ? 'text-[#7cc09e]' : 'text-sym-crimson'
                      }`}
                    >
                      {paymentStatus(o).replaceAll('_', ' ')}
                    </div>
                  </td>
                  <td>
                    <span className={`sym-badge ${badgeClass(o.status)}`}>
                      {o.status.replaceAll('_', ' ')}
                    </span>
                  </td>
                  <td>
                    <select
                      aria-label={`Update status for ${o.orderNumber}`}
                      value={o.status}
                      onChange={(e) => updateStatus(o._id, e.target.value)}
                      className="sym-select py-1.5 px-2 font-mono text-[11px] w-auto"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.replaceAll('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="font-mono text-xs text-sym-dim whitespace-nowrap">
                    {new Date(o.createdAt).toLocaleDateString('en-IN')}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => navigate(`/orders/${o._id}`)}
                      className="font-mono text-[10px] uppercase tracking-wider font-bold bg-sym-forest hover:bg-sym-forest-bright border border-white/20 px-3 py-1.5 text-sym-ink transition-colors"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Orders;
