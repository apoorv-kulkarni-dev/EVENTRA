const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const os = require('os');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '.env') });

const { seedDatabase, seedSupabase } = require('./utils/seedData');
const { isSupabaseConfigured } = require('./utils/supabaseClient');

// Route Handlers
const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const bookingRoutes = require('./routes/bookings');
const notificationRoutes = require('./routes/notifications');

// Initialize Express App & HTTP Server
const app = express();
const server = http.createServer(app);

const PORT = Number(process.env.PORT) || 5001;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gather';
const RAW_CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:3000';
const VERCEL_ORIGINS = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL
]
  .filter(Boolean)
  .map((host) => `https://${host.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`);

const ALLOWED_ORIGINS = Array.from(
  new Set([
    ...RAW_CLIENT_ORIGIN.split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    ...VERCEL_ORIGINS
  ])
);

const isLocalOrPrivateOrigin = (origin) => {
  try {
    const { hostname } = new URL(origin);
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]'
    ) {
      return true;
    }
    // Allow RFC1918 LAN & link-local dev IPs (e.g. phone/Vite network URLs)
    if (
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^169\.254\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
};

const isAllowedOrigin = (origin, callback) => {
  // Allow non-browser clients (curl, server-to-server) or wildcard config
  if (!origin || ALLOWED_ORIGINS.includes('*')) {
    return callback(null, true);
  }
  const normalized = origin.replace(/\/+$/, '');
  if (ALLOWED_ORIGINS.includes(normalized) || isLocalOrPrivateOrigin(normalized)) {
    return callback(null, true);
  }
  const err = new Error(`CORS blocked for origin: ${origin}`);
  err.status = 403;
  return callback(err);
};

// Disable Mongoose buffering so requests never hang if MongoDB is unavailable
mongoose.set('bufferCommands', false);

// Initialize Socket.IO with CORS
const io = new Server(server, {
  cors: {
    origin: isAllowedOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true
  }
});

// Attach io to app so routes can broadcast events
app.set('io', io);

// Socket.IO Connection Handler
io.on('connection', (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

// Middleware
app.use(cors({
  origin: isAllowedOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const isVirtualAdapter = (name = '', address = '') =>
  /vethernet|wsl|hyper-v|docker|virtualbox|vmware|vbox|tailscale|zerotier|loopback|pseudo|bluetooth/i.test(name) ||
  /^192\.168\.56\./.test(address);

const getLanInterfaces = () => {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!Array.isArray(addrs)) continue;
    for (const iface of addrs) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      // Ignore link-local APIPA addresses (169.254.x.x)
      if (/^169\.254\./.test(iface.address)) continue;
      const virtual = isVirtualAdapter(name, iface.address);
      const isWifi = /wi-?fi|wlan|wireless/i.test(name);
      const priority = virtual ? 3 : isWifi ? 0 : /^192\.168\./.test(iface.address) ? 1 : 2;
      candidates.push({ name, address: iface.address, isVirtual: virtual, priority });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority || a.address.localeCompare(b.address));
  return candidates.map(({ name, address, isVirtual }) => ({ name, address, isVirtual }));
};

// Health Check
app.get('/api/health', (req, res) => {
  const isMongoLive = mongoose.connection.readyState === 1;
  const networkInterfaces = getLanInterfaces();
  res.status(200).json({
    message: 'EVNTRA backend is running',
    port: server.address()?.port || PORT,
    clientOrigin: RAW_CLIENT_ORIGIN,
    networkIps: networkInterfaces.map((n) => n.address),
    networkInterfaces,
    supabase: isSupabaseConfigured ? 'Connected (Supabase Postgres & Auth)' : 'Not configured (set SUPABASE_URL & keys in server/.env)',
    database: isSupabaseConfigured
      ? 'Supabase PostgreSQL'
      : isMongoLive
        ? 'Connected to MongoDB Live'
        : 'Active (In-Memory Database Store Ready)',
    socket: 'Socket.IO Active',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/notifications', notificationRoutes);

// 404 JSON Handler
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Global JSON Error Handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// Initialize Supabase Seed or MongoDB Connection
if (isSupabaseConfigured) {
  console.log('[Supabase] Live Supabase configuration detected. Syncing Supabase seed...');
  seedSupabase();
}

const shouldConnectMongo =
  !isSupabaseConfigured ||
  (process.env.MONGODB_URI && !/127\.0\.0\.1|localhost/i.test(process.env.MONGODB_URI));

if (shouldConnectMongo) {
  mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 2000
  })
    .then(async () => {
      console.log(`[MongoDB] Successfully connected to live database: ${MONGODB_URI}`);
      await seedDatabase();
    })
    .catch((err) => {
      if (!isSupabaseConfigured) {
        console.warn(`[MongoDB] Note: Live MongoDB connection unavailable (${err.message}). In-Memory database store active with 29 ZEAL Zibacar campus events.`);
      }
    });
}

// Server Listen with clear port conflict reporting
if (!process.env.VERCEL) {
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      if (process.env.ALLOW_PORT_FALLBACK === 'true') {
        const nextPort = Number(PORT) + 1;
        console.warn(`[Server] Port ${PORT} in use. Trying fallback port ${nextPort}...`);
        server.listen(nextPort);
        return;
      }
      console.error(`\n[Server Error] Port ${PORT} is already in use.`);
      console.error(`Stop the other process using port ${PORT}, or set a different PORT in server/.env (and matching VITE_BACKEND_URL in frontend/.env).\n`);
      process.exit(1);
    } else {
      console.error('[Server] Unexpected server error:', err);
    }
  });

  server.listen(PORT, () => {
    const actualPort = server.address()?.port || PORT;
    const lanList = getLanInterfaces().filter((n) => !n.isVirtual);
    console.log(`\n======================================================`);
    console.log(`🚀 EVNTRA Express + Socket.IO Server running on port ${actualPort}`);
    console.log(`📡 Health Check: http://localhost:${actualPort}/api/health`);
    if (lanList.length > 0) {
      console.log(`📱 Smartphone LAN IPs: ${lanList.map((n) => `${n.address} (${n.name})`).join(', ')}`);
    }
    console.log(`🌐 Allowed Client Origin: ${RAW_CLIENT_ORIGIN}`);
    console.log(`🔌 Socket.IO: Real-Time Instant Notification Active`);
    console.log(`💾 Database: MongoDB with In-Memory Resilience Fallback`);
    console.log(`======================================================\n`);
  });
}

module.exports = server;
