import { useState, useEffect, useCallback } from 'react';
import Topbar from '../components/Topbar';
import StatCard from '../components/StatCard';
import SymbioteToggle from '../components/SymbioteToggle';
import { adminService } from '../services/adminService';

const Customers = () => {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState('');

  const load = useCallback(() => {
    adminService
      .listUsers(100)
      .then((res) => setUsers(res.users || []))
      .catch((err) => setError(err.message || 'Failed to load customers'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (u) => {
    const uid = u._id || u.id;
    if (togglingId) return;
    setTogglingId(uid);
    try {
      await adminService.updateUser(uid, { isActive: !u.isActive });
      load();
    } catch (err) {
      alert(err.message || 'Could not update user status');
    } finally {
      setTogglingId('');
    }
  };

  return (
    <div>
      <Topbar title="Customers" subtitle="User Directory" />

      {error && (
        <div className="sym-badge sym-badge-crimson py-2 px-3 mb-6 normal-case tracking-normal text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard label="Total Customers" value={users.filter((u) => u.role === 'customer').length} />
        <StatCard label="Active Accounts" value={users.filter((u) => u.isActive !== false).length} />
        <StatCard label="Admins" value={users.filter((u) => u.role === 'admin').length} accent="crimson" />
      </div>

      <div className="sym-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="sym-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
                <th>Status</th>
                <th>Account Access</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const uid = u._id || u.id;
                const active = u.isActive !== false;
                return (
                  <tr key={uid}>
                    <td className="font-semibold text-sym-ink">{u.name}</td>
                    <td className="font-mono text-xs text-sym-muted">{u.email}</td>
                    <td>
                      <span className={`sym-badge ${u.role === 'admin' ? 'sym-badge-crimson' : 'sym-badge-neutral'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="font-mono text-xs text-sym-dim whitespace-nowrap">
                      {u.createdAt
                        ? new Date(u.createdAt._seconds ? u.createdAt._seconds * 1000 : u.createdAt).toLocaleDateString('en-IN')
                        : '—'}
                    </td>
                    <td>
                      <span className={`sym-badge ${active ? 'sym-badge-forest' : 'sym-badge-crimson'}`}>
                        {active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <SymbioteToggle
                        size="sm"
                        checked={active}
                        disabled={togglingId === uid}
                        onChange={() => toggleActive(u)}
                        ariaLabel={`Toggle account status for ${u.name || u.email}`}
                        onLabel="ON"
                        offLabel="OFF"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Customers;
