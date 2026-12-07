import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

const hasValidUrl = /^https?:\/\/.+/i.test(SUPABASE_URL) && !SUPABASE_URL.includes('your-project.supabase.co');
const hasValidKey = Boolean(SUPABASE_ANON_KEY) && SUPABASE_ANON_KEY !== 'your-supabase-anon-key';

export const isSupabaseConfigured = Boolean(hasValidUrl && hasValidKey);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;
