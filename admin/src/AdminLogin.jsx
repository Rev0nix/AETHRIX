import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminService } from './services/adminService';
import logo from '../../shared/assets/aethrix-logo.webp';
import logo2x from '../../shared/assets/aethrix-logo-2x.webp';

const AdminLogin = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await adminService.login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 sm:px-6 bg-sym-charcoal sym-grid-bg">
      <div className="sym-panel-gloss sym-corner-marks shadow-[6px_6px_0_#2D493B] p-8 sm:p-10 w-full max-w-sm">
        <div className="flex items-center justify-between mb-4">
          <span className="eyebrow">Command Access</span>
          <span className="sym-badge sym-badge-crimson">Restricted</span>
        </div>
        <div className="mb-2">
          <img
            src={logo}
            srcSet={`${logo} 1x, ${logo2x} 2x`}
            alt="AETHRIX"
            width="640"
            height="212"
            className="sym-logo-mark w-full max-w-[260px] h-auto"
          />
        </div>
        <p className="font-mono text-[10px] text-sym-muted uppercase tracking-[0.22em] mb-7 pb-4 border-b border-white/15">
          Admin Console
        </p>

        {error && (
          <div className="sym-badge sym-badge-crimson w-full justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="sym-label" htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="sym-input"
            />
          </div>
          <div className="mb-6">
            <label className="sym-label" htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="sym-input"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Verifying...' : 'Sign In →'}
          </button>
        </form>

        <p className="font-mono text-[10px] text-sym-dim mt-6 text-center leading-relaxed">
          Requires a Firebase Auth admin custom claim.
        </p>
      </div>
    </div>
  );
};

export default AdminLogin;
