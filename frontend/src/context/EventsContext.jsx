import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { API_BASE } from '../config';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { fetchLanNetworkInfo, buildShareOrigin, buildPassVerifyUrl } from '../utils/network';
import { initNotificationAudioUnlock, playBookingNotificationSound } from '../utils/sound';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';

const EventsContext = createContext();

export const EventsProvider = ({ children }) => {
  const {
    userToken,
    ownerToken,
    isOwnerAuthenticated,
    isUserAuthenticated,
    logoutUser,
    logoutOwner
  } = useAuth();
  const { socket, isConnected } = useSocket();

  const [events, setEvents] = useState([]);
  const [userBookings, setUserBookings] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState(0);
  const [recentNotification, setRecentNotification] = useState(null);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [apiError, setApiError] = useState('');
  const [lanOrigin, setLanOrigin] = useState(() => buildShareOrigin(''));
  const seenNotifKeysRef = useRef(new Set());

  const triggerIncomingNotification = useCallback((rawNotif) => {
    if (!isOwnerAuthenticated || !rawNotif) return;

    const notifId = String(rawNotif._id || rawNotif.id || '');
    const passCode = rawNotif.passCode || rawNotif.pass_code || '';
    const normalized = {
      ...rawNotif,
      _id: notifId,
      id: notifId,
      eventTitle: rawNotif.eventTitle || rawNotif.event_title || '',
      userName: rawNotif.userName || rawNotif.user_name || '',
      userEmail: rawNotif.userEmail || rawNotif.user_email || '',
      passCode,
      createdAt: rawNotif.createdAt || rawNotif.created_at || new Date().toISOString()
    };

    const dedupeKey = notifId || `${normalized.type || 'NEW_BOOKING'}:${passCode}`;
    if (dedupeKey && seenNotifKeysRef.current.has(dedupeKey)) {
      return;
    }
    if (dedupeKey) {
      seenNotifKeysRef.current.add(dedupeKey);
      if (seenNotifKeysRef.current.size > 100) {
        const firstKey = seenNotifKeysRef.current.values().next().value;
        seenNotifKeysRef.current.delete(firstKey);
      }
    }

    setNotifications(prev => [normalized, ...prev.filter(n => String(n._id || n.id) !== notifId)]);
    setUnreadNotifsCount(prev => prev + 1);
    setRecentNotification(normalized);
    playBookingNotificationSound();
    setTimeout(() => {
      setRecentNotification(current => (String(current?._id || current?.id) === notifId ? null : current));
    }, 7000);
  }, [isOwnerAuthenticated]);

  // 1. Fetch Events
  const fetchEvents = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const res = await fetch(`${API_BASE}/events`);
      if (!res.ok) {
        throw new Error(`Backend responded with status ${res.status}`);
      }
      const data = await res.json();
      if (Array.isArray(data.events)) {
        const normalized = data.events.map(e => ({
          ...e,
          id: e._id || e.id
        }));
        setEvents(normalized);
      }
      setApiError('');
    } catch {
      setApiError(`Cannot reach EVNTRA backend (${API_BASE}). Make sure the backend server is running.`);
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  // 2. Fetch User Personal Bookings (Student only)
  const fetchUserBookings = useCallback(async () => {
    if (!isUserAuthenticated || !userToken) {
      setUserBookings([]);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/bookings/my`, {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      if (res.status === 401 || res.status === 403) {
        logoutUser();
        setUserBookings([]);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setUserBookings(Array.isArray(data.bookings) ? data.bookings : []);
      }
    } catch (err) {
      console.warn('Could not fetch user personal bookings', err);
    }
  }, [isUserAuthenticated, userToken, logoutUser]);

  // 3. Fetch All Bookings (Owner only)
  const fetchAllBookings = useCallback(async () => {
    if (!isOwnerAuthenticated || !ownerToken) {
      setAllBookings([]);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/bookings/all`, {
        headers: { Authorization: `Bearer ${ownerToken}` }
      });
      if (res.status === 401 || res.status === 403) {
        logoutOwner();
        setAllBookings([]);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setAllBookings(Array.isArray(data.bookings) ? data.bookings : []);
      }
    } catch (err) {
      console.warn('Could not fetch owner bookings roster', err);
    }
  }, [isOwnerAuthenticated, ownerToken, logoutOwner]);

  // 4. Fetch Notifications (Owner only)
  const fetchNotifications = useCallback(async () => {
    if (!isOwnerAuthenticated || !ownerToken) {
      setNotifications([]);
      setUnreadNotifsCount(0);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/notifications`, {
        headers: { Authorization: `Bearer ${ownerToken}` }
      });
      if (res.status === 401 || res.status === 403) {
        logoutOwner();
        setNotifications([]);
        setUnreadNotifsCount(0);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadNotifsCount(data.unreadCount || 0);
      }
    } catch (err) {
      console.warn('Could not fetch notifications', err);
    }
  }, [isOwnerAuthenticated, ownerToken, logoutOwner]);

  useEffect(() => {
    initNotificationAudioUnlock();
    fetchEvents();
    fetchLanNetworkInfo(API_BASE).then((info) => {
      if (info?.primaryIp) {
        setLanOrigin(buildShareOrigin(info.primaryIp));
      }
    });
  }, [fetchEvents]);

  useEffect(() => {
    if (isConnected) {
      fetchEvents();
    }
  }, [isConnected, fetchEvents]);

  useEffect(() => {
    if (isUserAuthenticated) {
      fetchUserBookings();
    } else {
      setUserBookings([]);
    }
  }, [isUserAuthenticated, fetchUserBookings]);

  useEffect(() => {
    if (isOwnerAuthenticated) {
      fetchAllBookings();
      fetchNotifications();
    } else {
      setAllBookings([]);
      setNotifications([]);
      setUnreadNotifsCount(0);
      setRecentNotification(null);
    }
  }, [isOwnerAuthenticated, fetchAllBookings, fetchNotifications]);

  // Real-Time Socket.IO Listeners
  useEffect(() => {
    if (!socket) return;

    const handleEventCreated = (newEvent) => {
      const normalized = { ...newEvent, id: newEvent._id || newEvent.id };
      setEvents(prev => [normalized, ...prev.filter(e => (e._id || e.id) !== normalized.id)]);
    };

    const handleEventUpdated = (updatedEvent) => {
      const normalized = { ...updatedEvent, id: updatedEvent._id || updatedEvent.id };
      setEvents(prev => prev.map(e => ((e._id || e.id) === normalized.id ? normalized : e)));
    };

    const handleEventDeleted = (deletedId) => {
      setEvents(prev => prev.filter(e => (e._id || e.id) !== deletedId));
    };

    const handleNewBooking = (newBooking) => {
      const eventId = String(newBooking.event?._id || newBooking.event?.id || newBooking.event);
      setEvents(prev => prev.map(e => (
        String(e._id || e.id) === eventId
          ? { ...e, bookedCount: (e.bookedCount || 0) + 1 }
          : e
      )));

      if (isOwnerAuthenticated) {
        setAllBookings(prev => [newBooking, ...prev.filter(b => (b._id || b.id) !== (newBooking._id || newBooking.id))]);
      }
    };

    const handleBookingDeleted = ({ id: deletedBookingId, eventId }) => {
      setEvents(prev => prev.map(e => (
        String(e._id || e.id) === String(eventId)
          ? { ...e, bookedCount: Math.max(0, (e.bookedCount || 1) - 1) }
          : e
      )));
      setUserBookings(prev => prev.filter(b => String(b._id || b.id) !== String(deletedBookingId)));
      if (isOwnerAuthenticated) {
        setAllBookings(prev => prev.filter(b => String(b._id || b.id) !== String(deletedBookingId)));
      }
    };

    const handleNewNotification = (notification) => {
      triggerIncomingNotification(notification);
    };

    const handleBookingUpdated = (updatedBooking) => {
      const updatedId = String(updatedBooking._id || updatedBooking.id);
      if (isOwnerAuthenticated) {
        setAllBookings(prev => prev.map(b => (String(b._id || b.id) === updatedId ? updatedBooking : b)));
      }
      if (isUserAuthenticated) {
        setUserBookings(prev => prev.map(b => (String(b._id || b.id) === updatedId ? updatedBooking : b)));
      }
    };

    socket.on('event:created', handleEventCreated);
    socket.on('event:updated', handleEventUpdated);
    socket.on('event:deleted', handleEventDeleted);
    socket.on('booking:new', handleNewBooking);
    socket.on('booking:deleted', handleBookingDeleted);
    socket.on('notification:new', handleNewNotification);
    socket.on('booking:updated', handleBookingUpdated);

    return () => {
      socket.off('event:created', handleEventCreated);
      socket.off('event:updated', handleEventUpdated);
      socket.off('event:deleted', handleEventDeleted);
      socket.off('booking:new', handleNewBooking);
      socket.off('booking:deleted', handleBookingDeleted);
      socket.off('notification:new', handleNewNotification);
      socket.off('booking:updated', handleBookingUpdated);
    };
  }, [socket, isOwnerAuthenticated, isUserAuthenticated, triggerIncomingNotification]);

  // Optional Supabase Realtime Subscription when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const activeToken = ownerToken || userToken;
    if (activeToken && typeof supabase.realtime?.setAuth === 'function') {
      supabase.realtime.setAuth(activeToken);
    }

    const channel = supabase
      .channel('evntra-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'events' },
        () => fetchEvents()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        () => {
          fetchEvents();
          if (isUserAuthenticated) fetchUserBookings();
          if (isOwnerAuthenticated) fetchAllBookings();
        }
      );

    if (isOwnerAuthenticated) {
      channel.on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          if (payload?.new) {
            triggerIncomingNotification(payload.new);
          }
          fetchNotifications();
        }
      );
    }

    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isUserAuthenticated, isOwnerAuthenticated, userToken, ownerToken, fetchEvents, fetchUserBookings, fetchAllBookings, fetchNotifications, triggerIncomingNotification]);

  // Lookup map for already-booked events by the logged-in student
  const myBookingsByEventId = useMemo(() => {
    const map = {};
    if (!isUserAuthenticated) return map;
    (userBookings || []).forEach(b => {
      const evId = String(b.event?._id || b.event?.id || b.event);
      if (evId) map[evId] = b;
    });
    return map;
  }, [userBookings, isUserAuthenticated]);

  // Actions: Student Booking
  const registerForEvent = async (eventId, studentData, tokenOverride = null) => {
    const token = tokenOverride || (isUserAuthenticated ? userToken : null);
    if (!token) {
      throw new Error('Please sign in or register as a student to book an event pass.');
    }

    const res = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ eventId, ...studentData })
    });

    const data = await res.json();
    if (res.status === 401 || res.status === 403) {
      logoutUser();
      throw new Error(data.error || 'Session expired or unauthorized. Please sign in again.');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Failed to complete registration');
    }

    setUserBookings(prev => [data.booking, ...prev.filter(b => (b._id || b.id) !== (data.booking._id || data.booking.id))]);
    return data.booking;
  };

  // Action: Student / Owner cancels a booking
  const cancelBooking = async (bookingId) => {
    const token = isOwnerAuthenticated ? ownerToken : userToken;
    if (!token) throw new Error('Authentication required');

    const res = await fetch(`${API_BASE}/bookings/${bookingId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });

    const data = await res.json();
    if (res.status === 401 || res.status === 403) {
      if (isOwnerAuthenticated) logoutOwner();
      else logoutUser();
      throw new Error(data.error || 'Unauthorized to cancel booking');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Failed to cancel booking');
    }

    setUserBookings(prev => prev.filter(b => String(b._id || b.id) !== String(bookingId)));
    setAllBookings(prev => prev.filter(b => String(b._id || b.id) !== String(bookingId)));
    if (data.eventId) {
      setEvents(prev => prev.map(e => (
        String(e._id || e.id) === String(data.eventId)
          ? { ...e, bookedCount: Math.max(0, (e.bookedCount || 1) - 1) }
          : e
      )));
    }
    return true;
  };

  // Actions: Owner CRUD
  const requireOwnerAuth = () => {
    if (!isOwnerAuthenticated || !ownerToken) {
      throw new Error('Owner authentication required');
    }
  };

  const addEvent = async (eventData) => {
    requireOwnerAuth();
    const res = await fetch(`${API_BASE}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`
      },
      body: JSON.stringify(eventData)
    });

    const data = await res.json();
    if (res.status === 401 || res.status === 403) {
      logoutOwner();
      throw new Error(data.error || 'Unauthorized: Owner privileges required');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Failed to create event');
    }
    return data.event;
  };

  const updateEvent = async (id, updatedData) => {
    requireOwnerAuth();
    const res = await fetch(`${API_BASE}/events/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`
      },
      body: JSON.stringify(updatedData)
    });

    const data = await res.json();
    if (res.status === 401 || res.status === 403) {
      logoutOwner();
      throw new Error(data.error || 'Unauthorized: Owner privileges required');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Failed to update event');
    }
    return data.event;
  };

  const deleteEvent = async (id) => {
    requireOwnerAuth();
    const res = await fetch(`${API_BASE}/events/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken}` }
    });

    const data = await res.json();
    if (res.status === 401 || res.status === 403) {
      logoutOwner();
      throw new Error(data.error || 'Unauthorized: Owner privileges required');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Failed to delete event');
    }
    return true;
  };

  const toggleCheckIn = async (bookingId) => {
    requireOwnerAuth();
    const res = await fetch(`${API_BASE}/bookings/${bookingId}/checkin`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerToken}` }
    });

    const data = await res.json();
    if (res.status === 401 || res.status === 403) {
      logoutOwner();
      throw new Error(data.error || 'Unauthorized: Owner privileges required');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Failed to update check-in status');
    }
    return data.booking;
  };

  const verifyPassCodeCheckIn = async (passCode) => {
    requireOwnerAuth();
    const res = await fetch(`${API_BASE}/bookings/verify-pass`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`
      },
      body: JSON.stringify({ passCode })
    });

    const data = await res.json();
    if (res.status === 401 || res.status === 403) {
      logoutOwner();
      throw new Error(data.error || 'Unauthorized: Owner privileges required');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Pass verification failed');
    }
    return data;
  };

  const markAllNotificationsRead = async () => {
    if (!isOwnerAuthenticated || !ownerToken) return;
    try {
      const res = await fetch(`${API_BASE}/notifications/read-all`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${ownerToken}` }
      });
      if (res.status === 401 || res.status === 403) {
        logoutOwner();
        return;
      }
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        setUnreadNotifsCount(0);
      }
    } catch (err) {
      console.warn('Failed to mark notifications read', err);
    }
  };

  const getPassQrValue = useCallback(
    (passCode) => buildPassVerifyUrl(passCode, lanOrigin),
    [lanOrigin]
  );

  return (
    <EventsContext.Provider
      value={{
        events,
        userBookings: isUserAuthenticated ? userBookings : [],
        myBookingsByEventId,
        allBookings: isOwnerAuthenticated ? allBookings : [],
        registrations: isOwnerAuthenticated ? allBookings : [],
        notifications: isOwnerAuthenticated ? notifications : [],
        unreadNotifsCount: isOwnerAuthenticated ? unreadNotifsCount : 0,
        recentNotification: isOwnerAuthenticated ? recentNotification : null,
        clearRecentNotification: () => setRecentNotification(null),
        loadingEvents,
        apiError,
        backendOnline: !apiError,
        lanOrigin,
        getPassQrValue,
        registerForEvent,
        cancelBooking,
        addEvent,
        updateEvent,
        deleteEvent,
        toggleCheckIn,
        verifyPassCodeCheckIn,
        markAllNotificationsRead,
        refreshEvents: fetchEvents
      }}
    >
      {children}
    </EventsContext.Provider>
  );
};

export const useEvents = () => {
  const context = useContext(EventsContext);
  if (!context) {
    throw new Error('useEvents must be used within an EventsProvider');
  }
  return context;
};
