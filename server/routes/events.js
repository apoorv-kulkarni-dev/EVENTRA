const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const { memoryStore } = require('../utils/dbStore');
const {
  supabasePublic,
  getSupabaseClientForRequest,
  isSupabaseConfigured
} = require('../utils/supabaseClient');
const { verifyToken, requireRole } = require('../middleware/auth');

const normalizeEvent = (ev, bookedCountOverride) => {
  const plain = typeof ev.toObject === 'function' ? ev.toObject() : { ...ev };
  const eventId = String(plain._id || plain.id);
  return {
    ...plain,
    _id: eventId,
    id: eventId,
    price: Number(plain.price) || 0,
    capacity: Number(plain.capacity) || 150,
    bookedCount: bookedCountOverride !== undefined ? bookedCountOverride : (plain.bookedCount || 0)
  };
};

// 1. GET /api/events — Public: Browse all events
router.get('/', async (req, res) => {
  try {
    if (isSupabaseConfigured) {
      const client = getSupabaseClientForRequest() || supabasePublic;
      const { data: events, error } = await client
        .from('events')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(events)) {
        const countsMap = {};
        const { data: rpcCounts, error: rpcErr } = await client.rpc('get_event_booking_counts');
        if (!rpcErr && Array.isArray(rpcCounts)) {
          rpcCounts.forEach(row => {
            countsMap[String(row.event_id)] = Number(row.booked_count) || 0;
          });
        } else {
          const { data: bookings } = await client
            .from('bookings')
            .select('event_id');

          (bookings || []).forEach(b => {
            const eid = String(b.event_id);
            countsMap[eid] = (countsMap[eid] || 0) + 1;
          });
        }

        return res.status(200).json({
          events: events.map(ev => normalizeEvent(ev, countsMap[String(ev.id)] || 0))
        });
      }
    }

    if (mongoose.connection.readyState === 1) {
      const events = await Event.find().sort({ createdAt: -1 });
      const bookingCounts = await Booking.aggregate([
        { $group: { _id: '$event', count: { $sum: 1 } } }
      ]);
      const countsMap = {};
      bookingCounts.forEach(b => {
        countsMap[b._id.toString()] = b.count;
      });

      const enrichedEvents = events.map(ev =>
        normalizeEvent(ev, countsMap[ev._id.toString()] || 0)
      );

      return res.status(200).json({ events: enrichedEvents });
    }

    const events = memoryStore.getEvents().map(ev => normalizeEvent(ev));
    return res.status(200).json({ events });
  } catch (err) {
    console.warn('Events query fallback:', err.message);
    const events = memoryStore.getEvents().map(ev => normalizeEvent(ev));
    res.status(200).json({ events });
  }
});

// 2. GET /api/events/:id — Public: View event details
router.get('/:id', async (req, res) => {
  try {
    if (isSupabaseConfigured) {
      const client = getSupabaseClientForRequest() || supabasePublic;
      const { data: event, error } = await client
        .from('events')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (error || !event) {
        return res.status(404).json({ error: 'Event not found' });
      }

      const { count } = await client
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', event.id);

      return res.status(200).json({ event: normalizeEvent(event, count || 0) });
    }

    if (mongoose.connection.readyState === 1) {
      const event = await Event.findById(req.params.id);
      if (!event) {
        return res.status(404).json({ error: 'Event not found' });
      }
      const bookedCount = await Booking.countDocuments({ event: event._id });
      return res.status(200).json({ event: normalizeEvent(event, bookedCount) });
    }

    const event = memoryStore.getEventById(req.params.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    return res.status(200).json({ event: normalizeEvent(event) });
  } catch {
    const event = memoryStore.getEventById(req.params.id);
    if (event) return res.status(200).json({ event: normalizeEvent(event) });
    res.status(404).json({ error: 'Event not found' });
  }
});

// 3. POST /api/events — Protected: Owner Only (Create Event)
router.post('/', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    const { title, description, category, date, time, venue, price, capacity, image } = req.body;

    if (!title || !date) {
      return res.status(400).json({ error: 'Event title and date are required' });
    }

    const payload = {
      title: title.trim(),
      description: (description || '').trim(),
      category: category || 'Tech',
      date: date.trim(),
      time: (time || '10:00 AM – 05:00 PM IST').trim(),
      venue: (venue || 'ZEAL Zibacar — Central Auditorium').trim(),
      price: Number(price) || 0,
      capacity: Number(capacity) || 150,
      image: image || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80'
    };

    let newEvent;
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data, error } = await sbClient
        .from('events')
        .insert({ ...payload, created_by: req.user.id })
        .select('*')
        .single();
      if (error) {
        return res.status(400).json({ error: error.message });
      }
      newEvent = data;
    } else if (mongoose.connection.readyState === 1) {
      newEvent = (await Event.create({ ...payload, createdBy: req.user.id })).toObject();
    } else {
      newEvent = memoryStore.createEvent({ ...payload, createdBy: req.user.id });
    }

    const normalized = normalizeEvent(newEvent, 0);

    const io = req.app.get('io');
    if (io) {
      io.emit('event:created', normalized);
    }

    res.status(201).json({
      message: 'Event created and published successfully',
      event: normalized
    });
  } catch (err) {
    console.error('Create event error:', err);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// 4. PUT /api/events/:id — Protected: Owner Only (Edit Event)
router.put('/:id', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    const { title, description, category, date, time, venue, price, capacity, image } = req.body;
    const updates = {
      ...(title && { title: title.trim() }),
      ...(description !== undefined && { description: description.trim() }),
      ...(category && { category }),
      ...(date && { date: date.trim() }),
      ...(time && { time: time.trim() }),
      ...(venue && { venue: venue.trim() }),
      ...(price !== undefined && { price: Number(price) }),
      ...(capacity !== undefined && { capacity: Number(capacity) }),
      ...(image && { image })
    };

    let payload;
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: updatedEvent, error } = await sbClient
        .from('events')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();

      if (error) return res.status(400).json({ error: error.message });
      if (!updatedEvent) return res.status(404).json({ error: 'Event not found' });

      const { count } = await sbClient
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', updatedEvent.id);

      payload = normalizeEvent(updatedEvent, count || 0);
    } else if (mongoose.connection.readyState === 1) {
      const updatedEvent = await Event.findByIdAndUpdate(
        req.params.id,
        { ...updates, updatedAt: new Date() },
        { new: true }
      );
      if (!updatedEvent) return res.status(404).json({ error: 'Event not found' });

      const bookedCount = await Booking.countDocuments({ event: updatedEvent._id });
      payload = normalizeEvent(updatedEvent, bookedCount);
    } else {
      const updated = memoryStore.updateEvent(req.params.id, updates);
      if (!updated) return res.status(404).json({ error: 'Event not found' });
      payload = normalizeEvent(updated);
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('event:updated', payload);
    }

    res.status(200).json({
      message: 'Event updated successfully',
      event: payload
    });
  } catch (err) {
    console.error('Update event error:', err);
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// 5. DELETE /api/events/:id — Protected: Owner Only (Delete Event)
router.delete('/:id', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: deleted, error } = await sbClient
        .from('events')
        .delete()
        .eq('id', req.params.id)
        .select('id')
        .maybeSingle();

      if (error) return res.status(400).json({ error: error.message });
      if (!deleted) return res.status(404).json({ error: 'Event not found' });
    } else if (mongoose.connection.readyState === 1) {
      const event = await Event.findByIdAndDelete(req.params.id);
      if (!event) {
        return res.status(404).json({ error: 'Event not found' });
      }
      await Booking.deleteMany({ event: event._id });
    } else {
      const deleted = memoryStore.deleteEvent(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: 'Event not found' });
      }
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('event:deleted', req.params.id);
    }

    res.status(200).json({ message: 'Event and associated bookings deleted successfully' });
  } catch (err) {
    console.error('Delete event error:', err);
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

module.exports = router;
