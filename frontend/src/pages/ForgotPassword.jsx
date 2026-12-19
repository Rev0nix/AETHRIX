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
    <div className="min-h-[80vh] flex items-center justify-center px-6 py-16">
      <div className="bg-base-900 border border-white/10 p-10 w-full max-w-sm">
        <h1 className="font-display text-4xl tracking-wider mb-2">RESET</h1>
        <p className="text-sm text-white/35 mb-8">Enter your email to receive a password reset link.</p>

        {error && <p className="text-sm text-red-400 mb-4">{error}</p>}
        {status && <p className="text-sm text-green-400 mb-4">{status}</p>}

        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <label className="block text-[10px] tracking-[0.2em] uppercase text-white/40 mb-2">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-white/5 border border-white/10 px-4 py-3 text-sm outline-none focus:border-accent"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-50">
            {loading ? 'Sending...' : 'Send Reset Link →'}
          </button>
        </form>

        <p className="text-center text-sm text-white/30 mt-6">
          Remembered your password? <Link to="/login" className="text-accent-glow">Sign in →</Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
