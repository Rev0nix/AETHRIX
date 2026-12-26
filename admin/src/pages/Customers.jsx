import { useState, useEffect, useCallback } from 'react';
import Topbar from '../components/Topbar';
import StatCard from '../components/StatCard';
import SymbioteToggle from '../components/SymbioteToggle';
import { adminService } from '../services/adminService';
import {
  ACCOUNT_ACCESS_DISABLED_REASON,
  ACCOUNT_ACCESS_TOGGLE_ENABLED,
  getCustomersViewState,
  resolveAccountAccessToggleAction,
} from '../utils/customerHelpers';

const Customers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminService
      .listUsers(100)
      .then((res) => setUsers(res?.users || []))
      .catch((err) => {
        setUsers([]);
        setError(err?.message || 'Failed to load customers');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (u) => {
    const uid = u._id || u.id;
    const guard = resolveAccountAccessToggleAction({
      enabled: ACCOUNT_ACCESS_TOGGLE_ENABLED,
      togglingId,
      uid,
    });
    if (!guard.allowed) {
      if (guard.reason && !ACCOUNT_ACCESS_TOGGLE_ENABLED) {
        setError(guard.reason);
      }
      return;
    }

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

  const viewState = getCustomersViewState({ loading, error, users });
  const statValue = (count) => (viewState === 'loading' || viewState === 'error' ? '—' : count);

  return (
    <div>
      <Topbar title="Customers" subtitle="User Directory" />

      {error && (
        <div role="alert" className="sym-badge sym-badge-crimson py-2 px-3 mb-4 normal-case tracking-normal text-xs">
          {error}
        </div>
      )}

      {!ACCOUNT_ACCESS_TOGGLE_ENABLED && (
        <p className="font-mono text-[11px] text-sym-muted border border-white/15 bg-sym-void/60 px-3.5 py-2.5 mb-6">
          {ACCOUNT_ACCESS_DISABLED_REASON}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard
          label="Total Customers"
          value={statValue(users.filter((u) => u.role === 'customer').length)}
        />
        <StatCard
          label="Active Accounts"
          value={statValue(users.filter((u) => u.isActive !== false).length)}
        />
        <StatCard
          label="Admins"
          value={statValue(users.filter((u) => u.role === 'admin').length)}
          accent="crimson"
        />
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
              {viewState === 'loading' && (
                <tr>
                  <td colSpan={6} className="text-center font-mono text-xs text-sym-muted py-10">
                    Loading customers...
                  </td>
                </tr>
              )}

              {viewState === 'error' && (
                <tr>
                  <td colSpan={6} className="text-center font-mono text-xs text-[#f07675] py-10">
                    Unable to load customer directory.
                  </td>
                </tr>
              )}

              {viewState === 'empty' && (
                <tr>
                  <td colSpan={6} className="text-center font-mono text-xs text-sym-muted py-10">
                    No customer accounts found.
                  </td>
                </tr>
              )}

              {viewState === 'ready' &&
                users.map((u) => {
                  const uid = u._id || u.id;
                  const active = u.isActive !== false;
                  return (
                    <tr key={uid}>
                      <td className="font-semibold text-sym-ink">{u.name || '—'}</td>
                      <td className="font-mono text-xs text-sym-muted">{u.email || '—'}</td>
                      <td>
                        <span className={`sym-badge ${u.role === 'admin' ? 'sym-badge-crimson' : 'sym-badge-neutral'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="font-mono text-xs text-sym-dim whitespace-nowrap">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td>
                        <span className={`sym-badge ${active ? 'sym-badge-forest' : 'sym-badge-crimson'}`}>
                          {active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td>
                        <span title={!ACCOUNT_ACCESS_TOGGLE_ENABLED ? ACCOUNT_ACCESS_DISABLED_REASON : undefined}>
                          <SymbioteToggle
                            size="sm"
                            checked={active}
                            disabled={!ACCOUNT_ACCESS_TOGGLE_ENABLED || togglingId === uid}
                            onChange={() => toggleActive(u)}
                            ariaLabel={
                              !ACCOUNT_ACCESS_TOGGLE_ENABLED
                                ? `${ACCOUNT_ACCESS_DISABLED_REASON} Status for ${u.name || u.email}`
                                : `Toggle account status for ${u.name || u.email}`
                            }
                            onLabel="ON"
                            offLabel="OFF"
                          />
                        </span>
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
