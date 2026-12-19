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
    <div className="min-h-[80vh] flex items-center justify-center px-6 py-16">
      <div className="bg-base-900 border border-white/10 p-10 w-full max-w-sm">
        <h1 className="font-display text-4xl tracking-wider mb-2">NEW PASSWORD</h1>
        <p className="text-sm text-white/35 mb-8">Choose a strong new password.</p>

        {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-[10px] tracking-[0.2em] uppercase text-white/40 mb-2">New Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-white/5 border border-white/10 px-4 py-3 text-sm outline-none focus:border-accent"
            />
          </div>
          <div className="mb-6">
            <label className="block text-[10px] tracking-[0.2em] uppercase text-white/40 mb-2">Confirm Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full bg-white/5 border border-white/10 px-4 py-3 text-sm outline-none focus:border-accent"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-50">
            {loading ? 'Updating...' : 'Reset Password →'}
          </button>
        </form>

        <p className="text-center text-sm text-white/30 mt-6">
          <Link to="/login" className="text-accent-glow">Back to Sign In →</Link>
        </p>
      </div>
    </div>
  );
};

export default ResetPassword;
