import { useCallback, useEffect, useState } from 'react';
import Topbar from '../components/Topbar';
import SymbioteToggle from '../components/SymbioteToggle';
import { adminService } from '../services/adminService';

const emptyForm = { code: '', type: 'percent', value: '', minOrderValue: '', maxDiscount: '', usageLimit: '' };

const Coupons = () => {
  const [coupons, setCoupons] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [togglingId, setTogglingId] = useState('');

  const load = useCallback(() => {
    adminService.listCoupons().then(setCoupons).catch(console.error);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await adminService.createCoupon({
        ...form,
        value: Number(form.value),
        minOrderValue: Number(form.minOrderValue) || 0,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
        usageLimit: Number(form.usageLimit) || 0,
      });
      setShowForm(false);
      setForm(emptyForm);
      load();
    } catch (err) {
      alert(err.message || 'Failed to create coupon');
    }
  };

  const handleDelete = async (c) => {
    if (!confirm(`Delete coupon "${c.code}"?`)) return;
    await adminService.deleteCoupon(c._id || c.code);
    load();
  };

  const toggleActive = async (c) => {
    const id = c._id || c.code;
    if (togglingId) return;
    setTogglingId(id);
    try {
      await adminService.updateCoupon(id, { isActive: !c.isActive });
      load();
    } finally {
      setTogglingId('');
    }
  };

  return (
    <div>
      <Topbar
        title="Coupons"
        subtitle="Promo Controls"
        action={
          <button type="button" onClick={() => setShowForm(true)} className="btn-primary py-2.5 px-5">
            + Create Coupon
          </button>
        }
      />

      <div className="sym-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="sym-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Used</th>
                <th>Limit</th>
                <th>Active</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => {
                const id = c._id || c.code;
                return (
                  <tr key={id}>
                    <td className="font-mono font-bold text-sym-ink">{c.code}</td>
                    <td className="font-mono text-[#7cc09e]">
                      {c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`}
                    </td>
                    <td className="font-mono">{c.usedCount}</td>
                    <td className="font-mono text-sym-muted">{c.usageLimit || '∞'}</td>
                    <td>
                      <SymbioteToggle
                        size="sm"
                        checked={Boolean(c.isActive)}
                        disabled={togglingId === id}
                        onChange={() => toggleActive(c)}
                        ariaLabel={`Toggle coupon ${c.code}`}
                        onLabel="ON"
                        offLabel="OFF"
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="font-mono text-[10px] uppercase tracking-wider font-bold bg-sym-crimson/80 hover:bg-sym-crimson border border-white/15 px-3 py-1.5 text-sym-ink transition-colors"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          onClick={() => setShowForm(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="sym-panel-gloss sym-corner-marks shadow-[8px_8px_0_#2D493B] p-6 sm:p-8 w-full max-w-md"
          >
            <h3 className="font-display text-3xl tracking-wider mb-6 pb-3 border-b border-white/15">
              New Coupon
            </h3>
            <Field label="Code">
              <input
                required
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                className="sym-input font-mono uppercase"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Type">
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className="sym-select"
                >
                  <option value="percent">Percent (%)</option>
                  <option value="flat">Flat (₹)</option>
                </select>
              </Field>
              <Field label="Value">
                <input
                  required
                  type="number"
                  value={form.value}
                  onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                  className="sym-input font-mono"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Min Order (₹)">
                <input
                  type="number"
                  value={form.minOrderValue}
                  onChange={(e) => setForm((f) => ({ ...f, minOrderValue: e.target.value }))}
                  className="sym-input font-mono"
                />
              </Field>
              <Field label="Max Discount (₹)">
                <input
                  type="number"
                  value={form.maxDiscount}
                  onChange={(e) => setForm((f) => ({ ...f, maxDiscount: e.target.value }))}
                  className="sym-input font-mono"
                />
              </Field>
            </div>
            <Field label="Usage Limit (0 = unlimited)">
              <input
                type="number"
                value={form.usageLimit}
                onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))}
                className="sym-input font-mono"
              />
            </Field>
            <div className="flex gap-3 mt-6 pt-4 border-t border-white/15">
              <button type="submit" className="btn-primary flex-1">Create Coupon</button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-outline flex-1">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const Field = ({ label, children }) => (
  <div className="mb-4">
    <label className="sym-label">{label}</label>
    {children}
  </div>
);

export default Coupons;
