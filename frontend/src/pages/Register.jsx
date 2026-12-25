import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      await register(form);
      navigate('/profile');
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 sm:px-6 py-16 sym-ambient-bg">
      <div className="sym-panel-gloss sym-corner-marks shadow-[6px_6px_0_#2D493B] p-8 sm:p-10 w-full max-w-sm">
        <div className="eyebrow mb-2">New Account</div>
        <h1 className="font-display text-5xl tracking-wider mb-2">Join</h1>
        <p className="text-sm text-sym-muted mb-8">Create your AETHRIX account.</p>

        {error && (
          <div className="sym-badge sym-badge-crimson w-full justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="sym-label" htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              required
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
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="sym-input"
            />
          </div>
          <div className="mb-6">
            <label className="sym-label" htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="sym-input"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Creating account...' : 'Create Account →'}
          </button>
        </form>

        <p className="text-center text-sm text-sym-muted mt-7 pt-5 border-t border-white/10">
          Already registered?{' '}
          <Link to="/login" className="text-[#7cc09e] hover:text-sym-ink font-semibold">
            Sign in →
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
