import { useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';

const ResetPassword = () => {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get('oobCode') || token || '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!oobCode) {
      setError('Missing password reset code.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword(oobCode, password);
      navigate('/login');
    } catch (err) {
      setError(err?.message || 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 sm:px-6 py-16 sym-ambient-bg">
      <div className="sym-panel-gloss sym-corner-marks shadow-[6px_6px_0_#2D493B] p-8 sm:p-10 w-full max-w-sm">
        <div className="eyebrow mb-2">Security</div>
        <h1 className="font-display text-4xl tracking-wider mb-2">New Password</h1>
        <p className="text-sm text-sym-muted mb-8">Choose a strong new password.</p>

        {error && (
          <div className="sym-badge sym-badge-crimson w-full justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="sym-label" htmlFor="reset-password">New Password</label>
            <input
              id="reset-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="sym-input"
            />
          </div>
          <div className="mb-6">
            <label className="sym-label" htmlFor="reset-confirm">Confirm Password</label>
            <input
              id="reset-confirm"
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="sym-input"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Updating...' : 'Reset Password →'}
          </button>
        </form>

        <p className="text-center text-sm text-sym-muted mt-7 pt-5 border-t border-white/10">
          <Link to="/login" className="text-[#7cc09e] hover:text-sym-ink font-semibold">
            Back to Sign In →
          </Link>
        </p>
      </div>
    </div>
  );
};

export default ResetPassword;
