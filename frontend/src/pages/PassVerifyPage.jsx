import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock3,
  ShieldCheck,
  Calendar,
  Clock,
  MapPin,
  Ticket,
  QrCode,
  ArrowLeft,
  AlertCircle,
  Lock,
  Search
} from 'lucide-react';
import { API_BASE } from '../config';
import { useAuth } from '../context/AuthContext';
import { useEvents } from '../context/EventsContext';

const PassVerifyPage = () => {
  const { code: routeCode } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { userToken, ownerToken, isOwnerAuthenticated } = useAuth();
  const { verifyPassCodeCheckIn } = useEvents();

  const searchParams = new URLSearchParams(location.search);
  const queryCode = searchParams.get('code') || searchParams.get('passCode') || routeCode || '';

  const [inputCode, setInputCode] = useState(queryCode);
  const [lookupResult, setLookupResult] = useState(null);
  const [loading, setLoading] = useState(Boolean(queryCode));
  const [error, setError] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkInMessage, setCheckInMessage] = useState('');

  const activeToken = ownerToken || userToken || null;

  const verifyCode = useCallback(
    async (rawCode) => {
      const clean = String(rawCode || '').trim().toUpperCase();
      if (!clean) {
        setLookupResult(null);
        setError('');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');
      setCheckInMessage('');

      try {
        const headers = activeToken ? { Authorization: `Bearer ${activeToken}` } : {};
        const res = await fetch(`${API_BASE}/bookings/verify-status/${encodeURIComponent(clean)}`, {
          headers
        });
        const data = await res.json();

        if (!res.ok) {
          setLookupResult(null);
          setError(data.error || `Pass "${clean}" could not be verified.`);
        } else {
          setLookupResult(data);
        }
      } catch {
        setLookupResult(null);
        setError('Unable to reach EVNTRA backend to verify this pass. Make sure the server is running.');
      } finally {
        setLoading(false);
      }
    },
    [activeToken]
  );

  useEffect(() => {
    setInputCode(queryCode);
    if (queryCode) {
      verifyCode(queryCode);
    } else {
      setLookupResult(null);
      setLoading(false);
    }
  }, [queryCode, verifyCode]);

  const handleManualLookup = (e) => {
    e.preventDefault();
    const clean = inputCode.trim();
    if (!clean) return;
    navigate(`/verify?code=${encodeURIComponent(clean)}`);
  };

  const handleOwnerCheckIn = async () => {
    const code = lookupResult?.booking?.passCode || lookupResult?.passCode;
    if (!code) return;
    setCheckingIn(true);
    setCheckInMessage('');
    setError('');
    try {
      const res = await verifyPassCodeCheckIn(code);
      setLookupResult((prev) =>
        prev
          ? {
              ...prev,
              booking: res.booking || { ...prev.booking, checkedIn: true }
            }
          : prev
      );
      setCheckInMessage(res.message || `Pass ${code} checked in!`);
    } catch (err) {
      setError(err.message || 'Check-in failed');
    } finally {
      setCheckingIn(false);
    }
  };

  const booking = lookupResult?.booking;
  const ev = booking?.event || {};
  const redirectTarget = encodeURIComponent(`${location.pathname}${location.search}`);

  return (
    <div className="user-bookings-container" style={{ maxWidth: '640px' }}>
      <Link to="/" className="back-link">
        <ArrowLeft size={16} />
        <span>Explore Campus Events</span>
      </Link>

      <div style={{ marginBottom: '1.25rem' }}>
        <span className="badge-pill-brand" style={{ marginBottom: '0.5rem', display: 'inline-block' }}>
          MOBILE PASS VERIFICATION
        </span>
        <h1 className="page-title" style={{ fontSize: '1.75rem' }}>
          EVNTRA Pass Scanner Check
        </h1>
        <p className="page-subtitle">
          Verify official ZEAL Zibacar event passes directly from any smartphone camera.
        </p>
      </div>

      <form onSubmit={handleManualLookup} className="verify-pass-bar" style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: 1, minWidth: '200px' }}>
          <QrCode size={18} style={{ color: 'var(--accent-cyan)' }} />
          <input
            type="text"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            placeholder="Enter pass code (e.g. PASS-EVNT-...)"
            className="form-control"
          />
        </div>
        <button type="submit" className="btn btn-primary btn-sm">
          <Search size={15} />
          <span>Verify Pass</span>
        </button>
      </form>

      {loading && (
        <div className="empty-bookings-box" style={{ padding: '2.5rem 1.5rem' }}>
          <QrCode size={42} className="empty-icon pulse-signal" />
          <h3>Verifying Pass...</h3>
          <p>Checking registration status with EVNTRA server.</p>
        </div>
      )}

      {!loading && error && (
        <div className="alert-box alert-error" style={{ padding: '1rem 1.25rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {!loading && checkInMessage && (
        <div className="alert-box alert-success" style={{ padding: '1rem 1.25rem' }}>
          <CheckCircle2 size={18} />
          <span>{checkInMessage}</span>
        </div>
      )}

      {!loading && lookupResult?.requiresLoginToVerify && (
        <div className="empty-bookings-box" style={{ padding: '2.25rem 1.5rem' }}>
          <Lock size={44} className="empty-icon" />
          <h2>Sign In to Verify Supabase Pass</h2>
          <p>
            Pass code <code className="mono-text">{lookupResult.passCode}</code> was scanned. Sign in as a Student or Event Coordinator to inspect and verify this pass.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.25rem' }}>
            <Link to={`/owner/login?redirect=${redirectTarget}`} className="btn btn-primary btn-sm">
              <ShieldCheck size={15} />
              <span>Coordinator Sign In</span>
            </Link>
            <Link to="/bookings" className="btn btn-outline btn-sm">
              <Ticket size={15} />
              <span>Student Passes</span>
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && !lookupResult && !queryCode && (
        <div className="empty-bookings-box" style={{ padding: '2.5rem 1.5rem' }}>
          <QrCode size={48} className="empty-icon" />
          <h3>Scan a Student Pass QR or Enter Code</h3>
          <p>Point a smartphone camera at any EVNTRA pass QR code or enter a code above to check pass validity and reception status.</p>
        </div>
      )}

      {!loading && booking && (
        <div className="pass-card" style={{ marginTop: '0.5rem' }}>
          <div className="pass-header">
            <div className="pass-header-info">
              <span className="pass-institution">ZEAL ZIBACAR &bull; VERIFIED PASS</span>
              <h2 className="pass-event-title">{ev.title || 'ZEAL Zibacar Campus Event'}</h2>
            </div>
            <div className={`pass-status-pill ${booking.checkedIn ? 'status-checked-in' : 'status-confirmed'}`}>
              {booking.checkedIn ? (
                <>
                  <CheckCircle2 size={14} />
                  <span>CHECKED IN</span>
                </>
              ) : (
                <>
                  <Clock3 size={14} />
                  <span>VALID PASS</span>
                </>
              )}
            </div>
          </div>

          <div className="pass-meta-section">
            {ev.date && (
              <div className="pass-meta-item">
                <Calendar size={14} className="pm-icon" />
                <span>{ev.date}</span>
              </div>
            )}
            {ev.time && (
              <div className="pass-meta-item">
                <Clock size={14} className="pm-icon" />
                <span>{ev.time}</span>
              </div>
            )}
            {ev.venue && (
              <div className="pass-meta-item">
                <MapPin size={14} className="pm-icon" />
                <span className="pm-venue">{ev.venue}</span>
              </div>
            )}
          </div>

          <div className="pass-attendee-box">
            <div className="attendee-grid">
              <div>
                <span className="att-label">Attendee</span>
                <span className="att-val">{booking.userName || booking.attendeeLabel || 'Verified Student'}</span>
              </div>
              <div>
                <span className="att-label">Department</span>
                <span className="att-val">{booking.userDept || 'ZEAL Zibacar'}</span>
              </div>
              {booking.userRoll && (
                <div>
                  <span className="att-label">Roll / PRN</span>
                  <span className="att-val mono-text">{booking.userRoll}</span>
                </div>
              )}
              {booking.userEmail && (
                <div>
                  <span className="att-label">Email</span>
                  <span className="att-val">{booking.userEmail}</span>
                </div>
              )}
            </div>
          </div>

          <div className="pass-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div className="pass-code-col">
              <span className="pass-code-label">VERIFIED PASS AUTH CODE</span>
              <span className="pass-code-value mono-text">{booking.passCode}</span>
            </div>

            {isOwnerAuthenticated ? (
              !booking.checkedIn ? (
                <button
                  type="button"
                  onClick={handleOwnerCheckIn}
                  disabled={checkingIn}
                  className="btn btn-primary btn-sm"
                >
                  <CheckCircle2 size={15} />
                  <span>{checkingIn ? 'Checking In...' : 'Mark Checked In'}</span>
                </button>
              ) : (
                <Link to="/owner/dashboard" className="btn btn-outline btn-sm">
                  <ShieldCheck size={15} />
                  <span>Open Owner Dashboard</span>
                </Link>
              )
            ) : (
              <Link to={`/owner/login?redirect=${redirectTarget}`} className="btn btn-outline btn-sm">
                <ShieldCheck size={15} />
                <span>Coordinator Check-In Login</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PassVerifyPage;
