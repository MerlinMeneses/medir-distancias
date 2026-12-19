import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { APP_CONFIG, DEFAULT_THRESHOLDS } from '../config/appConfig';
import type {
  CountryInfo,
  SavedActivity,
  SpeedThresholds,
  TrackingSessionState,
} from '../types/activity';

async function getRawItem(key: string): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    const { value } = await Preferences.get({ key });
    return value;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function setRawItem(key: string, value: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Preferences.set({ key, value });
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota errors gracefully
  }
}

async function removeRawItem(key: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Preferences.remove({ key });
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export async function loadThresholds(): Promise<SpeedThresholds> {
  try {
    const raw = await getRawItem(APP_CONFIG.storageKeys.thresholds);
    if (!raw) return DEFAULT_THRESHOLDS;
    const parsed = JSON.parse(raw) as Partial<SpeedThresholds>;
    if (
      typeof parsed.fastMinKmh === 'number' &&
      typeof parsed.slowMinKmh === 'number' &&
      typeof parsed.walkMinKmh === 'number' &&
      parsed.fastMinKmh > parsed.slowMinKmh &&
      parsed.slowMinKmh > parsed.walkMinKmh &&
      parsed.walkMinKmh >= 0.1
    ) {
      return {
        fastMinKmh: parsed.fastMinKmh,
        slowMinKmh: parsed.slowMinKmh,
        walkMinKmh: parsed.walkMinKmh,
      };
    }
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_THRESHOLDS;
}

export async function saveThresholds(thresholds: SpeedThresholds): Promise<void> {
  await setRawItem(APP_CONFIG.storageKeys.thresholds, JSON.stringify(thresholds));
}

export async function loadBackgroundMode(): Promise<boolean> {
  const raw = await getRawItem(APP_CONFIG.storageKeys.backgroundMode);
  if (raw === 'off') return false;
  return true; // Default ON matching original app
}

export async function saveBackgroundMode(enabled: boolean): Promise<void> {
  await setRawItem(APP_CONFIG.storageKeys.backgroundMode, enabled ? 'on' : 'off');
}

export async function loadActivities(): Promise<SavedActivity[]> {
  try {
    const raw = await getRawItem(APP_CONFIG.storageKeys.activities);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedActivity[]) : [];
  } catch {
    return [];
  }
}

export async function saveActivities(activities: SavedActivity[]): Promise<void> {
  await setRawItem(APP_CONFIG.storageKeys.activities, JSON.stringify(activities));
}

export async function loadLastCountry(): Promise<CountryInfo | null> {
  try {
    const raw = await getRawItem(APP_CONFIG.storageKeys.lastCountry);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CountryInfo>;
    if (typeof parsed.name === 'string' && typeof parsed.code === 'string') {
      return {
        name: parsed.name,
        code: parsed.code,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function saveLastCountry(country: CountryInfo): Promise<void> {
  await setRawItem(APP_CONFIG.storageKeys.lastCountry, JSON.stringify(country));
}

export async function loadDraftSession(): Promise<TrackingSessionState | null> {
  try {
    const raw = await getRawItem(APP_CONFIG.storageKeys.draftSession);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TrackingSessionState;
    if (parsed && (parsed.status === 'recording' || parsed.status === 'paused')) {
      return parsed;
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function saveDraftSession(
  session: TrackingSessionState | null,
): Promise<void> {
  if (!session || (session.status !== 'recording' && session.status !== 'paused')) {
    await removeRawItem(APP_CONFIG.storageKeys.draftSession);
    return;
  }
  await setRawItem(APP_CONFIG.storageKeys.draftSession, JSON.stringify(session));
}
