import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useEvents } from '../context/EventsContext';
import { useAuth } from '../context/AuthContext';
import UserAuthModal from '../components/UserAuthModal';
import QRCodeCanvas from '../components/QRCodeCanvas';
import {
  Ticket,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  Clock3,
  ArrowLeft,
  Search,
  LogIn,
  Printer,
  Trash2
} from 'lucide-react';

const UserBookings = () => {
  const { userBookings, cancelBooking, getPassQrValue } = useEvents();
  const { isUserAuthenticated, user } = useAuth();
  const [searchFilter, setSearchFilter] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [actionError, setActionError] = useState('');

  if (!isUserAuthenticated) {
    return (
      <div className="user-bookings-container">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} />
          <span>Back to Campus Catalog</span>
        </Link>

        <div className="empty-bookings-box" style={{ maxWidth: '540px', margin: '3rem auto' }}>
          <Ticket size={56} className="empty-icon" />
          <h2>Student Sign In Required</h2>
          <p>
            Please sign in with your college account to view your personal registered passes.
            Your passes are protected strictly under your student credentials.
          </p>
          <button
            className="btn btn-primary"
            style={{ marginTop: '1rem' }}
            onClick={() => setAuthModalOpen(true)}
          >
            <LogIn size={16} />
            <span>Sign In to View Passes</span>
          </button>
        </div>

        <UserAuthModal
          isOpen={authModalOpen}
          defaultTab="login"
          onClose={() => setAuthModalOpen(false)}
        />
      </div>
    );
  }

  const handleCancelPass = async (bookingId) => {
    setActionError('');
    try {
      await cancelBooking(bookingId);
      setConfirmCancelId(null);
    } catch (err) {
      setActionError(err.message || 'Failed to cancel pass');
    }
  };

  const filtered = userBookings.filter(pass => {
    const q = searchFilter.toLowerCase().trim();
    if (!q) return true;
    const eventTitle = pass.event?.title || '';
    return (
      pass.passCode.toLowerCase().includes(q) ||
      eventTitle.toLowerCase().includes(q) ||
      (pass.userName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="user-bookings-container">
      <div className="page-header-row">
        <div>
          <Link to="/" className="back-link">
            <ArrowLeft size={16} />
            <span>Back to Campus Catalog</span>
          </Link>
          <h1 className="page-title">My Registered Passes</h1>
          <p className="page-subtitle">
            Logged in as <strong>{user?.name}</strong> ({user?.email}) &bull; Personal verified passes.
          </p>
        </div>

        <div className="passes-count-badge">
          <Ticket size={18} style={{ color: 'var(--brand-light)' }} />
          <span>{userBookings.length} Personal Passes</span>
        </div>
      </div>

      {actionError && (
        <div className="alert-box alert-error">
          {actionError}
        </div>
      )}

      {userBookings.length > 0 && (
        <div className="bookings-search-bar">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search by Pass Code or Event Title..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="bookings-search-input"
          />
        </div>
      )}

      {filtered.length > 0 ? (
        <div className="passes-grid">
          {filtered.map(pass => {
            const passId = pass._id || pass.id;
            const ev = pass.event || {
              title: 'ZEAL Zibacar Event',
              date: 'Upcoming',
              venue: 'ZEAL Zibacar Campus'
            };

            return (
              <div key={passId} className="pass-card">
                <div className="pass-header">
                  <div className="pass-header-info">
                    <span className="pass-institution">ZEAL ZIBACAR &bull; OFFICIAL PASS</span>
                    <h3 className="pass-event-title">{ev.title}</h3>
                  </div>
                  <div className={`pass-status-pill ${pass.checkedIn ? 'status-checked-in' : 'status-confirmed'}`}>
                    {pass.checkedIn ? (
                      <>
                        <CheckCircle2 size={13} />
                        <span>CHECKED IN</span>
                      </>
                    ) : (
                      <>
                        <Clock3 size={13} />
                        <span>CONFIRMED</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="pass-meta-section">
                  <div className="pass-meta-item">
                    <Calendar size={14} className="pm-icon" />
                    <span>{ev.date}</span>
                  </div>
                  {ev.time && (
                    <div className="pass-meta-item">
                      <Clock size={14} className="pm-icon" />
                      <span>{ev.time}</span>
                    </div>
                  )}
                  <div className="pass-meta-item">
                    <MapPin size={14} className="pm-icon" />
                    <span className="pm-venue">{ev.venue}</span>
                  </div>
                </div>

                <div className="pass-attendee-box">
                  <div className="attendee-grid">
                    <div>
                      <span className="att-label">Student Name</span>
                      <span className="att-val">{pass.userName || user?.name}</span>
                    </div>
                    <div>
                      <span className="att-label">Roll / PRN</span>
                      <span className="att-val mono-text">{pass.userRoll || user?.roll}</span>
                    </div>
                    <div>
                      <span className="att-label">Department</span>
                      <span className="att-val">{pass.userDept || user?.dept}</span>
                    </div>
                    <div>
                      <span className="att-label">Registered Email</span>
                      <span className="att-val">{pass.userEmail || user?.email}</span>
                    </div>
                  </div>
                </div>

                <div className="pass-footer">
                  <div className="pass-qr-visual">
                    <QRCodeCanvas value={getPassQrValue(pass.passCode)} size={56} alt={pass.passCode} />
                  </div>
                  <div className="pass-code-col" style={{ flex: 1 }}>
                    <span className="pass-code-label">VERIFIED PASS AUTH CODE</span>
                    <span className="pass-code-value mono-text">{pass.passCode}</span>
                  </div>
                </div>

                <div className="pass-actions-footer">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => window.print()}
                  >
                    <Printer size={13} />
                    <span>Print Pass</span>
                  </button>

                  {!pass.checkedIn && (
                    confirmCancelId === passId ? (
                      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          style={{ background: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                          onClick={() => handleCancelPass(passId)}
                        >
                          Confirm Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setConfirmCancelId(null)}
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm btn-danger"
                        onClick={() => setConfirmCancelId(passId)}
                      >
                        <Trash2 size={13} />
                        <span>Cancel Pass</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-bookings-box">
          <Ticket size={56} className="empty-icon" />
          <h2>No Passes Found</h2>
          <p>
            {userBookings.length === 0
              ? "You haven't booked any ZEAL Zibacar campus events yet."
              : "No passes matched your search query."}
          </p>
          <Link to="/" className="btn btn-primary" style={{ marginTop: '1rem' }}>
            Explore Events &amp; Book Tickets
          </Link>
        </div>
      )}
    </div>
  );
};

export default UserBookings;
