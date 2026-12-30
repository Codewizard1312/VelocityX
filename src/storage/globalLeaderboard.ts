import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { LeaderboardEntry } from '../types/game';

export interface GlobalLeaderboardStatus {
  configured: boolean;
  reason?: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let client: SupabaseClient | null = null;

export function getGlobalLeaderboardStatus(): GlobalLeaderboardStatus {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return {
      configured: false,
      reason: 'Supabase env vars not set (free-tier account currently at 2/2 active projects). Showing verified local IndexedDB rankings.',
    };
  }
  return { configured: true };
}

function getClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}

export async function fetchGlobalLeaderboard(
  trackId?: string,
  timeframe: 'all' | 'weekly' = 'all',
  limit = 25,
): Promise<{ entries: (LeaderboardEntry & { verifiedScope: 'community' | 'verified' })[]; error?: string }> {
  const sb = getClient();
  if (!sb) return { entries: [] };

  let query = sb
    .from('leaderboard_entries')
    .select('*')
    .order('lap_time_ms', { ascending: true })
    .limit(limit);

  if (trackId) query = query.eq('track_id', trackId);
  if (timeframe === 'weekly') {
    const weekAgo = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
    query = query.gte('submitted_at', weekAgo);
  }

  const { data, error } = await query;
  if (error || !data) {
    return { entries: [], error: error?.message ?? 'Failed to load community leaderboard' };
  }

  return {
    entries: data.map((row: any) => ({
      id: row.id,
      driverName: row.driver_name,
      trackId: row.track_id,
      trackName: row.track_id,
      vehicleId: row.vehicle_id,
      vehicleName: row.vehicle_id,
      mode: 'quick',
      lapTimeMs: row.lap_time_ms,
      finishTimeMs: row.finish_time_ms,
      driftMeters: row.drift_meters,
      date: row.submitted_at,
      scope: 'local',
      verifiedScope: row.verified_scope ?? 'community',
    })),
  };
}
