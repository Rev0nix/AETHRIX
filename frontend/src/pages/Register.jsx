import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import GoogleAuthButton from '../components/ui/GoogleAuthButton/GoogleAuthButton';
import IndianPhoneInput from '../components/ui/IndianPhoneInput/IndianPhoneInput';
import { resolvePostAuthRedirect } from '../utils/googleAuthHelpers';
import { validateIndianPhone } from '../utils/phoneHelpers';

const Register = () => {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [phoneError, setPhoneError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const redirectTo = resolvePostAuthRedirect(location.state?.from, '/profile');
  const isBusy = loading || googleLoading;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setError('');
    setPhoneError('');
    const phoneCheck = validateIndianPhone(form.phone, { required: false });
    if (!phoneCheck.valid) {
      setPhoneError(phoneCheck.error);
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      await register({ ...form, phone: phoneCheck.value });
      navigate(redirectTo);
    } catch (err) {
      setError(err.message || 'Registration failed');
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
        <div className="eyebrow mb-2">New Account</div>
        <h1 className="font-display text-5xl tracking-wider mb-2">Join</h1>
        <p className="text-sm text-sym-muted mb-8">Create your AETHRIX account.</p>

        {error && (
          <div role="alert" className="sym-badge sym-badge-crimson w-full justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs leading-relaxed">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="sym-label" htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              required
              disabled={isBusy}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="sym-input"
            />
          </div>
          <div className="mb-4">
            <label className="sym-label" htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
              type="email"
              required
              disabled={isBusy}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="sym-input"
            />
          </div>
          <IndianPhoneInput
            id="reg-phone"
            name="phone"
            label="Mobile Number"
            value={form.phone}
            onChange={(phone) => {
              setPhoneError('');
              setForm((f) => ({ ...f, phone }));
            }}
            error={phoneError}
            disabled={isBusy}
          />
          <div className="mb-6">
            <label className="sym-label" htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              disabled={isBusy}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="sym-input"
            />
          </div>
          <button type="submit" disabled={isBusy} className="btn-primary w-full">
            {loading ? 'Creating account...' : 'Create Account →'}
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
          Already registered?{' '}
          <Link to="/login" state={location.state} className="text-[#7cc09e] hover:text-sym-ink font-semibold">
            Sign in →
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
