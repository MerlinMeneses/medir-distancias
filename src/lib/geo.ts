import { GPS_RULES } from '../config/appConfig';
import type { MovementZone, SavedActivity, SpeedThresholds } from '../types/activity';

const EARTH_RADIUS_M = 6_371_000;

function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Great-circle distance in meters using the Haversine formula.
 */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export function classifyZone(
  speedKmh: number,
  thresholds: SpeedThresholds,
): MovementZone {
  if (speedKmh >= thresholds.fastMinKmh) return 'fast';
  if (speedKmh >= thresholds.slowMinKmh) return 'slow';
  if (speedKmh >= thresholds.walkMinKmh) return 'walk';
  return 'still';
}

export function getSpeedBinKey(speedKmh: number): string {
  const clamped = Math.max(0, Math.min(GPS_RULES.maxSpeedBinKmh - 0.01, speedKmh));
  const lower = Math.floor(clamped / GPS_RULES.binSizeKmh) * GPS_RULES.binSizeKmh;
  return String(lower);
}

/**
 * Generates an industry-standard GPX file string for exporting/sharing routes.
 */
export function buildGpxString(activity: SavedActivity): string {
  const escapedName = escapeXml(activity.place || 'Actividad Ruta GPS');
  const startIso = activity.startedAt;

  const trackPointsXml = activity.routePoints
    .map((pt) => {
      const eleTag =
        pt.alt !== undefined && pt.alt !== null && Number.isFinite(pt.alt)
          ? `<ele>${pt.alt.toFixed(1)}</ele>`
          : '';
      return `      <trkpt lat="${pt.lat.toFixed(7)}" lon="${pt.lng.toFixed(7)}">${eleTag}<time>${new Date(pt.ts).toISOString()}</time></trkpt>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Ruta GPS" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapedName}</name>
    <time>${startIso}</time>
  </metadata>
  <trk>
    <name>${escapedName}</name>
    <trkseg>
${trackPointsXml}
    </trkseg>
  </trk>
</gpx>`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Downsamples a polyline cleanly while keeping leg boundaries and endpoints.
 * Ensures smooth local storage even on multi-hour sessions.
 */
export function compactRoutePoints<T extends { leg: number }>(
  points: T[],
  maxPoints = 2500,
): T[] {
  if (points.length <= maxPoints) return points;
  const step = Math.ceil(points.length / maxPoints);
  const result: T[] = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const isEdge =
      i === 0 || i === points.length - 1 || (prev && prev.leg !== curr.leg);
    if (isEdge || i % step === 0) {
      result.push(curr);
    }
  }
  return result;
}
