import type { SavedActivity } from '../types/activity';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { loadActivities, saveActivities } from './storageService';

export interface SupabaseUserSummary {
  id: string;
  email: string;
}

export async function getCurrentCloudUser(): Promise<SupabaseUserSummary | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  if (!data.user) return null;
  return {
    id: data.user.id,
    email: data.user.email ?? 'Usuario',
  };
}

export async function signInWithCloudEmail(
  email: string,
  password: string,
): Promise<{ user: SupabaseUserSummary | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { user: null, error: 'Supabase no está configurado.' };
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { user: null, error: error.message };
  return {
    user: data.user
      ? { id: data.user.id, email: data.user.email ?? email }
      : null,
    error: null,
  };
}

export async function signUpWithCloudEmail(
  email: string,
  password: string,
): Promise<{ user: SupabaseUserSummary | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { user: null, error: 'Supabase no está configurado.' };
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) return { user: null, error: error.message };
  return {
    user: data.user
      ? { id: data.user.id, email: data.user.email ?? email }
      : null,
    error: null,
  };
}

export async function signOutCloud(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

/**
 * Saves an activity locally first, and if Supabase is configured & signed in,
 * attempts to sync it immediately. Keeps `syncStatus: 'pending'` if offline.
 */
export async function persistActivity(
  activity: SavedActivity,
): Promise<SavedActivity[]> {
  const current = await loadActivities();
  let savedRecord: SavedActivity = { ...activity, syncStatus: 'local' };

  if (isSupabaseConfigured) {
    const client = getSupabaseClient();
    const user = await getCurrentCloudUser();
    if (client && user) {
      savedRecord = { ...activity, userId: user.id, syncStatus: 'pending' };
      const synced = await uploadActivityToSupabase(savedRecord);
      if (synced) {
        savedRecord.syncStatus = 'synced';
      }
    }
  }

  const next = [savedRecord, ...current.filter((a) => a.id !== savedRecord.id)];
  await saveActivities(next);
  return next;
}

export async function removeActivity(id: string): Promise<SavedActivity[]> {
  const current = await loadActivities();
  const target = current.find((a) => a.id === id);
  const next = current.filter((a) => a.id !== id);
  await saveActivities(next);

  if (target && target.syncStatus === 'synced' && isSupabaseConfigured) {
    const client = getSupabaseClient();
    if (client) {
      await client.from('activities').delete().eq('id', id);
    }
  }
  return next;
}

/**
 * Attempts to push any pending local activities and pull missing remote ones.
 */
export async function syncActivitiesWithCloud(): Promise<{
  activities: SavedActivity[];
  syncedCount: number;
  error: string | null;
}> {
  const local = await loadActivities();
  if (!isSupabaseConfigured) {
    return { activities: local, syncedCount: 0, error: 'Supabase no configurado.' };
  }
  const client = getSupabaseClient();
  const user = await getCurrentCloudUser();
  if (!client || !user) {
    return { activities: local, syncedCount: 0, error: 'Inicia sesión primero.' };
  }

  let syncedCount = 0;
  const updatedLocal = [...local];

  for (let i = 0; i < updatedLocal.length; i++) {
    const item = updatedLocal[i];
    if (item.syncStatus !== 'synced') {
      const candidate: SavedActivity = { ...item, userId: user.id };
      const ok = await uploadActivityToSupabase(candidate);
      if (ok) {
        updatedLocal[i] = { ...candidate, syncStatus: 'synced' };
        syncedCount += 1;
      }
    }
  }

  const { data, error } = await client
    .from('activities')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(100);

  if (error) {
    await saveActivities(updatedLocal);
    return { activities: updatedLocal, syncedCount, error: error.message };
  }

  const byId = new Map<string, SavedActivity>();
  for (const item of updatedLocal) {
    byId.set(item.id, item);
  }

  for (const row of data ?? []) {
    if (!byId.has(row.id)) {
      byId.set(row.id, {
        id: row.id,
        sessionId: row.session_id,
        startedAt: row.started_at,
        finishedAt: row.finished_at,
        meters: Number(row.meters ?? 0),
        totalSeconds: Number(row.total_seconds ?? 0),
        zoneTimes: row.times ?? { fast: 0, slow: 0, walk: 0, still: 0 },
        speedBins: row.speed_bins ?? {},
        noSignalSeconds: Number(row.no_signal_seconds ?? 0),
        altitudeM: row.altitude_m === null ? null : Number(row.altitude_m),
        startLat: row.latitude === null ? null : Number(row.latitude),
        startLng: row.longitude === null ? null : Number(row.longitude),
        place: row.place ?? 'Actividad',
        routePoints: Array.isArray(row.route_points) ? row.route_points : [],
        syncStatus: 'synced',
        userId: row.user_id,
      });
    }
  }

  const merged = Array.from(byId.values()).sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  );
  await saveActivities(merged);
  return { activities: merged, syncedCount, error: null };
}

async function uploadActivityToSupabase(activity: SavedActivity): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !activity.userId) return false;
  try {
    const { error } = await client.from('activities').upsert(
      {
        id: activity.id,
        user_id: activity.userId,
        session_id: activity.sessionId,
        started_at: activity.startedAt,
        finished_at: activity.finishedAt,
        meters: activity.meters,
        total_seconds: activity.totalSeconds,
        times: activity.zoneTimes,
        speed_bins: activity.speedBins,
        no_signal_seconds: activity.noSignalSeconds,
        altitude_m: activity.altitudeM,
        latitude: activity.startLat,
        longitude: activity.startLng,
        place: activity.place,
        route_points: activity.routePoints,
      },
      { onConflict: 'id' },
    );
    return !error;
  } catch {
    return false;
  }
}
