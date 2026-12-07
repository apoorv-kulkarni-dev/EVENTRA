const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const { memoryStore } = require('../utils/dbStore');
const { getSupabaseClientForRequest, isSupabaseConfigured } = require('../utils/supabaseClient');
const { verifyToken, requireRole } = require('../middleware/auth');

const normalizeNotification = (n) => {
  const plain = typeof n.toObject === 'function' ? n.toObject() : { ...n };
  const notifId = String(plain._id || plain.id);
  return {
    ...plain,
    _id: notifId,
    id: notifId,
    eventTitle: plain.eventTitle || plain.event_title || '',
    userName: plain.userName || plain.user_name || '',
    userEmail: plain.userEmail || plain.user_email || '',
    passCode: plain.passCode || plain.pass_code || '',
    createdAt: plain.createdAt || plain.created_at
  };
};

// 1. GET /api/notifications — Owner Only: View all notifications
router.get('/', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data: notifications, error } = await sbClient
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && Array.isArray(notifications)) {
        const unreadCount = notifications.filter(n => !n.read).length;
        return res.status(200).json({
          notifications: notifications.map(normalizeNotification),
          unreadCount
        });
      }
    }

    if (mongoose.connection.readyState === 1) {
      const notifications = await Notification.find()
        .sort({ createdAt: -1 })
        .limit(50);
      const unreadCount = await Notification.countDocuments({ read: false });
      return res.status(200).json({
        notifications: notifications.map(normalizeNotification),
        unreadCount
      });
    }

    const notifications = memoryStore.getNotifications().map(normalizeNotification);
    const unreadCount = notifications.filter(n => !n.read).length;
    return res.status(200).json({ notifications, unreadCount });
  } catch {
    const notifications = memoryStore.getNotifications().map(normalizeNotification);
    const unreadCount = notifications.filter(n => !n.read).length;
    res.status(200).json({ notifications, unreadCount });
  }
});

// 2. PATCH /api/notifications/read-all — Owner Only: Mark all as read
router.patch('/read-all', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      await sbClient.from('notifications').update({ read: true }).eq('read', false);
    } else if (mongoose.connection.readyState === 1) {
      await Notification.updateMany({ read: false }, { read: true });
    } else {
      memoryStore.markAllNotificationsRead();
    }
    res.status(200).json({ message: 'All notifications marked as read' });
  } catch {
    res.status(500).json({ error: 'Failed to mark notifications as read' });
  }
});

// 3. PATCH /api/notifications/:id/read — Owner Only: Mark as read
router.patch('/:id/read', verifyToken, requireRole('owner'), async (req, res) => {
  try {
    let notification;
    if (isSupabaseConfigured) {
      const sbClient = getSupabaseClientForRequest(req.accessToken);
      const { data } = await sbClient
        .from('notifications')
        .update({ read: true })
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();
      notification = data;
    } else if (mongoose.connection.readyState === 1) {
      notification = await Notification.findByIdAndUpdate(
        req.params.id,
        { read: true },
        { new: true }
      );
    } else {
      notification = memoryStore.markNotificationRead(req.params.id);
    }
    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    return res.status(200).json({ notification: normalizeNotification(notification) });
  } catch {
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

module.exports = router;
