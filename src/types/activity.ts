export type MovementZone = 'fast' | 'slow' | 'walk' | 'still';

export type ActivityStatus = 'ready' | 'recording' | 'paused' | 'finished';

export type GpsSignalStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'weak'
  | 'unstable'
  | 'stale'
  | 'denied'
  | 'error';

export type ActiveTab = 'record' | 'speeds' | 'history';

export interface SpeedThresholds {
  fastMinKmh: number;
  slowMinKmh: number;
  walkMinKmh: number;
}

export interface GpsFix {
  latitude: number;
  longitude: number;
  accuracy: number;
  speedMps: number | null;
  altitude: number | null;
  altitudeAccuracy: number | null;
  timestamp: number;
}

export interface TrackPoint {
  lat: number;
  lng: number;
  ts: number;
  speedKmh: number;
  zone: MovementZone;
  leg: number;
  alt?: number | null;
  acc?: number;
}

export interface ZoneTimes {
  fast: number;
  slow: number;
  walk: number;
  still: number;
}

/**
 * Speed bin seconds keyed by bin lower bound in km/h (e.g. "0", "2", "4", ... "52").
 */
export type SpeedBins = Record<string, number>;

export interface LivePosition {
  lat: number;
  lng: number;
  acc: number;
  ts: number;
}

export interface TrackingSessionState {
  sessionId: string;
  status: ActivityStatus;
  leg: number;
  startedAt: number | null;
  finishedAt: number | null;
  lastTickAt: number | null;
  lastAcceptedFix: GpsFix | null;
  lastFixReceivedAt: number | null;
  livePosition: LivePosition | null;
  meters: number;
  totalSeconds: number;
  currentSpeedKmh: number;
  currentZone: MovementZone;
  zoneTimes: ZoneTimes;
  speedBins: SpeedBins;
  noSignalSeconds: number;
  altitudeSum: number;
  altitudeCount: number;
  points: TrackPoint[];
  gpsStatus: GpsSignalStatus;
  gpsMessage: string;
}

export interface SavedActivity {
  id: string;
  sessionId: string;
  startedAt: string;
  finishedAt: string;
  meters: number;
  totalSeconds: number;
  zoneTimes: ZoneTimes;
  speedBins: SpeedBins;
  noSignalSeconds: number;
  altitudeM: number | null;
  startLat: number | null;
  startLng: number | null;
  place: string;
  /** Full recorded GPS polyline so history can replay the exact route! */
  routePoints: TrackPoint[];
  syncStatus: 'local' | 'synced' | 'pending';
  userId?: string | null;
}

export interface CountryInfo {
  name: string;
  code: string;
  savedAt: string;
}
