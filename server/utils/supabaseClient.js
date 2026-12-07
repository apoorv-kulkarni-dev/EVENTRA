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

// Picks admin client if service_role is available, otherwise user-scoped RLS client
const getSupabaseClientForRequest = (accessToken) => {
  if (isSupabaseAdminConfigured && supabaseAdmin) return supabaseAdmin;
  return createUserScopedSupabaseClient(accessToken);
};

module.exports = {
  supabaseAdmin,
  supabasePublic,
  createUserScopedSupabaseClient,
  getSupabaseClientForRequest,
  isSupabaseConfigured,
  isSupabaseAdminConfigured
};
