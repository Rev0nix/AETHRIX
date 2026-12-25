import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form);
      navigate(location.state?.from?.pathname || '/profile');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 sm:px-6 py-16 sym-ambient-bg">
      <div className="sym-panel-gloss sym-corner-marks shadow-[6px_6px_0_#2D493B] p-8 sm:p-10 w-full max-w-sm">
        <div className="eyebrow mb-2">Customer Access</div>
        <h1 className="font-display text-5xl tracking-wider mb-2">Sign In</h1>
        <p className="text-sm text-sym-muted mb-8">Welcome back. The drop waits for no one.</p>

        {error && (
          <div className="sym-badge sym-badge-crimson w-full justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="sym-label" htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="sym-input"
            />
          </div>
          <div className="mb-4">
            <label className="sym-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="sym-input"
            />
          </div>
          <div className="flex justify-end mb-6">
            <Link to="/forgot-password" className="font-mono text-[11px] uppercase tracking-wider text-sym-muted hover:text-[#7cc09e]">
              Forgot password?
            </Link>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign In →'}
          </button>
        </form>

        <p className="text-center text-sm text-sym-muted mt-7 pt-5 border-t border-white/10">
          New here?{' '}
          <Link to="/register" className="text-[#7cc09e] hover:text-sym-ink font-semibold">
            Create account →
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
