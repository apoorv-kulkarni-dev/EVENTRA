import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useEvents } from '../context/EventsContext';
import { useAuth } from '../context/AuthContext';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';
import RegistrationModal from '../components/RegistrationModal';
import {
  Search,
  CheckCircle,
  Layers,
  RefreshCw,
  AlertCircle,
  ArrowUpDown
} from 'lucide-react';

const CATEGORIES = ['All', 'Tech', 'Workshop', 'Seminar', 'Cultural', 'Sports', 'Art', 'Business'];

const UserHome = () => {
  const {
    events = [],
    myBookingsByEventId = {},
    loadingEvents,
    apiError,
    refreshEvents
  } = useEvents();
  const { oauthError, clearOauthError } = useAuth();

  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [freeOnly, setFreeOnly] = useState(false);
  const [sortBy, setSortBy] = useState('date');
  const [activeModalEvent, setActiveModalEvent] = useState(null);
  const [registeringEvent, setRegisteringEvent] = useState(null);

  // Open deep-linked event from ?event=<id> URL when events load
  useEffect(() => {
    const deepEventId = searchParams.get('event');
    if (deepEventId && events.length > 0) {
      const matched = events.find(e => String(e._id || e.id) === String(deepEventId));
      if (matched) {
        setActiveModalEvent(matched);
      }
    }
  }, [searchParams, events]);

  const handleCloseDetails = () => {
    setActiveModalEvent(null);
    if (searchParams.has('event')) {
      const next = new URLSearchParams(searchParams);
      next.delete('event');
      setSearchParams(next, { replace: true });
    }
  };

  // Filtered and sorted events
  const filteredEvents = useMemo(() => {
    const list = (events || []).filter(event => {
      const matchesCategory =
        selectedCategory === 'All' ||
        (event.category || '').toLowerCase() === selectedCategory.toLowerCase();

      const matchesPrice = !freeOnly || Number(event.price) === 0;

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q ||
        (event.title || '').toLowerCase().includes(q) ||
        (event.description || '').toLowerCase().includes(q) ||
        (event.venue || '').toLowerCase().includes(q);

      return matchesCategory && matchesPrice && matchesSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return (Number(a.price) || 0) - (Number(b.price) || 0);
      if (sortBy === 'popular') return (b.bookedCount || 0) - (a.bookedCount || 0);
      if (sortBy === 'seats') {
        const seatsA = (a.capacity || 100) - (a.bookedCount || 0);
        const seatsB = (b.capacity || 100) - (b.bookedCount || 0);
        return seatsB - seatsA;
      }
      return String(a.date || '').localeCompare(String(b.date || ''));
    });
  }, [events, selectedCategory, freeOnly, searchQuery, sortBy]);

  const registrationCountByEvent = useMemo(() => {
    const map = {};
    (events || []).forEach(e => {
      const id = e._id || e.id;
      map[id] = e.bookedCount || 0;
    });
    return map;
  }, [events]);

  const totalStudentsCount = useMemo(() => {
    const count = (events || []).reduce((sum, e) => sum + (e.bookedCount || 0), 0);
    return count > 0 ? count + 840 : 840;
  }, [events]);

  return (
    <div className="user-home-container">
      {oauthError && (
        <div
          className="alert-box alert-error"
          style={{ maxWidth: '1240px', margin: '1rem auto 0', justifyContent: 'space-between' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            <span>Google Sign-In error: {oauthError}</span>
          </span>
          <button
            type="button"
            onClick={clearOauthError}
            className="btn btn-outline btn-sm"
            style={{ padding: '0.2rem 0.55rem', fontSize: '0.75rem' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hero Showcase Section */}
      <section className="hero-section">
        <div className="hero-glow-sphere top-left" />
        <div className="hero-glow-sphere bottom-right" />

        <div className="hero-content">
          <div className="college-header-pill">
            <span className="dot-live" />
            <span>ZEAL Zibacar Official Event Portal &bull; SPPU Affiliated</span>
          </div>

          <h1 className="hero-title">
            Discover &amp; Register For <br />
            <span className="hero-gradient-text">ZEAL Zibacar Campus Events</span>
          </h1>

          <p className="hero-description">
            Experience Pune&apos;s leading campus hackathons, technical conferences, business conclaves,
            cultural festivals, and competitive sports. Instant verified digital QR passes with fast-track entry.
          </p>

          <div className="hero-stats-row">
            <div className="hero-stat-card">
              <span className="h-stat-num">{events.length}</span>
              <span className="h-stat-lbl">Active Events</span>
            </div>
            <div className="hero-stat-card">
              <span className="h-stat-num">{totalStudentsCount}+</span>
              <span className="h-stat-lbl">Registered Students</span>
            </div>
            <div className="hero-stat-card">
              <span className="h-stat-num">100%</span>
              <span className="h-stat-lbl">Verified Passes</span>
            </div>
            <div className="hero-stat-card">
              <span className="h-stat-num">{CATEGORIES.length - 1}</span>
              <span className="h-stat-lbl">Event Domains</span>
            </div>
          </div>
        </div>
      </section>

      {/* Discovery & Search Bar */}
      <section className="catalog-section" id="catalog">
        <div className="catalog-header-wrap">
          <div className="catalog-title-col">
            <h2 className="catalog-heading">Upcoming Campus Calendar</h2>
            <p className="catalog-subheading">
              Showing {filteredEvents.length} events matching your selection
            </p>
          </div>

          <div className="catalog-controls-right">
            <div className="search-box-wrapper">
              <Search size={18} className="search-box-icon" />
              <input
                type="text"
                placeholder="Search by title, keyword, or hall..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
              {searchQuery && (
                <button
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                >
                  &times;
                </button>
              )}
            </div>

            <div className="sort-select-wrap">
              <ArrowUpDown size={14} style={{ color: 'var(--brand-light)' }} />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="sort-select"
                aria-label="Sort events"
              >
                <option value="date">Soonest Date</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="popular">Most Popular</option>
                <option value="seats">Most Seats Left</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Pills */}
        <div className="category-pills-row" id="categories">
          {CATEGORIES.map(category => (
            <button
              key={category}
              className={`cat-pill ${selectedCategory === category ? 'cat-pill-active' : ''}`}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
              {category === 'All' && ` (${events.length})`}
            </button>
          ))}
          <button
            type="button"
            className={`cat-pill ${freeOnly ? 'cat-pill-active' : ''}`}
            onClick={() => setFreeOnly(f => !f)}
            style={freeOnly ? { background: 'var(--accent-emerald)', borderColor: 'var(--accent-emerald)', color: '#070913' } : {}}
          >
            Free Only
          </button>
        </div>

        {/* Event Grid */}
        {loadingEvents && events.length === 0 ? (
          <div className="empty-state-box">
            <RefreshCw size={36} className="empty-icon" />
            <h3>Loading Campus Events...</h3>
            <p>Connecting to the EVNTRA backend service.</p>
          </div>
        ) : apiError && events.length === 0 ? (
          <div className="empty-state-box">
            <AlertCircle size={44} style={{ color: 'var(--accent-rose)', marginBottom: '0.75rem' }} />
            <h3>Backend Server Disconnected</h3>
            <p>{apiError}</p>
            <button
              className="btn btn-primary"
              onClick={refreshEvents}
            >
              <RefreshCw size={15} />
              <span>Retry Connection</span>
            </button>
          </div>
        ) : filteredEvents.length > 0 ? (
          <div className="events-grid">
            {filteredEvents.map(event => {
              const eventId = event._id || event.id;
              return (
                <EventCard
                  key={eventId}
                  event={event}
                  bookedCount={registrationCountByEvent[eventId] || event.bookedCount || 0}
                  existingBooking={myBookingsByEventId[String(eventId)] || null}
                  onSelect={(ev) => setActiveModalEvent(ev)}
                  onRegister={(ev) => setRegisteringEvent(ev)}
                />
              );
            })}
          </div>
        ) : (
          <div className="empty-state-box">
            <Layers size={48} className="empty-icon" />
            <h3>No events found</h3>
            <p>Try adjusting your search query or choosing a different category filter.</p>
            <button
              className="btn btn-outline"
              onClick={() => { setSearchQuery(''); setSelectedCategory('All'); setFreeOnly(false); }}
            >
              Clear Filters
            </button>
          </div>
        )}
      </section>

      {/* Campus Highlights Banner */}
      <section className="campus-banner-section" id="stats">
        <div className="campus-banner-card">
          <div className="banner-left">
            <span className="badge-pill-cyan">Campus Community</span>
            <h2 className="banner-title">ZEAL Zibacar Pune Campus Life</h2>
            <p className="banner-text">
              From high-voltage 36-hour hackathons and cyber security defense arenas to national MBA business
              summits and water sports regattas, EVNTRA is your unified portal for student registration and verified entry.
            </p>
            <div className="banner-perks">
              <div className="perk-item">
                <CheckCircle size={16} style={{ color: 'var(--accent-emerald)' }} />
                <span>Instant scannable QR confirmation</span>
              </div>
              <div className="perk-item">
                <CheckCircle size={16} style={{ color: 'var(--accent-emerald)' }} />
                <span>Faculty-approved certification credits</span>
              </div>
              <div className="perk-item">
                <CheckCircle size={16} style={{ color: 'var(--accent-emerald)' }} />
                <span>Fast check-in on arrival</span>
              </div>
            </div>
          </div>
          <div className="banner-right">
            <div className="campus-code-badge">
              <span className="cc-title">ORGANIZED BY</span>
              <span className="cc-code">ZEAL ZIBACAR</span>
              <span className="cc-sub">MCA &bull; MBA &bull; Research</span>
              <div className="cc-divider" />
              <div className="cc-meta">Narhe Campus, Pune-41</div>
            </div>
          </div>
        </div>
      </section>

      {activeModalEvent && (
        <EventDetailsModal
          event={activeModalEvent}
          bookedCount={registrationCountByEvent[activeModalEvent._id || activeModalEvent.id] || activeModalEvent.bookedCount || 0}
          existingBooking={myBookingsByEventId[String(activeModalEvent._id || activeModalEvent.id)] || null}
          onClose={handleCloseDetails}
          onRegister={(ev) => {
            handleCloseDetails();
            setRegisteringEvent(ev);
          }}
        />
      )}

      {registeringEvent && (
        <RegistrationModal
          event={registeringEvent}
          onClose={() => setRegisteringEvent(null)}
        />
      )}
    </div>
  );
};

export default UserHome;
