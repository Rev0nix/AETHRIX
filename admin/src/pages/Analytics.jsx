import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import Topbar from '../components/Topbar';
import StatCard from '../components/StatCard';
import { adminService } from '../services/adminService';

const Analytics = () => {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getDashboardStats()
      .then(setStats)
      .catch((err) => setError(err.message || 'Failed to load analytics'));
  }, []);

  return (
    <div>
      <Topbar title="Analytics" subtitle="Performance Metrics" />

      {error && (
        <div className="sym-badge sym-badge-crimson py-2 px-3 mb-6 normal-case tracking-normal text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <StatCard label="Customers" value={stats?.totalCustomers ?? '—'} />
        <StatCard label="Total Orders" value={stats?.totalOrders ?? '—'} />
        <StatCard label="Avg. Order Value" value={`₹${(stats?.avgOrderValue ?? 0).toLocaleString('en-IN')}`} />
        <StatCard label="Total Revenue" value={`₹${(stats?.totalRevenue || 0).toLocaleString('en-IN')}`} accent="crimson" />
      </div>

      {stats?.revenueTrend?.length > 0 && (
        <div className="sym-panel p-5 sm:p-6">
          <div className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#7cc09e] font-bold mb-6">
            Orders Per Day — Last 7 Days
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats.revenueTrend}>
              <CartesianGrid stroke="rgba(242,241,236,0.08)" strokeDasharray="3 3" />
              <XAxis dataKey="_id" stroke="#a6a49d" fontSize={11} />
              <YAxis stroke="#a6a49d" fontSize={11} />
              <Tooltip
                contentStyle={{
                  background: '#0d0d0d',
                  border: '1px solid #A31C1B',
                  color: '#f2f1ec',
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="orders" fill="#2D493B" stroke="#5b9377" strokeWidth={1} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="font-mono text-[11px] text-sym-dim mt-6">
        Connect an external analytics platform (e.g., PostHog, Mixpanel, GA4) for funnel and retention insights.
      </p>
    </div>
  );
};

export default Analytics;
