const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { memoryStore } = require('../utils/dbStore');
const {
  supabaseAdmin,
  supabasePublic,
  createUserScopedSupabaseClient,
  isSupabaseConfigured,
  isSupabaseAdminConfigured
} = require('../utils/supabaseClient');

const JWT_SECRET = process.env.JWT_SECRET || 'evntra_jwt_secret_key_2026_zeal_zibacar_midnight';
const VALID_ROLES = ['user', 'owner'];

// Shared token resolver used by strict verifyToken and optionalAuth
const resolveAuthUser = async (token) => {
  // 1. Try verifying Express JWT first
  let decoded = null;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    decoded = null;
  }

  if (decoded) {
    if (!decoded.id || !VALID_ROLES.includes(decoded.role)) {
      return { status: 401, error: 'Invalid authentication token payload' };
    }

    try {
      let currentUser;
      if (isSupabaseAdminConfigured && supabaseAdmin) {
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('id, name, email, role, roll, dept, phone')
          .eq('id', decoded.id)
          .maybeSingle();
        currentUser = profile ? { ...profile, _id: profile.id } : null;
      }

      if (!currentUser && mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(decoded.id)) {
        currentUser = await User.findById(decoded.id).select('-password');
      }

      if (!currentUser) {
        currentUser = memoryStore.getUserById(decoded.id);
      }

      if (!currentUser) {
        return { status: 401, error: 'User account not found or session invalidated' };
      }

      if (currentUser.role !== decoded.role) {
        return { status: 403, error: 'Access denied: Token role does not match current user role' };
      }

      return {
        user: {
          id: String(currentUser._id || currentUser.id),
          _id: String(currentUser._id || currentUser.id),
          email: currentUser.email,
          role: currentUser.role,
          name: currentUser.name,
          roll: currentUser.roll || '',
          dept: currentUser.dept || '',
          phone: currentUser.phone || ''
        }
      };
    } catch {
      return { status: 401, error: 'Failed to verify authentication session' };
    }
  }

  // 2. Fallback: Verify Supabase Auth Access Token when Supabase is configured
  if (isSupabaseConfigured && (supabasePublic || supabaseAdmin)) {
    try {
      const authVerifier = supabaseAdmin || supabasePublic;
      const { data: authData, error: authErr } = await authVerifier.auth.getUser(token);
      if (authErr || !authData?.user) {
        return { status: 401, error: 'Invalid or expired authentication token' };
      }

      const sbUser = authData.user;
      const profileReader = isSupabaseAdminConfigured
        ? supabaseAdmin
        : createUserScopedSupabaseClient(token);

      const { data: profile, error: profErr } = await profileReader
        .from('profiles')
        .select('id, name, email, role, roll, dept, phone')
        .eq('id', sbUser.id)
        .maybeSingle();

      if (profErr) {
        return { status: 401, error: 'Failed to load user profile role' };
      }

      const role = profile?.role || 'user';
      if (!VALID_ROLES.includes(role)) {
        return { status: 403, error: 'Access denied: Invalid user role' };
      }

      return {
        user: {
          id: String(sbUser.id),
          _id: String(sbUser.id),
          email: profile?.email || sbUser.email,
          role,
          name:
          profile?.name ||
          sbUser.user_metadata?.name ||
          sbUser.user_metadata?.full_name ||
          sbUser.email,
          roll: profile?.roll || sbUser.user_metadata?.roll || '',
          dept: profile?.dept || sbUser.user_metadata?.dept || '',
          phone: profile?.phone || sbUser.user_metadata?.phone || ''
        }
      };
    } catch {
      return { status: 401, error: 'Invalid or expired authentication token' };
    }
  }

  return { status: 401, error: 'Invalid or expired authentication token' };
};

// Verify JWT (Express JWT or Supabase Auth access token) against authoritative user store
const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication token required' });
  }

  const token = authHeader.split(' ')[1];
  req.accessToken = token;

  const result = await resolveAuthUser(token);
  if (result.error) {
    return res.status(result.status || 401).json({ error: result.error });
  }

  req.user = result.user;
  return next();
};

// Optional auth middleware for public+role-aware endpoints (sets req.user when valid, else null)
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    req.accessToken = null;
    return next();
  }

  const token = authHeader.split(' ')[1];
  const result = await resolveAuthUser(token);
  if (result.user) {
    req.user = result.user;
    req.accessToken = token;
  } else {
    req.user = null;
    req.accessToken = null;
  }
  return next();
};

const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      error: `Access denied: ${allowedRoles.join(' or ')} privileges required`
    });
  }
  next();
};

const requireOwner = requireRole('owner');
const requireUser = requireRole('user');

module.exports = {
  JWT_SECRET,
  verifyToken,
  optionalAuth,
  requireRole,
  requireOwner,
  requireUser
};
