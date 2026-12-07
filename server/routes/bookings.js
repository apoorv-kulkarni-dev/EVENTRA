const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Event = require('../models/Event');
const Notification = require('../models/Notification');
const { memoryStore } = require('../utils/dbStore');
const {
  getSupabaseClientForRequest,
  isSupabaseConfigured,
  isSupabaseAdminConfigured,
  supabaseAdmin
} = require('../utils/supabaseClient');
const { verifyToken, optionalAuth, requireRole } = require('../middleware/auth');

const extractPassCode = (input) => {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('?')) {
    try {
      const parsed = new URL(trimmed.startsWith('http') ? trimmed : `http://localhost${trimmed.startsWith('/') ? '' : '/'}${trimmed}`);
      const qCode = parsed.searchParams.get('code') || parsed.searchParams.get('passCode');
      if (qCode) return qCode.trim().toUpperCase();
      const segs = parsed.pathname.split('/').filter(Boolean);
      const last = segs[segs.length - 1] || '';
      if (last && last.toLowerCase() !== 'verify') return decodeURIComponent(last).trim().toUpperCase();
    } catch {
      // Fallback to raw trimmed value
    }
  }
  return trimmed.toUpperCase();
};

const maskAttendeeName = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Registered Student';
  return parts
    .map((p) => (p.length <= 1 ? p : `${p[0]}${'*'.repeat(Math.min(4, p.length - 1))}`))
    .join(' ');
};

const normalizeSupabaseBooking = (b) => {
  const ev = b.events || b.event || null;
  const normalizedEvent = ev && typeof ev === 'object'
    ? {
        ...ev,
        _id: String(ev.id || ev._id),
        id: String(ev.id || ev._id)
      }
    : b.event_id;

  return {
    _id: String(b.id),
    id: String(b.id),
    event: normalizedEvent,
    user: String(b.user_id),
    userName: b.user_name,
    userEmail: b.user_email,
    userRoll: b.user_roll,
    userDept: b.user_dept,
    userPhone: b.user_phone || '',
    passCode: b.pass_code,
    checkedIn: Boolean(b.checked_in),
    bookedAt: b.booked_at
  };
};

const normalizeBooking = (b) => {
  if (b && b.pass_code !== undefined) {
    return normalizeSupabaseBooking(b);
  }
  const plain = typeof b.toObject === 'function' ? b.toObject() : { ...b };
  const bookingId = String(plain._id || plain.id);
  let eventField = plain.event;
  if (eventField && typeof eventField === 'object' && (eventField._id || eventField.id)) {
    const evId = String(eventField._id || eventField.id);
    eventField = { ...eventField, _id: evId, id: evId };
  }
  return {
    ...plain,
    _id: bookingId,
    id: bookingId,
    event: eventField
  };
};

// 1. POST /api/bookings — Student ('user') books an event scoped to req.user.id
router.post('/', verifyToken, requireRole('user'), async (req, res) => {
  try {
    const { eventId, roll, dept, phone, name } = req.body;

    if (!eventId) {
      return res.status(400).json({ error: 'Event ID is required' });
    }

    let event;
    let currentBookingsCount = 0;

    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: evData, error: evErr } = await sbClient
        .from('events')
        .select('*')
        .eq('id', eventId)
        .maybeSingle();

      if (evErr || !evData) return res.status(404).json({ error: 'Event not found' });
      event = evData;

      const { data: rpcCounts, error: rpcErr } = await sbClient.rpc('get_event_booking_counts');
      if (!rpcErr && Array.isArray(rpcCounts)) {
        const match = rpcCounts.find((r) => String(r.event_id) === String(event.id));
        currentBookingsCount = Number(match?.booked_count) || 0;
      } else {
        const { count } = await sbClient
          .from('bookings')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', event.id);
        currentBookingsCount = count || 0;
      }

      if (event.capacity && currentBookingsCount >= event.capacity) {
        return res.status(400).json({ error: 'Event is fully booked (Sold Out)' });
      }

      const { data: already } = await sbClient
        .from('bookings')
        .select('id')
        .eq('event_id', event.id)
        .eq('user_id', req.user.id)
        .maybeSingle();

      if (already) {
        return res.status(409).json({ error: 'You have already booked a pass for this event' });
      }
    } else if (mongoose.connection.readyState === 1) {
      event = await Event.findById(eventId);
      if (!event) return res.status(404).json({ error: 'Event not found' });
      currentBookingsCount = await Booking.countDocuments({ event: event._id });

      if (event.capacity && currentBookingsCount >= event.capacity) {
        return res.status(400).json({ error: 'Event is fully booked (Sold Out)' });
      }

      const already = await Booking.findOne({ event: event._id, user: req.user.id });
      if (already) {
        return res.status(409).json({ error: 'You have already booked a pass for this event' });
      }
    } else {
      event = memoryStore.getEventById(eventId);
      if (!event) return res.status(404).json({ error: 'Event not found' });
      currentBookingsCount = event.bookedCount || 0;

      if (event.capacity && currentBookingsCount >= event.capacity) {
        return res.status(400).json({ error: 'Event is fully booked (Sold Out)' });
      }

      const targetEventId = String(event._id || event.id);
      const already = memoryStore
        .getUserBookings(req.user.id)
        .find(b => String(b.event?._id || b.event?.id || b.event) === targetEventId);
      if (already) {
        return res.status(409).json({ error: 'You have already booked a pass for this event' });
      }
    }

    const eventSuffix = String(event._id || event.id).slice(-4).toUpperCase();
    const randSuffix = Math.floor(1000 + Math.random() * 9000);
    const passCode = `PASS-EVNT-${eventSuffix}-${randSuffix}-${String(currentBookingsCount + 1).padStart(2, '0')}`;

    const studentName = req.user.name || name;
    const studentEmail = req.user.email;
    const studentRoll = (roll || req.user.roll || '24MCA105').toUpperCase();
    const studentDept = dept || req.user.dept || 'Computer Applications';
    const studentPhone = phone || req.user.phone || '';
    const notificationMessage = `${studentName} (${studentRoll}) booked a pass for "${event.title}"`;

    let booking;
    let notification;

    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: createdBk, error: bkErr } = await sbClient
        .from('bookings')
        .insert({
          event_id: event.id,
          user_id: req.user.id,
          user_name: studentName,
          user_email: studentEmail,
          user_roll: studentRoll,
          user_dept: studentDept,
          user_phone: studentPhone,
          pass_code: passCode,
          checked_in: false
        })
        .select('*, events(*)')
        .single();

      if (bkErr) {
        if (bkErr.code === '23505') {
          return res.status(409).json({ error: 'You have already booked a pass for this event' });
        }
        return res.status(400).json({ error: bkErr.message });
      }
      booking = createdBk;

      const { data: createdNotif } = await sbClient
        .from('notifications')
        .insert({
          type: 'NEW_BOOKING',
          message: notificationMessage,
          event_id: event.id,
          event_title: event.title,
          booking_id: createdBk.id,
          user_name: studentName,
          user_email: studentEmail,
          pass_code: passCode,
          read: false
        })
        .select('*')
        .maybeSingle();

      notification = createdNotif
        ? { ...createdNotif, _id: createdNotif.id, passCode: createdNotif.pass_code }
        : { type: 'NEW_BOOKING', message: notificationMessage, passCode };
    } else if (mongoose.connection.readyState === 1) {
      booking = await Booking.create({
        event: event._id,
        user: req.user.id,
        userName: studentName,
        userEmail: studentEmail,
        userRoll: studentRoll,
        userDept: studentDept,
        userPhone: studentPhone,
        passCode,
        checkedIn: false
      });
      await booking.populate('event');

      notification = await Notification.create({
        type: 'NEW_BOOKING',
        message: notificationMessage,
        event: event._id,
        eventTitle: event.title,
        booking: booking._id,
        userName: studentName,
        userEmail: studentEmail,
        passCode,
        read: false
      });
    } else {
      booking = memoryStore.createBooking({
        event: { ...event },
        user: req.user.id,
        userName: studentName,
        userEmail: studentEmail,
        userRoll: studentRoll,
        userDept: studentDept,
        userPhone: studentPhone,
        passCode,
        checkedIn: false
      });

      notification = memoryStore.createNotification({
        type: 'NEW_BOOKING',
        message: notificationMessage,
        event: event._id || event.id,
        eventTitle: event.title,
        booking: booking._id,
        userName: studentName,
        userEmail: studentEmail,
        passCode
      });
    }

    const normalizedBooking = normalizeBooking(booking);

    const io = req.app.get('io');
    if (io) {
      io.emit('booking:new', normalizedBooking);
      io.emit('notification:new', notification);
    }

    res.status(201).json({
      message: 'Booking confirmed successfully',
      booking: normalizedBooking,
      passCode
    });
  } catch (err) {
    console.error('Booking creation error:', err);
    res.status(500).json({ error: 'Failed to create booking' });
  }
});

// 2. GET /api/bookings/my — Student ('user') views PERSONAL bookings ONLY
router.get('/my', verifyToken, requireRole('user'), async (req, res) => {
  try {
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: bookings, error } = await sbClient
        .from('bookings')
        .select('*, events(*)')
        .eq('user_id', req.user.id)
        .order('booked_at', { ascending: false });

      if (!error && Array.isArray(bookings)) {
        return res.status(200).json({ bookings: bookings.map(normalizeBooking) });
      }
    }

    if (mongoose.connection.readyState === 1) {
      const bookings = await Booking.find({ user: req.user.id })
        .populate('event')
        .sort({ bookedAt: -1 });
      return res.status(200).json({ bookings: bookings.map(normalizeBooking) });
    }

    const bookings = memoryStore.getUserBookings(req.user.id).map(normalizeBooking);
    return res.status(200).json({ bookings });
  } catch {
    const bookings = memoryStore.getUserBookings(req.user.id).map(normalizeBooking);
    res.status(200).json({ bookings });
  }
});

// 3. GET /api/bookings/all — Owner Only: View ALL user registrations & bookings
router.get('/all', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: bookings, error } = await sbClient
        .from('bookings')
        .select('*, events(*)')
        .order('booked_at', { ascending: false });

      if (!error && Array.isArray(bookings)) {
        return res.status(200).json({ bookings: bookings.map(normalizeBooking) });
      }
    }

    if (mongoose.connection.readyState === 1) {
      const bookings = await Booking.find()
        .populate('event')
        .populate('user', 'name email roll dept')
        .sort({ bookedAt: -1 });
      return res.status(200).json({ bookings: bookings.map(normalizeBooking) });
    }

    const bookings = memoryStore.getAllBookings().map(normalizeBooking);
    return res.status(200).json({ bookings });
  } catch {
    const bookings = memoryStore.getAllBookings().map(normalizeBooking);
    res.status(200).json({ bookings });
  }
});

// 4. PATCH /api/bookings/:id/checkin — Owner Only: Toggle check-in status
router.patch('/:id/checkin', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    let booking;
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: existing } = await sbClient
        .from('bookings')
        .select('id, checked_in')
        .eq('id', req.params.id)
        .maybeSingle();

      if (!existing) return res.status(404).json({ error: 'Booking not found' });

      const { data: updated, error } = await sbClient
        .from('bookings')
        .update({ checked_in: !existing.checked_in })
        .eq('id', req.params.id)
        .select('*, events(*)')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      booking = updated;
    } else if (mongoose.connection.readyState === 1) {
      booking = await Booking.findById(req.params.id).populate('event');
      if (!booking) return res.status(404).json({ error: 'Booking not found' });
      booking.checkedIn = !booking.checkedIn;
      await booking.save();
    } else {
      booking = memoryStore.toggleCheckIn(req.params.id);
      if (!booking) return res.status(404).json({ error: 'Booking not found' });
    }

    const normalizedBooking = normalizeBooking(booking);

    const io = req.app.get('io');
    if (io) {
      io.emit('booking:updated', normalizedBooking);
    }

    res.status(200).json({
      message: `Attendee ${normalizedBooking.checkedIn ? 'checked in' : 'marked pending'}`,
      booking: normalizedBooking
    });
  } catch {
    res.status(500).json({ error: 'Failed to update check-in status' });
  }
});

// 5. POST /api/bookings/verify-pass — Owner Only: Verify & Check-In by Pass Code / QR
router.post('/verify-pass', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    const rawCode = extractPassCode(req.body.passCode);
    if (!rawCode) {
      return res.status(400).json({ error: 'Pass authentication code is required' });
    }

    let booking;
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: found } = await sbClient
        .from('bookings')
        .select('*, events(*)')
        .ilike('pass_code', rawCode)
        .maybeSingle();

      if (!found) return res.status(404).json({ error: `Pass code "${rawCode}" was not found` });

      if (!found.checked_in) {
        const { data: updated } = await sbClient
          .from('bookings')
          .update({ checked_in: true })
          .eq('id', found.id)
          .select('*, events(*)')
          .single();
        booking = updated || found;
      } else {
        booking = found;
      }
    } else if (mongoose.connection.readyState === 1) {
      booking = await Booking.findOne({ passCode: rawCode }).populate('event');
      if (!booking) return res.status(404).json({ error: `Pass code "${rawCode}" was not found` });
      if (!booking.checkedIn) {
        booking.checkedIn = true;
        await booking.save();
      }
    } else {
      booking = memoryStore.getBookingByPassCode(rawCode);
      if (!booking) return res.status(404).json({ error: `Pass code "${rawCode}" was not found` });
      if (!booking.checkedIn) {
        booking.checkedIn = true;
      }
    }

    const normalizedBooking = normalizeBooking(booking);

    const io = req.app.get('io');
    if (io) {
      io.emit('booking:updated', normalizedBooking);
    }

    res.status(200).json({
      message: `Pass ${rawCode} verified and checked in`,
      booking: normalizedBooking
    });
  } catch (err) {
    console.error('Verify pass error:', err);
    res.status(500).json({ error: 'Failed to verify pass code' });
  }
});

// 5b. GET /api/bookings/verify-status/:passCode — Role-aware Pass Verification (masks PII when unauthenticated)
router.get('/verify-status/:passCode', optionalAuth, async (req, res) => {
  try {
    const rawCode = extractPassCode(req.params.passCode);
    if (!rawCode) {
      return res.status(400).json({ error: 'Pass authentication code is required' });
    }

    const isOwner = req.user?.role === 'owner';
    const isAuthenticatedUser = Boolean(req.user);

    let booking = null;
    if (isSupabaseConfigured) {
      if (!isAuthenticatedUser && (!isSupabaseAdminConfigured || !supabaseAdmin)) {
        return res.status(200).json({
          valid: null,
          requiresLoginToVerify: true,
          passCode: rawCode,
          accessLevel: 'login_required',
          message: 'Pass detected. Sign in with a Student or Coordinator account to verify this Supabase pass.'
        });
      }

      const reader = isAuthenticatedUser
        ? getSupabaseClientForRequest(req.accessToken)
        : supabaseAdmin;

      const { data: found, error: lookupErr } = await reader
        .from('bookings')
        .select('*, events(*)')
        .ilike('pass_code', rawCode)
        .maybeSingle();

      if (lookupErr && !isAuthenticatedUser) {
        return res.status(200).json({
          valid: null,
          requiresLoginToVerify: true,
          passCode: rawCode,
          accessLevel: 'login_required',
          message: 'Pass detected. Sign in with a Student or Coordinator account to verify this Supabase pass.'
        });
      }

      booking = found || null;
    } else if (mongoose.connection.readyState === 1) {
      booking = await Booking.findOne({ passCode: rawCode }).populate('event');
    } else {
      booking = memoryStore.getBookingByPassCode(rawCode);
    }

    if (!booking) {
      return res.status(404).json({
        valid: false,
        passCode: rawCode,
        error: `No active booking found for pass code "${rawCode}"`
      });
    }

    const normalized = normalizeBooking(booking);
    const isOwnPass = Boolean(req.user && String(normalized.user) === String(req.user.id));

    if (isOwner || isOwnPass) {
      return res.status(200).json({
        valid: true,
        passCode: normalized.passCode,
        accessLevel: isOwner ? 'owner' : 'student_owner',
        canCheckIn: isOwner,
        booking: normalized
      });
    }

    // Public / cross-user QR scan: strictly mask personal contact details (email, phone, roll, full name)
    const ev = normalized.event && typeof normalized.event === 'object'
      ? {
          id: normalized.event.id || normalized.event._id,
          title: normalized.event.title,
          date: normalized.event.date,
          time: normalized.event.time,
          venue: normalized.event.venue,
          category: normalized.event.category
        }
      : { title: 'ZEAL Zibacar Campus Event' };

    return res.status(200).json({
      valid: true,
      passCode: normalized.passCode,
      accessLevel: 'public',
      canCheckIn: false,
      booking: {
        id: normalized.id,
        passCode: normalized.passCode,
        checkedIn: normalized.checkedIn,
        bookedAt: normalized.bookedAt,
        attendeeLabel: maskAttendeeName(normalized.userName),
        userDept: normalized.userDept || 'ZEAL Zibacar',
        event: ev
      }
    });
  } catch (err) {
    console.error('Verify pass status error:', err);
    res.status(500).json({ error: 'Failed to look up pass verification status' });
  }
});

// 6. DELETE /api/bookings/:id — Student cancels OWN booking or Owner removes booking
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    let targetBooking;

    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: existing } = await sbClient
        .from('bookings')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (!existing) return res.status(404).json({ error: 'Booking not found' });

      if (req.user.role !== 'owner' && String(existing.user_id) !== String(req.user.id)) {
        return res.status(403).json({ error: 'Access denied: You can only cancel your own booking' });
      }

      const { error } = await sbClient.from('bookings').delete().eq('id', req.params.id);
      if (error) return res.status(400).json({ error: error.message });

      targetBooking = { id: String(existing.id), eventId: String(existing.event_id) };
    } else if (mongoose.connection.readyState === 1) {
      const existing = await Booking.findById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Booking not found' });

      if (req.user.role !== 'owner' && String(existing.user) !== String(req.user.id)) {
        return res.status(403).json({ error: 'Access denied: You can only cancel your own booking' });
      }

      await Booking.findByIdAndDelete(req.params.id);
      targetBooking = { id: String(existing._id), eventId: String(existing.event) };
    } else {
      const existing = memoryStore.getBookingById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Booking not found' });

      if (req.user.role !== 'owner' && String(existing.user?._id || existing.user) !== String(req.user.id)) {
        return res.status(403).json({ error: 'Access denied: You can only cancel your own booking' });
      }

      memoryStore.deleteBooking(req.params.id);
      targetBooking = {
        id: String(existing._id),
        eventId: String(existing.event?._id || existing.event?.id || existing.event)
      };
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('booking:deleted', targetBooking);
    }

    res.status(200).json({
      message: 'Booking cancelled successfully',
      ...targetBooking
    });
  } catch (err) {
    console.error('Delete booking error:', err);
    res.status(500).json({ error: 'Failed to cancel booking' });
  }
});

module.exports = router;
