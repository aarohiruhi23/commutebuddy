import { createClient } from '@supabase/supabase-js';

/**
 * Supabase Client (Phase 3 Live Bus Tracking)
 * ---------------------------------------------------------------------------
 * Reads ONLY public anon credentials from Vite env variables.
 * NEVER place a Supabase service_role key in frontend code.
 * When env vars are missing, `supabase` is null and the app gracefully runs
 * in Demo mode using the simulated bus from Phase 1.
 */
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const supabaseUrl = env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('MY_SUPABASE')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
        storageKey: 'commutebuddy-auth-token',
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
      realtime: {
        params: {
          eventsPerSecond: 2,
        },
      },
    })
  : null;
