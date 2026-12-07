import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEvents } from '../context/EventsContext';
import UserAuthModal from './UserAuthModal';
import PhoneScannerModal from './PhoneScannerModal';
import {
  Sparkles,
  Compass,
  Ticket,
  ShieldCheck,
  LogOut,
  User,
  LogIn,
  LayoutDashboard,
  Smartphone,
  Menu,
  X
} from 'lucide-react';

const Navbar = () => {
  const {
    user,
    isUserAuthenticated,
    logoutUser,
    isOwnerAuthenticated,
    ownerUser,
    logoutOwner
  } = useAuth();

  const { userBookings } = useEvents();
  const navigate = useNavigate();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authDefaultTab, setAuthDefaultTab] = useState('login');
  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleOpenAuth = (tab) => {
    setAuthDefaultTab(tab);
    setAuthModalOpen(true);
    setMobileMenuOpen(false);
  };

  const handleStudentLogout = () => {
    logoutUser();
    setMobileMenuOpen(false);
    navigate('/');
  };

  const handleOwnerLogout = () => {
    logoutOwner();
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <>
      <header className="navbar-container">
        <div className="navbar-inner">
          <Link to="/" className="brand-logo" title="EVNTRA — ZEAL Zibacar Official Portal" onClick={() => setMobileMenuOpen(false)}>
            <div className="brand-icon-box">
              <Sparkles size={20} className="brand-sparkle" />
            </div>
            <div className="brand-text-col">
              <div className="brand-title">
                EVNTRA <span className="brand-tag">CAMPUS</span>
              </div>
              <div className="brand-subtitle">
                ZEAL Zibacar &bull; Pune
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="nav-links desktop-only-flex">
            <NavLink
              to="/"
              className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}
              end
            >
              <Compass size={16} />
              <span>Explore Events</span>
            </NavLink>

            <NavLink
              to="/bookings"
              className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}
            >
              <Ticket size={16} />
              <span>My Passes</span>
              {isUserAuthenticated && userBookings.length > 0 && (
                <span className="badge-pill-count">{userBookings.length}</span>
              )}
            </NavLink>

            {isUserAuthenticated && (
              <NavLink
                to="/profile"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}
              >
                <User size={16} />
                <span>Profile</span>
              </NavLink>
            )}
          </nav>

          {/* Desktop Actions */}
          <div className="nav-actions desktop-only-flex">
            <button
              type="button"
              onClick={() => setPhoneModalOpen(true)}
              className="btn btn-icon"
              title="Scan QR to open on phone"
              style={{ marginRight: '0.35rem' }}
            >
              <Smartphone size={15} />
            </button>

            {isUserAuthenticated ? (
              <div className="user-profile-badge">
                <Link to="/profile" className="user-avatar-circle" title="View Student Profile" style={{ textDecoration: 'none' }}>
                  <User size={15} />
                </Link>
                <div className="user-info-text">
                  <span className="user-name">{user.name}</span>
                  <span className="user-roll mono-text">{user.roll || 'STUDENT'}</span>
                </div>
                <button
                  onClick={handleStudentLogout}
                  className="btn btn-icon"
                  title="Sign out of student account"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => handleOpenAuth('login')}
                className="btn btn-outline btn-sm student-login-btn"
              >
                <LogIn size={15} />
                <span>Student Sign In</span>
              </button>
            )}

            {/* Owner Section — strictly separated & hidden from logged-in students */}
            {isOwnerAuthenticated && ownerUser?.role === 'owner' ? (
              <div className="owner-status-group" style={{ marginLeft: '0.5rem' }}>
                <NavLink
                  to="/owner/dashboard"
                  className="btn btn-primary btn-sm"
                  title="Organizer Control Room"
                >
                  <LayoutDashboard size={15} />
                  <span>Owner Dashboard</span>
                </NavLink>
                <button
                  onClick={handleOwnerLogout}
                  className="btn btn-outline btn-sm"
                  title="Sign out of Owner panel"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : !isUserAuthenticated ? (
              <Link
                to="/owner/login"
                className="btn btn-outline btn-sm owner-link-subtle"
                style={{ marginLeft: '0.5rem', opacity: 0.85 }}
                title="Faculty & Administrator Portal"
              >
                <ShieldCheck size={14} style={{ color: 'var(--brand-light)' }} />
                <span>Owner Portal</span>
              </Link>
            ) : null}
          </div>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            className="btn btn-icon mobile-only-flex"
            onClick={() => setMobileMenuOpen(o => !o)}
            aria-label="Toggle mobile menu"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="mobile-nav-drawer">
            <NavLink to="/" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)} end>
              <Compass size={16} />
              <span>Explore Events</span>
            </NavLink>
            <NavLink to="/bookings" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              <Ticket size={16} />
              <span>My Passes {isUserAuthenticated && userBookings.length > 0 ? `(${userBookings.length})` : ''}</span>
            </NavLink>
            {isUserAuthenticated && (
              <NavLink to="/profile" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
                <User size={16} />
                <span>Student Profile &amp; Password</span>
              </NavLink>
            )}
            <button
              type="button"
              className="mobile-nav-link"
              onClick={() => { setMobileMenuOpen(false); setPhoneModalOpen(true); }}
            >
              <Smartphone size={16} />
              <span>Open on Phone (QR)</span>
            </button>

            <div className="mobile-nav-divider" />

            {isUserAuthenticated ? (
              <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={handleStudentLogout}>
                <LogOut size={15} />
                <span>Sign Out ({user.name})</span>
              </button>
            ) : (
              <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={() => handleOpenAuth('login')}>
                <LogIn size={15} />
                <span>Student Sign In / Register</span>
              </button>
            )}

            {isOwnerAuthenticated && ownerUser?.role === 'owner' ? (
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                <Link to="/owner/dashboard" className="btn btn-primary" style={{ flex: 1 }} onClick={() => setMobileMenuOpen(false)}>
                  Owner Dashboard
                </Link>
                <button type="button" className="btn btn-outline" onClick={handleOwnerLogout}>
                  <LogOut size={15} />
                </button>
              </div>
            ) : !isUserAuthenticated ? (
              <Link to="/owner/login" className="btn btn-outline" style={{ width: '100%', marginTop: '0.5rem' }} onClick={() => setMobileMenuOpen(false)}>
                <ShieldCheck size={15} />
                <span>Owner Portal</span>
              </Link>
            ) : null}
          </div>
        )}
      </header>

      <UserAuthModal
        isOpen={authModalOpen}
        defaultTab={authDefaultTab}
        onClose={() => setAuthModalOpen(false)}
      />

      <PhoneScannerModal
        isOpen={phoneModalOpen}
        onClose={() => setPhoneModalOpen(false)}
      />
    </>
  );
};

export default Navbar;
