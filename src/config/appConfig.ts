import type { SpeedThresholds } from '../types/activity';

export const APP_CONFIG = {
  brandName: 'Ruta GPS',
  tagline: 'Tu actividad GPS',
  footerNote: 'Distancias aproximadas según la precisión del GPS',
  storageKeys: {
    activities: 'ruta-gps-activities-v1',
    thresholds: 'ruta-gps-thresholds-v1',
    backgroundMode: 'ruta-background-mode',
    lastCountry: 'ruta-last-country-v1',
    draftSession: 'ruta-gps-draft-session-v1',
  },
} as const;

export const DEFAULT_THRESHOLDS: SpeedThresholds = {
  fastMinKmh: 10,
  slowMinKmh: 6,
  walkMinKmh: 1,
};

/**
 * GPS filtering rules matched to the original app behavior.
 */
export const GPS_RULES = {
  maxAccuracyMeters: 40,
  maxSpeedMps: 15, // 54 km/h
  minSegmentMeters: 3,
  staleSignalMs: 15_000,
  maxAltitudeAccuracyMeters: 50,
  maxSpeedBinKmh: 54,
  binSizeKmh: 2,
  defaultVisibleBinsCount: 10, // 0..20 km/h
} as const;

export const ZONE_META = {
  fast: {
    label: 'Corriendo rápido',
    shortLabel: 'Rápido',
    color: 'var(--fast)',
    stroke: '#8fdc18',
    textClass: 'text-[#5b8e0a]',
    dotClass: 'bg-[var(--fast)]',
  },
  slow: {
    label: 'Corriendo lento',
    shortLabel: 'Lento',
    color: 'var(--slow)',
    stroke: '#1ea87c',
    textClass: 'text-[#147a59]',
    dotClass: 'bg-[var(--slow)]',
  },
  walk: {
    label: 'Caminando',
    shortLabel: 'Caminando',
    color: 'var(--walk)',
    stroke: '#3c8ce7',
    textClass: 'text-[#2563a8]',
    dotClass: 'bg-[var(--walk)]',
  },
  still: {
    label: 'Sin movimiento',
    shortLabel: 'Sin mov.',
    color: 'var(--still)',
    stroke: '#9fa69f',
    textClass: 'text-[var(--ink-muted)]',
    dotClass: 'bg-[var(--still)]',
  },
} as const;

export const MAP_CONFIG = {
  // CartoDB Positron light basemap matches the clean off-white aesthetic
  tileUrl:
    'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?api_key=' +
    (import.meta.env.VITE_CARTO_API_KEY ||
      'eyJhbGciOiJIUzI1NiJ9.eyJhIjoiYWNfazU1cWo4ZmciLCJqdGkiOiJlZWIxOTViZTU0YzY2MjQwMWRlMDE1N2U4MjhkYTZiYiJ9.QiOlOsE1KOZzLx89OKhUFUHqQ9WKXcPr_0LMOtQIGCI'),
  cartoApiName: import.meta.env.VITE_CARTO_API_NAME || 'GPSejercicio',
  tileAttribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
  fallbackCenter: [23.6345, -102.5528] as [number, number], // México default overview
  fallbackZoom: 4,
  trackingZoom: 16,
} as const;
