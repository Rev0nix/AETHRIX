import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authService } from '../services/authService';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('');
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email);
      setStatus(res?.message || 'Password reset email sent. Check your inbox.');
    } catch (err) {
      setError(err?.message || 'Could not send reset email');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 sm:px-6 py-16 sym-ambient-bg">
      <div className="sym-panel-gloss sym-corner-marks shadow-[6px_6px_0_#2D493B] p-8 sm:p-10 w-full max-w-sm">
        <div className="eyebrow mb-2">Recovery</div>
        <h1 className="font-display text-5xl tracking-wider mb-2">Reset</h1>
        <p className="text-sm text-sym-muted mb-8">Enter your email to receive a password reset link.</p>

        {error && (
          <div className="sym-badge sym-badge-crimson w-full justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs">
            {error}
          </div>
        )}
        {status && (
          <div className="sym-badge sym-badge-forest w-full justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs">
            {status}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <label className="sym-label" htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="sym-input"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Sending...' : 'Send Reset Link →'}
          </button>
        </form>

        <p className="text-center text-sm text-sym-muted mt-7 pt-5 border-t border-white/10">
          Remembered your password?{' '}
          <Link to="/login" className="text-[#7cc09e] hover:text-sym-ink font-semibold">
            Sign in →
          </Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
