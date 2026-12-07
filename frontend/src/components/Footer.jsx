import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEvents } from '../context/EventsContext';
import { Sparkles, MapPin, Award } from 'lucide-react';

const Footer = () => {
  const { isOwnerAuthenticated, isUserAuthenticated, ownerUser, isSupabaseConfigured } = useAuth();
  const { backendOnline } = useEvents();
  const showOwnerAccess = isOwnerAuthenticated && ownerUser?.role === 'owner';

  return (
    <footer className="footer-container">
      <div className="footer-inner">
        <div className="footer-col main-col">
          <div className="brand-logo" style={{ marginBottom: '1rem' }}>
            <div className="brand-icon-box">
              <Sparkles size={18} />
            </div>
            <div className="brand-text-col">
              <div className="brand-title">EVNTRA</div>
              <div className="brand-subtitle">ZEAL Zibacar Official Event Portal</div>
            </div>
          </div>
          <p className="footer-desc">
            Empowering students, researchers, and campus innovators at ZEAL Institute of Business Administration, Computer Application &amp; Research (Zibacar), Narhe, Pune.
          </p>
          <div className="footer-badge">
            <Award size={14} style={{ color: 'var(--accent-cyan)' }} />
            <span>Affiliated with Savitribai Phule Pune University (SPPU)</span>
          </div>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading">User Navigation</h4>
          <ul className="footer-links-list">
            <li><Link to="/">Campus Event Catalog</Link></li>
            <li><Link to="/bookings">My Verified Passes</Link></li>
            {isUserAuthenticated && <li><Link to="/profile">Student Profile &amp; Security</Link></li>}
            <li><a href="#categories">Event Categories</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading">Administrative</h4>
          <ul className="footer-links-list">
            {showOwnerAccess ? (
              <li><Link to="/owner/dashboard">Organizer Control Room</Link></li>
            ) : !isUserAuthenticated ? (
              <li><Link to="/owner/login">Faculty &amp; Owner Login</Link></li>
            ) : null}
            <li>
              <span className="mono-text" style={{ fontSize: '0.78rem', color: backendOnline ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                {backendOnline
                  ? `API Live (${isSupabaseConfigured ? 'Supabase' : 'Express'})`
                  : 'API Reconnecting...'}
              </span>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading">Campus Location</h4>
          <p className="footer-address">
            <MapPin size={15} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--brand-light)' }} />
            <span>
              Survey No. 39, Narhe-Dhayari Road, Narhe, Pune, Maharashtra 411041
            </span>
          </p>
          <div className="college-tag">
            ZEAL Zibacar &bull; Excellence in MCA &amp; MBA
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-bottom-inner">
          <p>&copy; {new Date().getFullYear()} EVNTRA &bull; ZEAL Zibacar. All rights reserved.</p>
          <div className="footer-bottom-right">
            <span>Powered by React, Express &amp; Supabase</span>
            {!isUserAuthenticated && (
              <>
                <span className="dot-sep">&bull;</span>
                <Link to={showOwnerAccess ? '/owner/dashboard' : '/owner/login'} className="footer-subtle-link">
                  {showOwnerAccess ? 'Owner Dashboard' : 'Owner Access'}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
