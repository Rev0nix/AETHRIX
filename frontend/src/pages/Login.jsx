import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import GoogleAuthButton from '../components/ui/GoogleAuthButton/GoogleAuthButton';
import { resolvePostAuthRedirect } from '../utils/googleAuthHelpers';

const Login = () => {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const redirectTo = resolvePostAuthRedirect(location.state?.from, '/profile');
  const isBusy = loading || googleLoading;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setError('');
    setLoading(true);
    try {
      await login(form);
      navigate(redirectTo);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isBusy) return;
    setError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
      navigate(redirectTo);
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 sm:px-6 py-16 sym-ambient-bg">
      <div className="sym-panel-gloss sym-corner-marks shadow-[6px_6px_0_#2D493B] p-8 sm:p-10 w-full max-w-sm">
        <div className="eyebrow mb-2">Customer Access</div>
        <h1 className="font-display text-5xl tracking-wider mb-2">Sign In</h1>
        <p className="text-sm text-sym-muted mb-8">Welcome back. The drop waits for no one.</p>

        {error && (
          <div role="alert" className="sym-badge sym-badge-crimson w-full justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs leading-relaxed">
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
              disabled={isBusy}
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
              disabled={isBusy}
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
          <button type="submit" disabled={isBusy} className="btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign In →'}
          </button>
        </form>

        <div className="flex items-center gap-3 my-6" aria-hidden="true">
          <span className="h-px flex-1 bg-white/15" />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-sym-dim">Or</span>
          <span className="h-px flex-1 bg-white/15" />
        </div>

        <GoogleAuthButton
          onClick={handleGoogleSignIn}
          loading={googleLoading}
          disabled={loading}
        />

        <p className="text-center text-sm text-sym-muted mt-7 pt-5 border-t border-white/10">
          New here?{' '}
          <Link to="/register" state={location.state} className="text-[#7cc09e] hover:text-sym-ink font-semibold">
            Create account →
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
