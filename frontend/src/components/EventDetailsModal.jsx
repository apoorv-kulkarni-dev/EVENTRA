import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Calendar, Clock, MapPin, Ticket, Share2, Check, CheckCircle2 } from 'lucide-react';
import { copyTextSafely } from '../utils/network';

const EventDetailsModal = ({ event, onClose, onRegister, bookedCount = 0, existingBooking = null }) => {
  const [copied, setCopied] = useState(false);

  if (!event) return null;

  const isSoldOut = event.capacity && bookedCount >= event.capacity;
  const seatsLeft = Math.max(0, (event.capacity || 100) - bookedCount);
  const eventId = event._id || event.id;

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?event=${encodeURIComponent(eventId)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: event.title,
          text: `Check out ${event.title} at ZEAL Zibacar!`,
          url: shareUrl
        });
        return;
      }
      const copiedOk = await copyTextSafely(shareUrl);
      setCopied(copiedOk);
      if (copiedOk) {
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Fallback prompt if clipboard unavailable
      setCopied(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog modal-lg" onClick={e => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
          <X size={20} />
        </button>

        <div className="modal-hero">
          <img
            src={event.image || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80'}
            alt={event.title}
          />
          <div className="modal-hero-overlay" />
          <div className="modal-hero-content">
            <span className="category-badge badge-tech">{event.category || 'Campus Event'}</span>
            <h2 className="modal-title">{event.title}</h2>
          </div>
        </div>

        <div className="modal-content-body">
          <div className="quick-info-grid">
            <div className="info-tile">
              <Calendar size={18} className="tile-icon" />
              <div>
                <div className="tile-label">Date</div>
                <div className="tile-val">{event.date}</div>
              </div>
            </div>

            <div className="info-tile">
              <Clock size={18} className="tile-icon" />
              <div>
                <div className="tile-label">Timing</div>
                <div className="tile-val">{event.time || '10:00 AM – 05:00 PM IST'}</div>
              </div>
            </div>

            <div className="info-tile">
              <MapPin size={18} className="tile-icon" />
              <div>
                <div className="tile-label">Campus Venue</div>
                <div className="tile-val">{event.venue}</div>
              </div>
            </div>

            <div className="info-tile">
              <Ticket size={18} className="tile-icon" />
              <div>
                <div className="tile-label">Pass Price</div>
                <div className="tile-val" style={{ color: 'var(--accent-cyan)', fontWeight: 800 }}>
                  {event.price > 0 ? `₹${event.price}` : 'FREE ENTRY'}
                </div>
              </div>
            </div>
          </div>

          <div className="modal-section">
            <h3 className="section-title">About This Campus Event</h3>
            <p className="section-text">{event.description}</p>
          </div>

          <div className="modal-section">
            <h3 className="section-title">What&apos;s Included</h3>
            <div className="highlights-grid">
              <div className="highlight-item">
                <CheckCircle2 size={16} className="hl-icon" />
                <span>Verified SPPU &amp; Zibacar Participation Certificate</span>
              </div>
              <div className="highlight-item">
                <CheckCircle2 size={16} className="hl-icon" />
                <span>Fast-track scannable QR entry code at college reception</span>
              </div>
              <div className="highlight-item">
                <CheckCircle2 size={16} className="hl-icon" />
                <span>Mentorship &amp; networking with industry guests</span>
              </div>
              <div className="highlight-item">
                <CheckCircle2 size={16} className="hl-icon" />
                <span>Interactive hands-on access &amp; event kit</span>
              </div>
            </div>
          </div>

          <div className="modal-capacity-bar">
            <div className="capacity-text">
              <span>Auditorium Capacity: <strong>{event.capacity || 100}</strong></span>
              <span>Available Seats: <strong style={{ color: seatsLeft < 20 ? 'var(--accent-rose)' : 'var(--accent-emerald)' }}>{seatsLeft}</strong></span>
            </div>
            <div className="capacity-track">
              <div
                className="capacity-fill"
                style={{ width: `${Math.min(100, (bookedCount / (event.capacity || 100)) * 100)}%` }}
              />
            </div>
          </div>

          <div className="modal-actions-bar" style={{ justifyContent: 'space-between' }}>
            <button type="button" className="btn btn-outline" onClick={handleShare}>
              {copied ? <Check size={16} style={{ color: 'var(--accent-emerald)' }} /> : <Share2 size={16} />}
              <span>{copied ? 'Link Copied!' : 'Share Event'}</span>
            </button>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button className="btn btn-outline" onClick={onClose}>
                Back
              </button>
              {existingBooking ? (
                <Link to="/bookings" className="btn btn-checkin" onClick={onClose}>
                  <CheckCircle2 size={16} />
                  <span>View Pass ({existingBooking.passCode})</span>
                </Link>
              ) : (
                <button
                  className={`btn ${isSoldOut ? 'btn-disabled' : 'btn-primary'}`}
                  onClick={() => {
                    onClose();
                    onRegister(event);
                  }}
                  disabled={isSoldOut}
                >
                  <Ticket size={16} />
                  <span>{isSoldOut ? 'Sold Out' : 'Register Now'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetailsModal;
