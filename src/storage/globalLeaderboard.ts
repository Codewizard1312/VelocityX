import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { LeaderboardEntry } from '../types/game';

export interface GlobalLeaderboardStatus {
  configured: boolean;
  label: 'GLOBAL' | 'LOCAL ONLY';
  reason?: string;
  pendingCount: number;
}

export interface QueuedSubmission {
  dedupeKey: string;
  trackId: string;
  vehicleId: string;
  vehicleClass: string;
  driverName: string;
  lapTimeMs: number;
  finishTimeMs: number;
  driftMeters: number;
  queuedAt: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const QUEUE_KEY = 'velocityx_lb_queue_v1';

let client: SupabaseClient | null = null;

export function makeSubmissionKey(s: Pick<QueuedSubmission, 'trackId' | 'vehicleId' | 'lapTimeMs'>): string {
  return `${s.trackId}:${s.vehicleId}:${Math.round(s.lapTimeMs)}`;
}

export function readPendingQueue(): QueuedSubmission[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function enqueueOptInSubmission(sub: Omit<QueuedSubmission, 'dedupeKey' | 'queuedAt'>): {
  added: boolean;
  queue: QueuedSubmission[];
} {
  // Basic server-parity sanity check
  if (sub.lapTimeMs < 8000 || sub.lapTimeMs > 900000 || sub.finishTimeMs < sub.lapTimeMs) {
    return { added: false, queue: readPendingQueue() };
  }
  const dedupeKey = makeSubmissionKey(sub);
  const q = readPendingQueue();
  if (q.some((item) => item.dedupeKey === dedupeKey)) {
    return { added: false, queue: q };
  }
  const next = [...q, { ...sub, dedupeKey, queuedAt: new Date().toISOString() }].slice(-50);
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return { added: true, queue: next };
}

export function sortLeaderboardEntries<T extends { lapTimeMs: number; driftMeters: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.lapTimeMs - b.lapTimeMs || b.driftMeters - a.driftMeters);
}

export function getGlobalLeaderboardStatus(): GlobalLeaderboardStatus {
  const pendingCount = readPendingQueue().length;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return {
      configured: false,
      label: 'LOCAL ONLY',
      reason: 'Hosted Supabase activation blocked (org free-tier at 2/2 active projects: careerpilot-ai, CivicConnect). Showing verified Local IndexedDB rankings.',
      pendingCount,
    };
  }
  return { configured: true, label: 'GLOBAL', pendingCount };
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
    entries: data.map((row: Record<string, unknown>) => ({
      id: String(row.id),
      driverName: String(row.driver_name),
      trackId: String(row.track_id),
      trackName: String(row.track_id),
      vehicleId: String(row.vehicle_id),
      vehicleName: String(row.vehicle_id),
      mode: 'quick',
      lapTimeMs: Number(row.lap_time_ms),
      finishTimeMs: Number(row.finish_time_ms),
      driftMeters: Number(row.drift_meters),
      date: String(row.submitted_at),
      scope: 'local',
      verifiedScope: row.verified_scope === 'verified' ? 'verified' : 'community',
    })),
  };
}
