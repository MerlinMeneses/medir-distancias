import { GPS_RULES } from '../config/appConfig';
import type {
  GpsFix,
  SpeedBins,
  SpeedThresholds,
  TrackingSessionState,
} from '../types/activity';
import { classifyZone, getSpeedBinKey, haversineMeters } from './geo';

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createInitialSession(): TrackingSessionState {
  return {
    sessionId: createSessionId(),
    status: 'ready',
    leg: 0,
    startedAt: null,
    finishedAt: null,
    lastTickAt: null,
    lastAcceptedFix: null,
    lastFixReceivedAt: null,
    livePosition: null,
    meters: 0,
    totalSeconds: 0,
    currentSpeedKmh: 0,
    currentZone: 'still',
    zoneTimes: { fast: 0, slow: 0, walk: 0, still: 0 },
    speedBins: {},
    noSignalSeconds: 0,
    altitudeSum: 0,
    altitudeCount: 0,
    points: [],
    gpsStatus: 'disconnected',
    gpsMessage: 'GPS sin conectar',
  };
}

export function startSession(
  prev: TrackingSessionState,
  now = Date.now(),
): TrackingSessionState {
  if (prev.status === 'ready' || prev.status === 'finished') {
    const fresh = createInitialSession();
    return {
      ...fresh,
      status: 'recording',
      leg: 1,
      startedAt: now,
      lastTickAt: now,
      gpsStatus: 'connecting',
      gpsMessage: 'Buscando señal GPS…',
    };
  }
  if (prev.status === 'paused') {
    return {
      ...prev,
      status: 'recording',
      leg: prev.leg + 1,
      lastTickAt: now,
      lastAcceptedFix: null, // Prevent jumping straight across paused gap
      gpsStatus: prev.lastFixReceivedAt ? 'connecting' : 'connecting',
      gpsMessage: 'Reanudando señal GPS…',
    };
  }
  return prev;
}

export function pauseSession(
  prev: TrackingSessionState,
  now = Date.now(),
): TrackingSessionState {
  if (prev.status !== 'recording') return prev;
  const ticked = tickSession(prev, now);
  return {
    ...ticked,
    status: 'paused',
    currentSpeedKmh: 0,
    currentZone: 'still',
    lastTickAt: null,
    lastAcceptedFix: null,
    gpsMessage: 'Actividad en pausa',
  };
}

export function finishSession(
  prev: TrackingSessionState,
  now = Date.now(),
): TrackingSessionState {
  if (prev.status !== 'recording' && prev.status !== 'paused') return prev;
  const base = prev.status === 'recording' ? tickSession(prev, now) : prev;
  return {
    ...base,
    status: 'finished',
    finishedAt: now,
    currentSpeedKmh: 0,
    currentZone: 'still',
    lastTickAt: null,
    gpsMessage: 'Actividad finalizada',
  };
}

/**
 * Advances elapsed timer and attributes time to the active movement zone & 2 km/h speed bin.
 * Safe to call even after returning from background: it credits the real elapsed delta.
 */
export function tickSession(
  prev: TrackingSessionState,
  now = Date.now(),
): TrackingSessionState {
  if (prev.status !== 'recording' || prev.lastTickAt === null) return prev;
  const deltaSeconds = (now - prev.lastTickAt) / 1000;
  if (deltaSeconds <= 0) return prev;

  // Cap single tick spike only if clock jumped unreasonably (> 6h)
  const safeDelta = Math.min(deltaSeconds, 6 * 3600);
  const isStale =
    prev.lastFixReceivedAt === null ||
    now - prev.lastFixReceivedAt > GPS_RULES.staleSignalMs;

  const zoneTimes = { ...prev.zoneTimes };
  const speedBins: SpeedBins = { ...prev.speedBins };
  let noSignalSeconds = prev.noSignalSeconds;
  let gpsStatus = prev.gpsStatus;
  let gpsMessage = prev.gpsMessage;
  let currentSpeedKmh = prev.currentSpeedKmh;
  let currentZone = prev.currentZone;

  if (isStale) {
    noSignalSeconds += safeDelta;
    currentSpeedKmh = 0;
    currentZone = 'still';
    zoneTimes.still += safeDelta;
    if (prev.lastFixReceivedAt !== null) {
      gpsStatus = 'stale';
      gpsMessage = 'Sin señal GPS';
    }
  } else {
    zoneTimes[prev.currentZone] += safeDelta;
    const binKey = getSpeedBinKey(prev.currentSpeedKmh);
    speedBins[binKey] = (speedBins[binKey] ?? 0) + safeDelta;
  }

  return {
    ...prev,
    lastTickAt: now,
    totalSeconds: prev.totalSeconds + safeDelta,
    zoneTimes,
    speedBins,
    noSignalSeconds,
    currentSpeedKmh,
    currentZone,
    gpsStatus,
    gpsMessage,
  };
}

/**
 * Processes an incoming GPS fix with the same filtering criteria as the original app:
 * - Reject accuracy > 40m
 * - Reject speeds < 0 or > 15 m/s (54 km/h)
 * - Ignore segments < 3m or non-increasing timestamps
 * - Record altitude only when altitudeAccuracy <= 50m
 */
export function applyGpsFix(
  prev: TrackingSessionState,
  fix: GpsFix,
  thresholds: SpeedThresholds,
  now = Date.now(),
): TrackingSessionState {
  const livePosition = {
    lat: fix.latitude,
    lng: fix.longitude,
    acc: Number.isFinite(fix.accuracy) ? fix.accuracy : 999,
    ts: fix.timestamp || now,
  };

  // Always update live dot position even when accuracy is weak
  if (!Number.isFinite(fix.accuracy) || fix.accuracy > GPS_RULES.maxAccuracyMeters) {
    return {
      ...prev,
      livePosition,
      lastFixReceivedAt: now,
      gpsStatus: 'weak',
      gpsMessage: `Señal GPS débil (±${Math.round(fix.accuracy)} m)`,
    };
  }

  // If sensor reports speed outside valid range, flag unstable
  if (
    fix.speedMps !== null &&
    Number.isFinite(fix.speedMps) &&
    (fix.speedMps < 0 || fix.speedMps > GPS_RULES.maxSpeedMps)
  ) {
    return {
      ...prev,
      livePosition,
      lastFixReceivedAt: now,
      gpsStatus: 'unstable',
      gpsMessage: 'Señal GPS inestable',
    };
  }

  // If not actively recording, just update GPS status/preview
  if (prev.status !== 'recording') {
    return {
      ...prev,
      livePosition,
      lastFixReceivedAt: now,
      gpsStatus: 'connected',
      gpsMessage: `GPS listo (±${Math.round(fix.accuracy)} m)`,
    };
  }

  // Advance timer up to this moment before changing current speed/zone
  const base = tickSession(prev, now);
  const lastFix = base.lastAcceptedFix;

  let addedMeters = 0;
  let shouldUpdateAnchor = lastFix === null;
  let speedMps =
    fix.speedMps !== null && Number.isFinite(fix.speedMps) ? fix.speedMps : null;

  if (lastFix !== null) {
    const rawDtSec = (fix.timestamp - lastFix.timestamp) / 1000;
    // Ignore near-duplicate overlapping fixes from dual GPS sources (< 0.25s)
    if (rawDtSec >= 0 && rawDtSec < 0.25) {
      return {
        ...base,
        livePosition,
        lastFixReceivedAt: now,
        gpsStatus: 'connected',
        gpsMessage: `GPS conectado (±${Math.round(fix.accuracy)} m)`,
      };
    }

    const dtSec = rawDtSec > 0 ? rawDtSec : Math.max(0.5, (now - (base.lastFixReceivedAt ?? now)) / 1000);

    const segmentMeters = haversineMeters(
      lastFix.latitude,
      lastFix.longitude,
      fix.latitude,
      fix.longitude,
    );
    const derivedSpeedMps = segmentMeters / dtSec;

    if (derivedSpeedMps > GPS_RULES.maxSpeedMps) {
      return {
        ...base,
        livePosition,
        lastFixReceivedAt: now,
        gpsStatus: 'unstable',
        gpsMessage: 'Señal GPS inestable',
      };
    }

    if (segmentMeters >= GPS_RULES.minSegmentMeters) {
      addedMeters = segmentMeters;
      shouldUpdateAnchor = true;
      // Prefer derived speed when sensor reports null or 0 while clearly moving
      if (speedMps === null || (speedMps <= 0.05 && derivedSpeedMps > 0.2)) {
        speedMps = derivedSpeedMps;
      }
    } else if (speedMps === null) {
      // Keep previous speed slightly decayed instead of slamming to 0 instantly
      speedMps = Math.max(0, (base.currentSpeedKmh / 3.6) * 0.65);
    }
  } else if (speedMps === null) {
    speedMps = 0;
  }

  const rawSpeedKmh = Math.max(0, speedMps * 3.6);
  const speedKmh =
    lastFix !== null && rawSpeedKmh > 0 && base.currentSpeedKmh > 0
      ? rawSpeedKmh * 0.75 + base.currentSpeedKmh * 0.25
      : rawSpeedKmh;
  const zone = classifyZone(speedKmh, thresholds);

  let altitudeSum = base.altitudeSum;
  let altitudeCount = base.altitudeCount;
  if (
    fix.altitude !== null &&
    Number.isFinite(fix.altitude) &&
    fix.altitudeAccuracy !== null &&
    Number.isFinite(fix.altitudeAccuracy) &&
    fix.altitudeAccuracy <= GPS_RULES.maxAltitudeAccuracyMeters
  ) {
    altitudeSum += fix.altitude;
    altitudeCount += 1;
  }

  // Append point for first fix of the leg or when movement >= minSegmentMeters
  const points = shouldUpdateAnchor
    ? [
        ...base.points,
        {
          lat: fix.latitude,
          lng: fix.longitude,
          ts: fix.timestamp || now,
          speedKmh,
          zone,
          leg: base.leg,
          alt:
            fix.altitude !== null && Number.isFinite(fix.altitude)
              ? fix.altitude
              : null,
          acc: fix.accuracy,
        },
      ]
    : base.points;

  return {
    ...base,
    livePosition,
    lastAcceptedFix: shouldUpdateAnchor ? fix : base.lastAcceptedFix,
    lastFixReceivedAt: now,
    meters: base.meters + addedMeters,
    currentSpeedKmh: speedKmh,
    currentZone: zone,
    altitudeSum,
    altitudeCount,
    points,
    gpsStatus: 'connected',
    gpsMessage: `GPS conectado (±${Math.round(fix.accuracy)} m)`,
  };
}

export function getAverageAltitude(state: TrackingSessionState): number | null {
  if (state.altitudeCount === 0) return null;
  return state.altitudeSum / state.altitudeCount;
}
