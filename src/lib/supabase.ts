import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

/**
 * Enregistre un clic anonyme côté Supabase sans aucune donnée personnelle ni cookie.
 */
export async function registerClick(liveId: string): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('increment_live_clicks', { live_id: liveId });
  } catch {
    // Compteur anonyme non bloquant
  }
}
