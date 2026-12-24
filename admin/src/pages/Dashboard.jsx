import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import Topbar from '../components/Topbar';
import StatCard from '../components/StatCard';
import { adminService } from '../services/adminService';

const statusBadgeClass = (status) => {
  if (status === 'delivered' || status === 'confirmed') return 'sym-badge-forest';
  if (status === 'cancelled') return 'sym-badge-crimson';
  if (['packed', 'shipped', 'out_for_delivery'].includes(status)) return 'sym-badge-amber';
  return 'sym-badge-neutral';
};

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);

  useEffect(() => {
    adminService.getDashboardStats().then(setStats).catch(console.error);
    adminService.getOrders({ limit: 5 }).then((r) => setRecentOrders(r.data || [])).catch(console.error);
  }, []);

  return (
    <div>
      <Topbar title="Dashboard" subtitle="Live Telemetry" />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Revenue" value={`₹${(stats?.totalRevenue || 0).toLocaleString('en-IN')}`} change="Live data" />
        <StatCard label="Orders" value={stats?.totalOrders ?? '—'} />
        <StatCard label="Customers" value={stats?.totalCustomers ?? '—'} />
        <StatCard label="Avg. Order Value" value={`₹${(stats?.avgOrderValue ?? 0).toLocaleString('en-IN')}`} accent="crimson" />
      </div>

      {stats?.revenueTrend?.length > 0 && (
        <div className="sym-panel p-5 sm:p-6 mb-8">
          <div className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#7cc09e] font-bold mb-6">
            Revenue — Last 7 Days
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={stats.revenueTrend}>
              <CartesianGrid stroke="rgba(242,241,236,0.08)" strokeDasharray="3 3" />
              <XAxis dataKey="_id" stroke="#a6a49d" fontSize={11} />
              <YAxis stroke="#a6a49d" fontSize={11} />
              <Tooltip
                contentStyle={{
                  background: '#0d0d0d',
                  border: '1px solid #2D493B',
                  color: '#f2f1ec',
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#5b9377"
                strokeWidth={2.5}
                dot={{ fill: '#A31C1B', stroke: '#f2f1ec', r: 3.5 }}
                activeDot={{ fill: '#A31C1B', r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="sym-panel overflow-hidden">
        <div className="flex justify-between items-center px-6 py-4 border-b border-white/15 bg-sym-surface">
          <span className="font-mono text-xs tracking-[0.18em] uppercase text-sym-ink font-bold">
            Recent Orders
          </span>
          <Link to="/orders" className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#7cc09e] hover:text-sym-ink">
            All Orders →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="sym-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders?.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-sym-muted font-mono text-xs">
                    No recent orders.
                  </td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr key={order._id}>
                    <td className="font-mono font-bold">
                      <Link to={`/orders/${order._id}`} className="hover:text-[#7cc09e]">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="text-sym-muted">{order.user?.name || order.userName || '—'}</td>
                    <td className="font-mono font-semibold text-[#7cc09e]">
                      ₹{Number(order.totalPrice || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={`sym-badge ${statusBadgeClass(order.status)}`}>
                        {order.status.replaceAll('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
