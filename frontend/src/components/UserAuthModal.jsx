import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  User,
  Mail,
  Lock,
  Hash,
  BookOpen,
  Sparkles,
  LogIn,
  UserPlus,
  KeyRound,
  ArrowLeft,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PasswordInput from './PasswordInput';
import GoogleIcon from './GoogleIcon';

const UserAuthModal = ({ isOpen, onClose, defaultTab = 'login', onAuthSuccess }) => {
  const { loginUser, registerUser, requestPasswordReset, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState(defaultTab); // 'login' | 'register' | 'forgot'

  useEffect(() => {
    if (isOpen) {
      setTab(defaultTab);
      setError('');
      setInfoNotice('');
      setResetSuccess(null);
      setGoogleLoading(false);
    }
  }, [defaultTab, isOpen]);

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [registerForm, setRegisterForm] = useState({
    name: '',
    email: '',
    password: '',
    roll: '',
    dept: 'MCA Department',
    phone: ''
  });
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetSuccess, setResetSuccess] = useState(null);
  const [infoNotice, setInfoNotice] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const res = await loginUser(loginForm.email, loginForm.password);
    setLoading(false);

    if (res.success) {
      if (onAuthSuccess) onAuthSuccess(res.user);
      onClose();
    } else {
      setError(res.message);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoNotice('');
    setLoading(true);

    const res = await registerUser(registerForm);
    setLoading(false);

    if (res.success) {
      if (res.requiresEmailVerification) {
        setLoginForm((prev) => ({ ...prev, email: registerForm.email }));
        setTab('login');
        setInfoNotice(res.message);
        return;
      }
      if (onAuthSuccess) onAuthSuccess(res.user);
      onClose();
    } else {
      setError(res.message);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResetSuccess(null);
    setLoading(true);

    const res = await requestPasswordReset(forgotEmail);
    setLoading(false);

    if (res.success) {
      setResetSuccess({
        message: res.message,
        devResetPath: res.devResetPath
      });
    } else {
      setError(res.message);
    }
  };

  const handleQuickFillStudent = () => {
    setLoginForm({
      email: 'student@zibacar.in',
      password: 'student123'
    });
    setError('');
  };

  const handleGoogleLogin = async () => {
    setError('');
    setInfoNotice('');
    setGoogleLoading(true);
    const res = await loginWithGoogle();
    if (!res.success) {
      setGoogleLoading(false);
      setError(res.message || 'Google sign-in failed');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog modal-md" onClick={e => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
          <X size={20} />
        </button>

        {/* Tab Switcher */}
        {tab !== 'forgot' ? (
          <div className="auth-modal-tabs">
            <button
              type="button"
              className={`auth-tab-btn ${tab === 'login' ? 'auth-tab-active' : ''}`}
              onClick={() => { setTab('login'); setError(''); }}
            >
              <LogIn size={15} />
              <span>Student Sign In</span>
            </button>
            <button
              type="button"
              className={`auth-tab-btn ${tab === 'register' ? 'auth-tab-active' : ''}`}
              onClick={() => { setTab('register'); setError(''); }}
            >
              <UserPlus size={15} />
              <span>Create Account</span>
            </button>
          </div>
        ) : (
          <div style={{ marginBottom: '0.5rem' }}>
            <button
              type="button"
              onClick={() => { setTab('login'); setError(''); setResetSuccess(null); }}
              className="back-link"
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
            >
              <ArrowLeft size={15} />
              <span>Back to Student Sign In</span>
            </button>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, marginTop: '0.4rem' }}>
              Reset Student Password
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-soft)' }}>
              Enter your registered college email to receive a password reset link.
            </p>
          </div>
        )}

        {error && (
          <div className="alert-box alert-error" style={{ marginTop: '1rem' }}>
            {error}
          </div>
        )}

        {infoNotice && !error && (
          <div className="alert-box alert-success" style={{ marginTop: '1rem' }}>
            <CheckCircle2 size={15} />
            <span>{infoNotice}</span>
          </div>
        )}

        {tab === 'login' && (
          <div style={{ marginTop: '1.15rem' }}>
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading}
              className="google-oauth-btn"
            >
              <GoogleIcon />
              <span>{googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
            </button>

            <div className="auth-divider">
              <span>or sign in with email</span>
            </div>

            <form onSubmit={handleLoginSubmit} className="auth-form" style={{ marginTop: '0.85rem' }}>
            <div className="form-group">
              <label className="form-label">
                <Mail size={14} />
                <span>College Email</span>
              </label>
              <input
                type="email"
                required
                value={loginForm.email}
                onChange={e => setLoginForm({ ...loginForm, email: e.target.value })}
                placeholder="student@zibacar.in"
                className="form-control"
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label className="form-label" style={{ marginBottom: 0 }}>
                  <Lock size={14} />
                  <span>Password</span>
                </label>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => {
                    setForgotEmail(loginForm.email);
                    setTab('forgot');
                    setError('');
                    setResetSuccess(null);
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <PasswordInput
                value={loginForm.password}
                onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="Enter password"
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={loading}>
              {loading ? 'Authenticating...' : 'Sign In to EVNTRA'}
            </button>

            <div className="quick-creds-box" style={{ marginTop: '1.25rem' }}>
              <div className="qc-header">
                <Sparkles size={13} style={{ color: 'var(--accent-cyan)' }} />
                <span>DEMO STUDENT LOGIN</span>
              </div>
              <div className="qc-body">
                <p>Email: <code className="mono-text">student@zibacar.in</code> &bull; Pass: <code className="mono-text">student123</code></p>
                <button
                  type="button"
                  onClick={handleQuickFillStudent}
                  className="btn btn-outline btn-sm qc-btn"
                >
                  Auto-fill Demo Student
                </button>
              </div>
            </div>
            </form>
          </div>
        )}

        {tab === 'register' && (
          <div style={{ marginTop: '1.15rem' }}>
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading}
              className="google-oauth-btn"
            >
              <GoogleIcon />
              <span>{googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
            </button>

            <div className="auth-divider">
              <span>or register with college email</span>
            </div>

            <form onSubmit={handleRegisterSubmit} className="auth-form" style={{ marginTop: '0.85rem' }}>
            <div className="form-group">
              <label className="form-label">
                <User size={14} />
                <span>Full Name *</span>
              </label>
              <input
                type="text"
                required
                value={registerForm.name}
                onChange={e => setRegisterForm({ ...registerForm, name: e.target.value })}
                placeholder="Aarav Deshmukh"
                className="form-control"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  <Mail size={14} />
                  <span>College Email *</span>
                </label>
                <input
                  type="email"
                  required
                  value={registerForm.email}
                  onChange={e => setRegisterForm({ ...registerForm, email: e.target.value })}
                  placeholder="aarav@zibacar.in"
                  className="form-control"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <Lock size={14} />
                  <span>Password *</span>
                </label>
                <PasswordInput
                  value={registerForm.password}
                  onChange={e => setRegisterForm({ ...registerForm, password: e.target.value })}
                  placeholder="Min 6 characters"
                  minLength={6}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  <Hash size={14} />
                  <span>Roll / PRN No.</span>
                </label>
                <input
                  type="text"
                  value={registerForm.roll}
                  onChange={e => setRegisterForm({ ...registerForm, roll: e.target.value })}
                  placeholder="24MCA042"
                  className="form-control"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <BookOpen size={14} />
                  <span>Department</span>
                </label>
                <select
                  value={registerForm.dept}
                  onChange={e => setRegisterForm({ ...registerForm, dept: e.target.value })}
                  className="form-control"
                >
                  <option value="MCA Department">MCA Department</option>
                  <option value="MBA Department">MBA Department</option>
                  <option value="MCA Cloud & AI">MCA Cloud &amp; AI</option>
                  <option value="MCA Data Science">MCA Data Science</option>
                  <option value="Other ZEAL Campus">Other ZEAL Campus</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={loading}>
              {loading ? 'Creating Account...' : 'Register Account & Save Session'}
            </button>
            </form>
          </div>
        )}

        {tab === 'forgot' && (
          <div style={{ marginTop: '1.25rem' }}>
            {!resetSuccess ? (
              <form onSubmit={handleForgotSubmit} className="auth-form">
                <div className="form-group">
                  <label className="form-label">
                    <Mail size={14} />
                    <span>Registered College Email *</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={e => setForgotEmail(e.target.value)}
                    placeholder="student@zibacar.in"
                    className="form-control"
                    autoFocus
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={loading}>
                  <KeyRound size={15} />
                  <span>{loading ? 'Sending Reset Link...' : 'Send Password Reset Link'}</span>
                </button>
              </form>
            ) : (
              <div className="reset-sent-box">
                <CheckCircle2 size={36} style={{ color: 'var(--accent-emerald)', marginBottom: '0.6rem' }} />
                <p style={{ fontSize: '0.88rem', color: '#fff', fontWeight: 600, marginBottom: '0.5rem' }}>
                  {resetSuccess.message}
                </p>
                {resetSuccess.devResetPath && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: '0.75rem' }}
                    onClick={() => {
                      onClose();
                      navigate(resetSuccess.devResetPath);
                    }}
                  >
                    Open Reset Password Page &rarr;
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserAuthModal;
