import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Ticket, CheckCircle2, User, Mail, Hash, BookOpen, Phone, AlertCircle, Printer } from 'lucide-react';
import { useEvents } from '../context/EventsContext';
import { useAuth } from '../context/AuthContext';
import { playRegistrationSuccessSound } from '../utils/sound';
import QRCodeCanvas from './QRCodeCanvas';

const RegistrationModal = ({ event, onClose, onRegisteredSuccess }) => {
  const navigate = useNavigate();
  const { registerForEvent, getPassQrValue } = useEvents();
  const { user, isUserAuthenticated, registerUser } = useAuth();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
    roll: user?.roll || '',
    dept: user?.dept || 'MCA Department',
    phone: user?.phone || ''
  });

  const [loading, setLoading] = useState(false);
  const [createdPass, setCreatedPass] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: user.name || prev.name,
        email: user.email || prev.email,
        roll: user.roll || prev.roll,
        dept: user.dept || prev.dept,
        phone: user.phone || prev.phone
      }));
    }
  }, [user]);

  if (!event) return null;

  const handleChange = (e) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.roll.trim()) {
      setError('Please fill in Name, Email, and Roll/PRN Number.');
      return;
    }

    setLoading(true);

    try {
      let activeToken = null;
      if (!isUserAuthenticated) {
        const studentPassword = formData.password.trim() || 'student123';
        const regRes = await registerUser({
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          password: studentPassword,
          roll: formData.roll.trim().toUpperCase(),
          dept: formData.dept,
          phone: formData.phone
        });

        if (!regRes.success) {
          setError(
            regRes.message.includes('already exists')
              ? 'An account with this email already exists. Please sign in first using Student Sign In.'
              : regRes.message
          );
          setLoading(false);
          return;
        }
        if (regRes.requiresEmailVerification) {
          setError(regRes.message || 'Please confirm your email inbox first, then sign in to complete booking.');
          setLoading(false);
          return;
        }
        activeToken = regRes.token;
      }

      const pass = await registerForEvent(
        event._id || event.id,
        {
          name: formData.name,
          email: formData.email,
          roll: formData.roll,
          dept: formData.dept,
          phone: formData.phone
        },
        activeToken
      );

      setCreatedPass(pass);
      playRegistrationSuccessSound();
      if (onRegisteredSuccess) {
        onRegisteredSuccess(pass);
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog modal-md" onClick={e => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
          <X size={20} />
        </button>

        {!createdPass ? (
          <div>
            <div className="modal-header-section">
              <span className="badge-pill-brand">Event Registration</span>
              <h2 className="modal-header-title">{event.title}</h2>
              <p className="modal-header-sub">
                Official verified seat reservation at ZEAL Zibacar Pune.
              </p>
            </div>

            {error && (
              <div className="alert-box alert-error">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="registration-form">
              <div className="form-group">
                <label className="form-label">
                  <User size={14} />
                  <span>Student Full Name *</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Aarav Deshmukh"
                  className="form-control"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <Mail size={14} />
                  <span>College Email ID *</span>
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="e.g. aarav.deshmukh@zibacar.in"
                  className="form-control"
                  required
                  readOnly={isUserAuthenticated}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">
                    <Hash size={14} />
                    <span>Roll / PRN No. *</span>
                  </label>
                  <input
                    type="text"
                    name="roll"
                    value={formData.roll}
                    onChange={handleChange}
                    placeholder="e.g. 24MCA105"
                    className="form-control"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    <Phone size={14} />
                    <span>Mobile No.</span>
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    className="form-control"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <BookOpen size={14} />
                  <span>Department</span>
                </label>
                <select
                  name="dept"
                  value={formData.dept}
                  onChange={handleChange}
                  className="form-control"
                >
                  <option value="MCA Department">MCA Department</option>
                  <option value="MBA Department">MBA Department</option>
                  <option value="MCA Cloud & AI">MCA Cloud Computing &amp; AI</option>
                  <option value="MCA Data Science">MCA Data Science &amp; Analytics</option>
                  <option value="Other ZEAL Institute">Other ZEAL Society Campus</option>
                </select>
              </div>

              <div className="order-summary-box">
                <div className="order-row">
                  <span>Pass Type:</span>
                  <span className="order-val">Verified Student Entry Pass</span>
                </div>
                <div className="order-row">
                  <span>Payable Amount:</span>
                  <span className="order-price">
                    {event.price > 0 ? `₹${event.price}` : 'FREE ENTRY'}
                  </span>
                </div>
              </div>

              <div className="form-actions-bar">
                <button type="button" className="btn btn-outline" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? (
                    <span>Confirming Pass...</span>
                  ) : (
                    <>
                      <Ticket size={16} />
                      <span>Confirm &amp; Book Pass</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="pass-success-view">
            <div className="success-badge-icon" style={{ textAlign: 'center', marginBottom: '0.75rem' }}>
              <CheckCircle2 size={46} style={{ color: 'var(--accent-emerald)', margin: '0 auto' }} />
            </div>
            <h2 className="success-title" style={{ textAlign: 'center' }}>Pass Successfully Booked!</h2>
            <p className="success-sub" style={{ textAlign: 'center', color: 'var(--ink-soft)', fontSize: '0.85rem' }}>
              Your pass is saved and the organizer dashboard has been notified in real time.
            </p>

            <div className="digital-ticket">
              <div className="ticket-top">
                <div className="ticket-brand">EVNTRA &bull; ZEAL Zibacar Official</div>
                <div className="ticket-badge">VERIFIED ENTRY PASS</div>
              </div>

              <div className="ticket-body">
                <h3 className="ticket-event-name">{event.title}</h3>

                <div className="ticket-details-grid">
                  <div>
                    <span className="td-label">Attendee</span>
                    <span className="td-val">{createdPass.userName || createdPass.name}</span>
                  </div>
                  <div>
                    <span className="td-label">Roll / PRN</span>
                    <span className="td-val mono-text">{createdPass.userRoll || createdPass.roll}</span>
                  </div>
                  <div>
                    <span className="td-label">Campus Date</span>
                    <span className="td-val">{event.date}</span>
                  </div>
                  <div>
                    <span className="td-label">Department</span>
                    <span className="td-val">{createdPass.userDept || createdPass.dept}</span>
                  </div>
                </div>

                <div className="ticket-code-row">
                  <div className="ticket-qr-dummy">
                    <QRCodeCanvas value={getPassQrValue(createdPass.passCode)} size={68} alt={createdPass.passCode} />
                  </div>
                  <div className="ticket-pass-id">
                    <span className="tpi-label">Pass Authentication Code</span>
                    <span className="tpi-code">{createdPass.passCode}</span>
                  </div>
                </div>
              </div>

              <div className="ticket-bottom">
                <span>Present this digital QR pass upon auditorium arrival</span>
              </div>
            </div>

            <div className="pass-actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-outline" onClick={() => window.print()}>
                <Printer size={15} />
                <span>Print Pass</span>
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  onClose();
                  navigate('/bookings');
                }}
              >
                View in My Passes
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RegistrationModal;
