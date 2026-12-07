import React, { useState, useMemo } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEvents } from '../context/EventsContext';
import {
  Calendar,
  Users,
  Ticket,
  DollarSign,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  LogOut,
  Search,
  ShieldCheck,
  X,
  Bell,
  Radio,
  Check,
  QrCode,
  Download,
  AlertCircle,
  Volume2,
  VolumeX
} from 'lucide-react';
import {
  isNotificationSoundEnabled,
  setNotificationSoundEnabled,
  playBookingNotificationSound
} from '../utils/sound';

const OwnerDashboard = () => {
  const { ownerUser, isOwnerAuthenticated, logoutOwner } = useAuth();
  const {
    events,
    allBookings,
    notifications,
    unreadNotifsCount,
    recentNotification,
    clearRecentNotification,
    addEvent,
    updateEvent,
    deleteEvent,
    toggleCheckIn,
    verifyPassCodeCheckIn,
    markAllNotificationsRead
  } = useEvents();

  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('events');
  const [eventSearch, setEventSearch] = useState('');
  const [bookingSearch, setBookingSearch] = useState('');
  const [filterEventId, setFilterEventId] = useState('all');
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => isNotificationSoundEnabled());

  // Quick pass verify bar state
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState(null);

  // Event modal + confirmation modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [modalError, setModalError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [dashboardError, setDashboardError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    category: 'Tech',
    date: '',
    time: '10:00 AM – 05:00 PM IST',
    venue: 'ZEAL Zibacar — Central Auditorium',
    price: 0,
    capacity: 150,
    description: '',
    image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80'
  });

  const totalEvents = events.length;
  const totalBookings = allBookings.length;
  const checkedInCount = allBookings.filter(r => r.checkedIn).length;
  const checkInRate = totalBookings > 0 ? Math.round((checkedInCount / totalBookings) * 100) : 0;

  const totalRevenue = useMemo(() => {
    return allBookings.reduce((sum, reg) => {
      const ev = events.find(e => (e._id || e.id) === (reg.event?._id || reg.event));
      return sum + (ev?.price || 0);
    }, 0);
  }, [allBookings, events]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.toLowerCase().trim();
    if (!q) return events;
    return events.filter(e =>
      e.title.toLowerCase().includes(q) ||
      (e.category || '').toLowerCase().includes(q) ||
      (e.venue || '').toLowerCase().includes(q)
    );
  }, [events, eventSearch]);

  const filteredRegistrations = useMemo(() => {
    let list = allBookings;
    if (filterEventId !== 'all') {
      list = list.filter(r => {
        const evId = r.event?._id || r.event;
        return evId === filterEventId;
      });
    }
    const q = bookingSearch.toLowerCase().trim();
    if (q) {
      list = list.filter(r =>
        (r.userName || r.name || '').toLowerCase().includes(q) ||
        (r.userEmail || r.email || '').toLowerCase().includes(q) ||
        (r.userRoll || r.roll || '').toLowerCase().includes(q) ||
        (r.passCode || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [allBookings, filterEventId, bookingSearch]);

  // Strict RBAC guard placed AFTER all hooks
  if (!isOwnerAuthenticated || ownerUser?.role !== 'owner') {
    return <Navigate to="/owner/login" replace />;
  }

  const handleLogout = () => {
    logoutOwner();
    navigate('/owner/login');
  };

  const handleOpenCreateModal = () => {
    setEditingEvent(null);
    setModalError('');
    setFormData({
      title: '',
      category: 'Tech',
      date: new Date().toISOString().split('T')[0],
      time: '10:00 AM – 05:00 PM IST',
      venue: 'ZEAL Zibacar — Central Auditorium',
      price: 0,
      capacity: 150,
      description: '',
      image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80'
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (event) => {
    setEditingEvent(event);
    setModalError('');
    setFormData({
      title: event.title,
      category: event.category || 'Tech',
      date: event.date || '',
      time: event.time || '10:00 AM – 05:00 PM IST',
      venue: event.venue || '',
      price: event.price || 0,
      capacity: event.capacity || 100,
      description: event.description || '',
      image: event.image || ''
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!formData.title.trim()) {
      setModalError('Event title is required.');
      return;
    }

    try {
      if (editingEvent) {
        await updateEvent(editingEvent._id || editingEvent.id, formData);
      } else {
        await addEvent(formData);
      }
      setIsModalOpen(false);
    } catch (err) {
      setModalError(err.message || 'Operation failed');
    }
  };

  const confirmDeleteEvent = async () => {
    if (!deleteTarget) return;
    setDashboardError('');
    try {
      await deleteEvent(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDashboardError(err.message || 'Failed to delete event');
      setDeleteTarget(null);
    }
  };

  const handleVerifyPass = async (e) => {
    e.preventDefault();
    setVerifyFeedback(null);
    if (!verifyCodeInput.trim()) return;

    try {
      const res = await verifyPassCodeCheckIn(verifyCodeInput.trim());
      setVerifyFeedback({
        type: 'success',
        text: `${res.message} — ${res.booking.userName} (${res.booking.userRoll})`
      });
      setVerifyCodeInput('');
    } catch (err) {
      setVerifyFeedback({
        type: 'error',
        text: err.message || 'Invalid pass code'
      });
    }
  };

  const handleExportCSV = () => {
    const headers = ['Pass Code', 'Student Name', 'Email', 'Roll No', 'Department', 'Event', 'Checked In', 'Booked At'];
    const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;

    const rows = filteredRegistrations.map(reg => {
      const ev = reg.event || events.find(e => (e._id || e.id) === reg.event) || { title: 'Campus Event' };
      return [
        reg.passCode,
        reg.userName || reg.name,
        reg.userEmail || reg.email,
        reg.userRoll || reg.roll,
        reg.userDept || reg.dept,
        ev.title,
        reg.checkedIn ? 'YES' : 'NO',
        reg.bookedAt || ''
      ].map(escapeCsv).join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `evntra-attendees-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleSound = () => {
    const next = setNotificationSoundEnabled(!soundEnabled);
    setSoundEnabled(next);
    if (next) {
      playBookingNotificationSound({ force: true });
    }
  };

  return (
    <div className="owner-dashboard-container">
      {recentNotification && (
        <div className="socket-toast-alert">
          <div className="socket-toast-icon">
            <Radio size={20} className="pulse-signal" />
          </div>
          <div className="socket-toast-content">
            <div className="socket-toast-title">
              Instant Booking Notification
            </div>
            <div className="socket-toast-msg">
              {recentNotification.message}
            </div>
            <div className="socket-toast-time">
              Code: <strong className="mono-text">{recentNotification.passCode}</strong>
            </div>
          </div>
          <button className="socket-toast-close" onClick={clearRecentNotification}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="owner-top-bar">
        <div className="owner-brand-info">
          <div className="owner-avatar-shield">
            <ShieldCheck size={24} style={{ color: 'var(--brand-light)' }} />
          </div>
          <div>
            <div className="owner-name-row">
              <span className="owner-welcome">Organizing Lead:</span>
              <span className="owner-badge-tag">{ownerUser?.name}</span>
              <span className="live-socket-badge">
                <span className="dot-live" />
                <span>Realtime Active</span>
              </span>
            </div>
            <div className="owner-college-tag">
              ZEAL Zibacar &bull; Faculty Event Administrator &bull; {ownerUser?.email}
            </div>
          </div>
        </div>

        <div className="owner-top-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleToggleSound}
            title={soundEnabled ? 'Mute registration alert sound' : 'Enable registration alert sound'}
          >
            {soundEnabled ? <Volume2 size={16} style={{ color: 'var(--accent-cyan)' }} /> : <VolumeX size={16} />}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>

          <button
            className="btn btn-outline btn-sm notif-bell-btn"
            onClick={() => setShowNotifDrawer(!showNotifDrawer)}
            title="View Real-Time Notifications"
          >
            <Bell size={16} />
            <span>Alerts</span>
            {unreadNotifsCount > 0 && (
              <span className="notif-count-badge">{unreadNotifsCount}</span>
            )}
          </button>

          <Link to="/" className="btn btn-outline btn-sm">
            Public Website
          </Link>
          <button onClick={handleLogout} className="btn btn-outline btn-sm">
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {dashboardError && (
        <div className="alert-box alert-error">
          <AlertCircle size={16} />
          <span>{dashboardError}</span>
        </div>
      )}

      {showNotifDrawer && (
        <div className="notif-drawer-overlay" onClick={() => setShowNotifDrawer(false)}>
          <div className="notif-drawer" onClick={e => e.stopPropagation()}>
            <div className="notif-drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Bell size={18} style={{ color: 'var(--accent-cyan)' }} />
                <h3>Real-Time Notifications</h3>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={markAllNotificationsRead}
                  title="Mark all as read"
                >
                  <Check size={14} />
                  <span>Mark Read</span>
                </button>
                <button className="btn-icon" onClick={() => setShowNotifDrawer(false)}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="notif-drawer-list">
              {notifications.length > 0 ? (
                notifications.map(notif => (
                  <div key={notif._id || notif.id} className={`notif-item ${!notif.read ? 'notif-unread' : ''}`}>
                    <div className="notif-item-top">
                      <span className="notif-pill">NEW BOOKING</span>
                      <span className="notif-time mono-text">
                        {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="notif-item-msg">{notif.message}</p>
                    <div className="notif-item-sub">
                      <span>Pass: <code className="mono-text">{notif.passCode}</code></span>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
                  No notifications recorded yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon-wrap" style={{ background: 'rgba(109,74,255,0.15)', color: 'var(--brand-light)' }}>
            <Calendar size={22} />
          </div>
          <div className="kpi-content">
            <div className="kpi-label">Total Events</div>
            <div className="kpi-val">{totalEvents}</div>
            <div className="kpi-sub">Published on Catalog</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-wrap" style={{ background: 'rgba(0,229,255,0.15)', color: 'var(--accent-cyan)' }}>
            <Ticket size={22} />
          </div>
          <div className="kpi-content">
            <div className="kpi-label">Total Registrations</div>
            <div className="kpi-val">{totalBookings}</div>
            <div className="kpi-sub">Real-Time Attendee Count</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-wrap" style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--accent-emerald)' }}>
            <CheckCircle2 size={22} />
          </div>
          <div className="kpi-content">
            <div className="kpi-label">Checked In</div>
            <div className="kpi-val">{checkedInCount} <span style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>({checkInRate}%)</span></div>
            <div className="kpi-sub">Verified at Reception</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-wrap" style={{ background: 'rgba(245,158,11,0.15)', color: 'var(--accent-amber)' }}>
            <DollarSign size={22} />
          </div>
          <div className="kpi-content">
            <div className="kpi-label">Bookings Volume</div>
            <div className="kpi-val">₹{totalRevenue.toLocaleString()}</div>
            <div className="kpi-sub">Estimated Gross Revenue</div>
          </div>
        </div>
      </div>

      {/* Tabs Row */}
      <div className="dashboard-tabs-row">
        <div className="tabs-pill-box">
          <button
            className={`dash-tab ${activeTab === 'events' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('events')}
          >
            <Calendar size={16} />
            <span>Manage Events ({totalEvents})</span>
          </button>

          <button
            className={`dash-tab ${activeTab === 'bookings' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            <Users size={16} />
            <span>Manage Attendees &amp; Bookings ({totalBookings})</span>
          </button>
        </div>

        {activeTab === 'events' ? (
          <button className="btn btn-primary" onClick={handleOpenCreateModal}>
            <Plus size={16} />
            <span>Add New Campus Event</span>
          </button>
        ) : (
          <button className="btn btn-outline" onClick={handleExportCSV} disabled={filteredRegistrations.length === 0}>
            <Download size={16} />
            <span>Export Roster CSV</span>
          </button>
        )}
      </div>

      {/* TAB 1: Events Management */}
      {activeTab === 'events' && (
        <div className="dashboard-content-panel">
          <div className="table-controls-bar">
            <div className="table-search-box">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search events by title, venue, category..."
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
              />
            </div>
            <div className="subtle-note">
              Showing {filteredEvents.length} of {events.length} events
            </div>
          </div>

          <div className="table-card">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Category</th>
                  <th>Date &amp; Time</th>
                  <th>Campus Venue</th>
                  <th>Pass Price</th>
                  <th>Capacity</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map(event => {
                  const evId = event._id || event.id;
                  const regCount = allBookings.filter(r => (r.event?._id || r.event) === evId).length;

                  const handleToggleSound = () => {
    const next = setNotificationSoundEnabled(!soundEnabled);
    setSoundEnabled(next);
    if (next) {
      playBookingNotificationSound({ force: true });
    }
  };

  return (
                    <tr key={evId}>
                      <td>
                        <div className="table-event-cell">
                          <img
                            src={event.image}
                            alt=""
                            className="table-event-thumb"
                            onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=100'; }}
                          />
                          <div>
                            <div className="table-title">{event.title}</div>
                            <div className="table-sub">{regCount} Registered</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="table-category-tag">{event.category}</span>
                      </td>
                      <td>
                        <div className="table-meta-text">{event.date}</div>
                        <div className="table-meta-sub">{event.time}</div>
                      </td>
                      <td>
                        <span className="table-venue-text" title={event.venue}>{event.venue}</span>
                      </td>
                      <td>
                        <strong style={{ color: event.price > 0 ? 'var(--accent-cyan)' : 'var(--accent-emerald)' }}>
                          {event.price > 0 ? `₹${event.price}` : 'FREE'}
                        </strong>
                      </td>
                      <td>
                        <span>{event.capacity || 100}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="table-action-btns">
                          <button
                            className="btn-icon"
                            title="Edit Event"
                            onClick={() => handleOpenEditModal(event)}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            className="btn-icon btn-danger"
                            title="Delete Event"
                            onClick={() => setDeleteTarget({ id: evId, title: event.title })}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Bookings & Quick Verify */}
      {activeTab === 'bookings' && (
        <div className="dashboard-content-panel">
          {/* Quick Pass Verification Bar */}
          <form onSubmit={handleVerifyPass} className="verify-pass-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: 1, minWidth: '240px' }}>
              <QrCode size={18} style={{ color: 'var(--accent-cyan)' }} />
              <input
                type="text"
                value={verifyCodeInput}
                onChange={(e) => setVerifyCodeInput(e.target.value)}
                placeholder="Scan or type Pass Code (e.g. PASS-EVNT-1-9812-01) for instant check-in..."
                className="form-control"
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              <CheckCircle2 size={15} />
              <span>Verify &amp; Check In</span>
            </button>
          </form>

          {verifyFeedback && (
            <div className={`alert-box ${verifyFeedback.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {verifyFeedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{verifyFeedback.text}</span>
            </div>
          )}

          <div className="table-controls-bar">
            <div className="table-search-box">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search by student name, roll no, email, or pass code..."
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
              />
            </div>

            <div className="table-filter-group">
              <label style={{ marginRight: '0.5rem', fontSize: '0.82rem', color: 'var(--ink-soft)' }}>Event Filter:</label>
              <select
                value={filterEventId}
                onChange={(e) => setFilterEventId(e.target.value)}
                className="table-select"
              >
                <option value="all">All Events ({allBookings.length})</option>
                {events.map(e => (
                  <option key={e._id || e.id} value={e._id || e.id}>{e.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-card">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Pass Code &amp; Student</th>
                  <th>Roll / PRN</th>
                  <th>Department</th>
                  <th>Associated Event</th>
                  <th>Check-In Status</th>
                  <th style={{ textAlign: 'right' }}>Reception Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredRegistrations.length > 0 ? (
                  filteredRegistrations.map(reg => {
                    const ev = reg.event || events.find(e => (e._id || e.id) === reg.event) || { title: 'Campus Event' };
                    const handleToggleSound = () => {
    const next = setNotificationSoundEnabled(!soundEnabled);
    setSoundEnabled(next);
    if (next) {
      playBookingNotificationSound({ force: true });
    }
  };

  return (
                      <tr key={reg._id || reg.id}>
                        <td>
                          <div>
                            <span className="pass-code-chip mono-text">{reg.passCode}</span>
                            <div className="table-student-name">{reg.userName || reg.name}</div>
                            <div className="table-student-email">{reg.userEmail || reg.email}</div>
                          </div>
                        </td>
                        <td>
                          <span className="mono-text" style={{ color: 'var(--brand-light)', fontWeight: 600 }}>
                            {reg.userRoll || reg.roll}
                          </span>
                        </td>
                        <td>
                          <span className="table-dept">{reg.userDept || reg.dept}</span>
                        </td>
                        <td>
                          <span className="table-event-label" title={ev.title}>{ev.title}</span>
                        </td>
                        <td>
                          <span className={`status-pill ${reg.checkedIn ? 'status-green' : 'status-yellow'}`}>
                            {reg.checkedIn ? 'CHECKED IN' : 'RESERVED'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className={`btn btn-sm ${reg.checkedIn ? 'btn-outline' : 'btn-checkin'}`}
                            onClick={() => toggleCheckIn(reg._id || reg.id)}
                            title="Toggle reception check-in status"
                          >
                            <CheckCircle2 size={13} />
                            <span>{reg.checkedIn ? 'Mark Pending' : 'Check In'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--ink-muted)' }}>
                      No attendee registrations found matching the filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal for Add / Edit Event */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="modal-dialog modal-md" onClick={e => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setIsModalOpen(false)}>
              <X size={20} />
            </button>

            <div className="modal-header-section">
              <span className="badge-pill-brand">
                {editingEvent ? 'Update Event' : 'Create Event'}
              </span>
              <h2 className="modal-header-title">
                {editingEvent ? 'Edit Campus Event' : 'New ZEAL Zibacar Event'}
              </h2>
            </div>

            {modalError && (
              <div className="alert-box alert-error" style={{ marginTop: '0.75rem' }}>
                <AlertCircle size={15} />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="dashboard-form" style={{ marginTop: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Event Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. AI Innovation Summit 2026"
                  className="form-control"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="form-control"
                  >
                    <option value="Tech">Tech</option>
                    <option value="Workshop">Workshop</option>
                    <option value="Seminar">Seminar</option>
                    <option value="Cultural">Cultural</option>
                    <option value="Sports">Sports</option>
                    <option value="Art">Art</option>
                    <option value="Business">Business</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Event Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Event Timing</label>
                <input
                  type="text"
                  value={formData.time}
                  onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                  placeholder="10:00 AM – 05:00 PM IST"
                  className="form-control"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Pass Price (INR ₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Max Seating Capacity</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: Number(e.target.value) })}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Venue / Hall Location</label>
                <input
                  type="text"
                  value={formData.venue}
                  onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                  placeholder="ZEAL Zibacar — Central Auditorium"
                  className="form-control"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Image Banner URL</label>
                <input
                  type="url"
                  value={formData.image}
                  onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="form-control"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description &amp; Highlights</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Provide comprehensive details about this campus event..."
                  className="form-control"
                />
              </div>

              <div className="form-actions-bar">
                <button type="button" className="btn btn-outline" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingEvent ? 'Save Changes' : 'Publish & Broadcast Live'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Event Deletion */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal-dialog modal-md" onClick={e => e.stopPropagation()} style={{ maxWidth: '430px' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.5rem' }}>
              Delete Event?
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--ink-soft)', marginBottom: '1.5rem' }}>
              Are you sure you want to permanently remove <strong>{deleteTarget.title}</strong> and all of its associated student bookings?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: 'var(--accent-rose)', color: '#fff' }}
                onClick={confirmDeleteEvent}
              >
                <Trash2 size={15} />
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OwnerDashboard;
