import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users, Ticket, Clock, CheckCircle2 } from 'lucide-react';

const EventCard = ({ event, onSelect, onRegister, bookedCount = 0, existingBooking = null }) => {
  const isSoldOut = event.capacity && bookedCount >= event.capacity;
  const seatsLeft = Math.max(0, (event.capacity || 100) - bookedCount);

  const getCategoryClass = (cat) => {
    switch ((cat || '').toLowerCase()) {
      case 'tech': return 'badge-tech';
      case 'workshop': return 'badge-workshop';
      case 'seminar': return 'badge-seminar';
      case 'cultural': return 'badge-cultural';
      case 'sports': return 'badge-sports';
      case 'art': return 'badge-art';
      case 'business': return 'badge-business';
      default: return 'badge-default';
    }
  };

  return (
    <article className="event-card">
      <div className="card-media">
        <img
          src={event.image || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80'}
          alt={event.title}
          loading="lazy"
        />
        <div className="card-overlay" />
        <span className={`category-badge ${getCategoryClass(event.category)}`}>
          {event.category || 'General'}
        </span>
        <div className="price-tag">
          {event.price > 0 ? `₹${event.price}` : 'FREE PASS'}
        </div>
      </div>

      <div className="card-body">
        <h3 className="card-title" title={event.title} onClick={() => onSelect(event)}>
          {event.title}
        </h3>

        <p className="card-description">
          {event.description}
        </p>

        <div className="card-meta">
          <div className="meta-item">
            <Calendar size={14} className="meta-icon" />
            <span>{event.date}</span>
          </div>
          {event.time && (
            <div className="meta-item">
              <Clock size={14} className="meta-icon" />
              <span>{event.time}</span>
            </div>
          )}
          <div className="meta-item">
            <MapPin size={14} className="meta-icon" />
            <span className="venue-text" title={event.venue}>{event.venue}</span>
          </div>
        </div>

        <div className="card-footer">
          <div className="seats-indicator">
            <Users size={14} />
            <span>
              {isSoldOut ? (
                <strong style={{ color: 'var(--accent-rose)' }}>Sold Out</strong>
              ) : (
                <span><strong>{seatsLeft}</strong> seats left</span>
              )}
            </span>
          </div>

          <div className="card-actions">
            <button
              className="btn btn-outline btn-sm"
              onClick={() => onSelect(event)}
              title="View full event details"
            >
              Details
            </button>
            {existingBooking ? (
              <Link
                to="/bookings"
                className="btn btn-sm btn-checkin"
                title={`Already booked (${existingBooking.passCode})`}
              >
                <CheckCircle2 size={14} />
                <span>View Pass</span>
              </Link>
            ) : (
              <button
                className={`btn btn-sm ${isSoldOut ? 'btn-disabled' : 'btn-primary'}`}
                onClick={() => onRegister(event)}
                disabled={isSoldOut}
              >
                <Ticket size={14} />
                <span>Register</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

export default EventCard;
