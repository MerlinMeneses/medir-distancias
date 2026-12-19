export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatDistanceKm(meters: number): string {
  const km = Math.max(0, meters) / 1000;
  return `${km.toFixed(2)} km`;
}

export function formatMeters(meters: number): string {
  const safe = Math.max(0, Math.round(meters));
  return `${safe.toLocaleString('es-MX')} metros recorridos`;
}

export function formatSpeedKmh(speedKmh: number): string {
  return `${Math.max(0, speedKmh).toFixed(1)} km/h`;
}

export function formatPace(meters: number, totalSeconds: number): string {
  if (meters < 10 || totalSeconds <= 0) {
    return '—:— /km';
  }
  const secPerKm = totalSeconds / (meters / 1000);
  if (!Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600 * 6) {
    return '—:— /km';
  }
  const minutes = Math.floor(secPerKm / 60);
  const seconds = Math.round(secPerKm % 60);
  const adjMin = seconds === 60 ? minutes + 1 : minutes;
  const adjSec = seconds === 60 ? 0 : seconds;
  return `${adjMin}:${String(adjSec).padStart(2, '0')} /km`;
}

export function formatPercent(part: number, total: number): string {
  if (total <= 0) return '0%';
  const pct = Math.round((part / total) * 100);
  return `${Math.min(100, Math.max(0, pct))}%`;
}

export function formatAltitude(altitudeM: number | null): string {
  if (altitudeM === null || !Number.isFinite(altitudeM)) {
    return 'No disponible';
  }
  return `${Math.round(altitudeM)} m s. n. m.`;
}

export function formatDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}

export function formatShortDate(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}
