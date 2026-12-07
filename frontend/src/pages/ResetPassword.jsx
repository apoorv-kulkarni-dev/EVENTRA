import React, { useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';
import { KeyRound, CheckCircle2, AlertCircle, ArrowLeft, Lock, Mail } from 'lucide-react';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { confirmPasswordReset, passwordRecoveryActive } = useAuth();

  const token = searchParams.get('token') || '';
  const initialEmail = searchParams.get('email') || '';
  const roleHint = searchParams.get('role') || 'user';

  const [email, setEmail] = useState(initialEmail);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const hasValidContext = Boolean(passwordRecoveryActive || (token && email));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const res = await confirmPasswordReset({ token, email, newPassword });
    setLoading(false);

    if (res.success) {
      setSuccessMsg(res.message);
    } else {
      setError(res.message);
    }
  };

  return (
    <div className="owner-login-container">
      <div className="login-glow-sphere" />

      <div className="login-card-wrap">
        <Link to="/" className="back-link" style={{ marginBottom: '1.25rem' }}>
          <ArrowLeft size={16} />
          <span>Back to Campus Portal</span>
        </Link>

        <div className="login-card">
          <div className="login-card-header">
            <div className="owner-shield-badge">
              <KeyRound size={26} style={{ color: 'var(--brand-light)' }} />
            </div>
            <h1 className="login-title">Set New Password</h1>
            <p className="login-subtitle">
              Create a new secure password for your EVNTRA account
            </p>
          </div>

          {error && (
            <div className="alert-box alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {successMsg ? (
            <div className="reset-sent-box">
              <CheckCircle2 size={42} style={{ color: 'var(--accent-emerald)', marginBottom: '0.75rem' }} />
              <h3 style={{ fontSize: '1.15rem', marginBottom: '0.4rem' }}>Password Updated!</h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--ink-soft)', marginBottom: '1.25rem' }}>
                {successMsg}
              </p>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => navigate(roleHint === 'owner' ? '/owner/login' : '/')}
              >
                {roleHint === 'owner' ? 'Go to Owner Login' : 'Go to Campus Portal'}
              </button>
            </div>
          ) : !hasValidContext ? (
            <div className="reset-sent-box">
              <AlertCircle size={36} style={{ color: 'var(--accent-amber)', marginBottom: '0.6rem' }} />
              <p style={{ fontSize: '0.86rem', color: 'var(--ink-soft)', marginBottom: '1rem' }}>
                This reset link is incomplete or expired. Request a fresh password reset from the Student Sign In or Owner Login page.
              </p>
              <Link to="/" className="btn btn-outline" style={{ width: '100%' }}>
                Return Home
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="login-form">
              {!passwordRecoveryActive && (
                <div className="form-group">
                  <label className="form-label">
                    <Mail size={14} />
                    <span>Account Email</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="form-control"
                    required
                    readOnly={Boolean(initialEmail)}
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">
                  <Lock size={14} />
                  <span>New Password *</span>
                </label>
                <PasswordInput
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  minLength={6}
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <Lock size={14} />
                  <span>Confirm New Password *</span>
                </label>
                <PasswordInput
                  name="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  minLength={6}
                />
              </div>

              <button type="submit" className="btn btn-primary login-submit-btn" disabled={loading}>
                {loading ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
