const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

const hasValidUrl = /^https?:\/\/.+/i.test(SUPABASE_URL) && !SUPABASE_URL.includes('your-project.supabase.co');
const hasAnonKey = Boolean(SUPABASE_ANON_KEY) && SUPABASE_ANON_KEY !== 'your-supabase-anon-key';
const hasServiceKey = Boolean(SUPABASE_SERVICE_ROLE_KEY) && SUPABASE_SERVICE_ROLE_KEY !== 'your-supabase-service-role-key';

const isSupabaseConfigured = Boolean(hasValidUrl && (hasAnonKey || hasServiceKey));
const isSupabaseAdminConfigured = Boolean(hasValidUrl && hasServiceKey);

const clientOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
};

// Admin client (only when SUPABASE_SERVICE_ROLE_KEY is provided)
const supabaseAdmin = isSupabaseAdminConfigured
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, clientOptions)
  : null;

// Public client (uses publishable / anon key)
const supabasePublic = hasValidUrl && (hasAnonKey || hasServiceKey)
  ? createClient(SUPABASE_URL, hasAnonKey ? SUPABASE_ANON_KEY : SUPABASE_SERVICE_ROLE_KEY, clientOptions)
  : null;

// Per-request RLS-scoped Supabase client using the caller's Bearer JWT
const createUserScopedSupabaseClient = (accessToken) => {
  if (!hasValidUrl) return null;
  if (isSupabaseAdminConfigured && !accessToken) return supabaseAdmin;
  const apiKey = hasAnonKey ? SUPABASE_ANON_KEY : SUPABASE_SERVICE_ROLE_KEY;
  if (!apiKey) return null;
  return createClient(SUPABASE_URL, apiKey, {
    ...clientOptions,
    global: {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
    }
  });
};

// Prefer caller's RLS-scoped JWT client when authenticated, or anon client for public reads,
// so routes continue working under Supabase RLS even if a service_role env key is invalid/absent.
const getSupabaseClientForRequest = (accessToken) => {
  if (accessToken && hasAnonKey) {
    return createUserScopedSupabaseClient(accessToken);
  }
  if (!accessToken && supabasePublic) {
    return supabasePublic;
  }
  if (isSupabaseAdminConfigured && supabaseAdmin) return supabaseAdmin;
  return createUserScopedSupabaseClient(accessToken);
};

// Fetches a user's authoritative RBAC profile using their JWT-scoped client first (RLS: auth.uid() = id),
// falling back to supabaseAdmin only if needed.
const fetchProfileForUser = async (userId, accessToken) => {
  const candidates = [];
  if (accessToken) {
    const scoped = createUserScopedSupabaseClient(accessToken);
    if (scoped) candidates.push(scoped);
  }
  if (isSupabaseAdminConfigured && supabaseAdmin) {
    candidates.push(supabaseAdmin);
  }

  let lastError = null;
  for (const client of candidates) {
    const { data, error } = await client
      .from('profiles')
      .select('id, name, email, role, roll, dept, phone')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      return { profile: data, error: null };
    }
    if (error) {
      lastError = error;
    }
  }

  return { profile: null, error: lastError };
};

module.exports = {
  supabaseAdmin,
  supabasePublic,
  createUserScopedSupabaseClient,
  getSupabaseClientForRequest,
  fetchProfileForUser,
  isSupabaseConfigured,
  isSupabaseAdminConfigured
};
