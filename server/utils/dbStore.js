const bcrypt = require('bcrypt');
const { CAMPUS_EVENTS_SEED } = require('./campusEventsSeed');

// Build initial seeded events from single source of truth
const SEED_EVENTS = CAMPUS_EVENTS_SEED.map((ev, index) => ({
  _id: `evt_${index + 1}`,
  id: `evt_${index + 1}`,
  ...ev,
  bookedCount: 0,
  createdAt: new Date(Date.now() - (CAMPUS_EVENTS_SEED.length - index) * 60000).toISOString()
}));

class MemoryStore {
  constructor() {
    this.events = SEED_EVENTS.map(ev => ({ ...ev }));
    this.users = [];
    this.bookings = [];
    this.notifications = [];
    this.initDefaultUsers();
  }

  initDefaultUsers() {
    const ownerHash = bcrypt.hashSync('123456', 10);
    this.users.push({
      _id: 'usr_owner_cr7',
      name: 'Apoorv Kulkarni',
      email: 'apoorvkulkarni57@gmail.com',
      password: ownerHash,
      role: 'owner',
      roll: 'FAC-OWNER',
      dept: 'ZEAL Zibacar Organizing Lead',
      phone: '+91 98220 00007',
      resetTokenHash: null,
      resetTokenExpires: null,
      createdAt: new Date().toISOString()
    });

    const studentHash = bcrypt.hashSync('student123', 10);
    const demoStudent = {
      _id: 'usr_student_demo',
      name: 'Aarav Deshmukh',
      email: 'student@zibacar.in',
      password: studentHash,
      role: 'user',
      roll: '24MCA105',
      dept: 'MCA Department',
      phone: '+91 98765 43210',
      resetTokenHash: null,
      resetTokenExpires: null,
      createdAt: new Date().toISOString()
    };
    this.users.push(demoStudent);

    const initialBooking = {
      _id: 'bk_demo_1',
      event: { ...this.events[0] },
      user: demoStudent._id,
      userName: demoStudent.name,
      userEmail: demoStudent.email,
      userRoll: demoStudent.roll,
      userDept: demoStudent.dept,
      userPhone: demoStudent.phone,
      passCode: 'PASS-EVNT-1-9812-01',
      checkedIn: true,
      bookedAt: new Date(Date.now() - 3600000).toISOString()
    };
    this.bookings.push(initialBooking);

    this.notifications.push({
      _id: 'notif_1',
      type: 'NEW_BOOKING',
      message: 'Aarav Deshmukh (24MCA105) booked a pass for "TechFest 2026 — ZEAL Zibacar National Tech Summit"',
      event: this.events[0]._id,
      eventTitle: this.events[0].title,
      booking: initialBooking._id,
      userName: demoStudent.name,
      userEmail: demoStudent.email,
      passCode: initialBooking.passCode,
      read: false,
      createdAt: new Date().toISOString()
    });
  }

  // Events
  getEvents() {
    return this.events.map(e => ({
      ...e,
      bookedCount: this.bookings.filter(b => String(b.event?._id || b.event?.id || b.event) === String(e._id)).length
    }));
  }

  getEventById(id) {
    const e = this.events.find(ev => String(ev._id) === String(id) || String(ev.id) === String(id));
    if (!e) return null;
    return {
      ...e,
      bookedCount: this.bookings.filter(b => String(b.event?._id || b.event?.id || b.event) === String(e._id)).length
    };
  }

  createEvent(data) {
    const newId = `evt_${Date.now()}`;
    const newEvent = {
      _id: newId,
      id: newId,
      ...data,
      bookedCount: 0,
      createdAt: new Date().toISOString()
    };
    this.events.unshift(newEvent);
    return newEvent;
  }

  updateEvent(id, data) {
    const idx = this.events.findIndex(e => String(e._id) === String(id) || String(e.id) === String(id));
    if (idx === -1) return null;
    this.events[idx] = { ...this.events[idx], ...data, updatedAt: new Date().toISOString() };
    return this.events[idx];
  }

  deleteEvent(id) {
    const before = this.events.length;
    this.events = this.events.filter(e => String(e._id) !== String(id) && String(e.id) !== String(id));
    this.bookings = this.bookings.filter(b => String(b.event?._id || b.event?.id || b.event) !== String(id));
    return this.events.length < before;
  }

  // Users
  getUserByEmail(email) {
    const clean = (email || '').trim().toLowerCase();
    return this.users.find(u => u.email.toLowerCase() === clean);
  }

  getUserById(id) {
    return this.users.find(u => String(u._id) === String(id));
  }

  createUser(userData) {
    const newUser = {
      _id: `usr_${Date.now()}`,
      resetTokenHash: null,
      resetTokenExpires: null,
      ...userData,
      createdAt: new Date().toISOString()
    };
    this.users.push(newUser);
    return newUser;
  }

  updateUser(id, updates) {
    const idx = this.users.findIndex(u => String(u._id) === String(id));
    if (idx === -1) return null;
    this.users[idx] = { ...this.users[idx], ...updates };
    return this.users[idx];
  }

  setResetToken(email, tokenHash, expiresAt) {
    const user = this.getUserByEmail(email);
    if (!user) return null;
    user.resetTokenHash = tokenHash;
    user.resetTokenExpires = expiresAt;
    return user;
  }

  // Bookings
  createBooking(bookingData) {
    const newBooking = {
      _id: `bk_${Date.now()}`,
      ...bookingData,
      bookedAt: new Date().toISOString()
    };
    this.bookings.unshift(newBooking);

    const ev = this.events.find(e => String(e._id) === String(newBooking.event?._id || newBooking.event));
    if (ev) {
      ev.bookedCount = (ev.bookedCount || 0) + 1;
    }

    return newBooking;
  }

  getBookingById(id) {
    return this.bookings.find(b => String(b._id) === String(id));
  }

  getBookingByPassCode(passCode) {
    const clean = (passCode || '').trim().toUpperCase();
    return this.bookings.find(b => String(b.passCode).toUpperCase() === clean);
  }

  deleteBooking(id) {
    const idx = this.bookings.findIndex(b => String(b._id) === String(id));
    if (idx === -1) return null;
    const [removed] = this.bookings.splice(idx, 1);
    return removed;
  }

  getUserBookings(userId) {
    return this.bookings.filter(b => String(b.user?._id || b.user) === String(userId));
  }

  getAllBookings() {
    return [...this.bookings];
  }

  toggleCheckIn(bookingId) {
    const booking = this.bookings.find(b => String(b._id) === String(bookingId));
    if (!booking) return null;
    booking.checkedIn = !booking.checkedIn;
    return booking;
  }

  // Notifications
  getNotifications() {
    return [...this.notifications];
  }

  createNotification(notifData) {
    const newNotif = {
      _id: `notif_${Date.now()}`,
      ...notifData,
      read: false,
      createdAt: new Date().toISOString()
    };
    this.notifications.unshift(newNotif);
    return newNotif;
  }

  markAllNotificationsRead() {
    this.notifications.forEach(n => { n.read = true; });
  }

  markNotificationRead(id) {
    const n = this.notifications.find(item => String(item._id) === String(id));
    if (n) n.read = true;
    return n;
  }
}

const memoryStore = new MemoryStore();

module.exports = { memoryStore };
