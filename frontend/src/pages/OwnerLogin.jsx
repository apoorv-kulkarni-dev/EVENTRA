import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';
import GoogleIcon from '../components/GoogleIcon';
import {
  ShieldCheck,
  Lock,
  Mail,
  KeyRound,
  Sparkles,
  ArrowLeft,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';

const OwnerLogin = () => {
  const {
    loginOwner,
    loginWithGoogle,
    isOwnerAuthenticated,
    requestPasswordReset,
    isSupabaseConfigured,
    oauthError,
    clearOauthError
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('login'); // 'login' | 'forgot'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetResult, setResetResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const searchParams = new URLSearchParams(location.search);
  const rawRedirect = searchParams.get('redirect');
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : null;

  useEffect(() => {
    if (isOwnerAuthenticated) {
      navigate(safeRedirect || '/owner/dashboard', { replace: true });
    }
  }, [isOwnerAuthenticated, navigate, safeRedirect]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password.trim()) {
      setError('Please provide your owner email/username and passcode.');
      return;
    }

    setLoading(true);
    const res = await loginOwner(identifier, password);
    setLoading(false);

    if (res.success) {
      const target = safeRedirect || location.state?.from?.pathname || '/owner/dashboard';
      navigate(target, { replace: true });
    } else {
      setError(res.message || 'Owner authentication failed');
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResetResult(null);
    setLoading(true);

    const res = await requestPasswordReset(resetEmail || identifier);
    setLoading(false);

    if (res.success) {
      setResetResult({
        message: res.message,
        devResetPath: res.devResetPath
      });
    } else {
      setError(res.message);
    }
  };

  const handleQuickFill = () => {
    setIdentifier('apoorvkulkarni57@gmail.com');
    if (!isSupabaseConfigured) {
      setPassword('123456');
    }
    setError('');
  };

  const handleOwnerGoogleLogin = async () => {
    setError('');
    clearOauthError();
    setGoogleLoading(true);
    const res = await loginWithGoogle('owner');
    if (!res.success) {
      setGoogleLoading(false);
      setError(res.message || 'Google sign-in failed');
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
              <ShieldCheck size={28} style={{ color: 'var(--brand)' }} />
            </div>
            <h1 className="login-title">
              {mode === 'forgot' ? 'Reset Owner Passcode' : 'Owner & Faculty Portal'}
            </h1>
            <p className="login-subtitle">
              {mode === 'forgot'
                ? 'Generate a secure password recovery link for your faculty account'
                : 'ZEAL Zibacar Administrative Event Management System'}
            </p>
          </div>

          {(error || oauthError) && (
            <div className="alert-box alert-error">
              <AlertCircle size={16} />
              <span>{error || oauthError}</span>
            </div>
          )}

          {mode === 'login' ? (
            <>
              {isSupabaseConfigured && (
                <div style={{ marginBottom: '0.85rem' }}>
                  <button
                    type="button"
                    onClick={handleOwnerGoogleLogin}
                    disabled={googleLoading || loading}
                    className="google-oauth-btn"
                  >
                    <GoogleIcon />
                    <span>{googleLoading ? 'Redirecting to Google...' : 'Continue with Google (Owner)'}</span>
                  </button>

                  <div className="auth-divider">
                    <span>or sign in with passcode</span>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="login-form">
                <div className="form-group">
                  <label className="form-label">
                    <Mail size={14} />
                    <span>Owner Identifier / Email</span>
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="apoorvkulkarni57@gmail.com"
                    className="form-control"
                    required
                    autoFocus
                  />
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>
                      <Lock size={14} />
                      <span>Security Passcode</span>
                    </label>
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => {
                        setResetEmail(identifier);
                        setMode('forgot');
                        setError('');
                        setResetResult(null);
                      }}
                    >
                      Forgot passcode?
                    </button>
                  </div>
                  <PasswordInput
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter passcode"
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary login-submit-btn"
                  disabled={loading}
                >
                  {loading ? (
                    <span>Authenticating Owner...</span>
                  ) : (
                    <>
                      <KeyRound size={16} />
                      <span>Sign In to Owner Dashboard</span>
                    </>
                  )}
                </button>
              </form>

              <div className="quick-creds-box">
                <div className="qc-header">
                  <Sparkles size={13} style={{ color: 'var(--accent-cyan)' }} />
                  <span>{isSupabaseConfigured ? 'AUTHORIZED OWNER ACCOUNT' : 'FACULTY OWNER PRESET'}</span>
                </div>
                <div className="qc-body">
                  {isSupabaseConfigured ? (
                    <p>Owner Email: <code className="mono-text">apoorvkulkarni57@gmail.com</code> — click <strong>Continue with Google (Owner)</strong> above for Google Sign-In, or enter your EVNTRA passcode below (not your Gmail password).</p>
                  ) : (
                    <p>Email: <code className="mono-text">apoorvkulkarni57@gmail.com</code> &bull; Pass: <code className="mono-text">123456</code></p>
                  )}
                  <button
                    type="button"
                    onClick={handleQuickFill}
                    className="btn btn-outline btn-sm qc-btn"
                  >
                    {isSupabaseConfigured ? 'Fill Owner Email' : 'Auto-fill Owner Credentials'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div>
              {!resetResult ? (
                <form onSubmit={handleForgotSubmit} className="login-form">
                  <div className="form-group">
                    <label className="form-label">
                      <Mail size={14} />
                      <span>Owner Email / Identifier</span>
                    </label>
                    <input
                      type="text"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="apoorvkulkarni57@gmail.com"
                      className="form-control"
                      required
                      autoFocus
                    />
                  </div>
                  <button type="submit" className="btn btn-primary login-submit-btn" disabled={loading}>
                    <KeyRound size={16} />
                    <span>{loading ? 'Generating Reset Link...' : 'Send Reset Instructions'}</span>
                  </button>
                </form>
              ) : (
                <div className="reset-sent-box">
                  <CheckCircle2 size={36} style={{ color: 'var(--accent-emerald)', marginBottom: '0.6rem' }} />
                  <p style={{ fontSize: '0.88rem', color: '#fff', fontWeight: 600 }}>
                    {resetResult.message}
                  </p>
                  {resetResult.devResetPath && (
                    <button
                      type="button"
                      className="btn btn-primary login-submit-btn"
                      onClick={() => navigate(resetResult.devResetPath)}
                    >
                      Continue to Reset Passcode &rarr;
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setResetResult(null); }}
                className="btn btn-outline"
                style={{ width: '100%', marginTop: '0.85rem' }}
              >
                <ArrowLeft size={15} />
                <span>Back to Owner Sign In</span>
              </button>
            </div>
          )}

          <div className="login-security-notice">
            <ShieldCheck size={14} style={{ color: 'var(--accent-emerald)' }} />
            <span>Protected Route: Authenticated owner JWT required for administrative dashboard.</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OwnerLogin;
