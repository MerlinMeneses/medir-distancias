import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { MAP_CONFIG, ZONE_META } from '../config/appConfig';
import type { GpsSignalStatus, LivePosition, TrackPoint } from '../types/activity';

interface RouteMapProps {
  points: TrackPoint[];
  livePosition?: LivePosition | null;
  gpsStatus?: GpsSignalStatus;
  gpsMessage?: string;
  onCenterRequest?: () => void;
  centerTrigger?: { lat: number; lng: number; zoom?: number; seq: number } | null;
  interactive?: boolean;
  heightClass?: string;
  showControls?: boolean;
  fitToRoute?: boolean;
}

export function RouteMap({
  points,
  livePosition = null,
  gpsStatus = 'disconnected',
  gpsMessage = 'GPS sin conectar',
  onCenterRequest,
  centerTrigger = null,
  interactive = true,
  heightClass = 'h-[350px] sm:h-[420px] lg:h-[460px]',
  showControls = true,
  fitToRoute = false,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const startMarkerRef = useRef<L.CircleMarker | null>(null);
  const hasAutoCenteredRef = useRef(false);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: MAP_CONFIG.fallbackCenter,
      zoom: MAP_CONFIG.fallbackZoom,
      zoomControl: false,
      dragging: interactive,
      touchZoom: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
    });

    L.tileLayer(MAP_CONFIG.tileUrl, {
      attribution: MAP_CONFIG.tileAttribution,
      maxZoom: 19,
    }).addTo(map);

    if (interactive) {
      L.control.zoom({ position: 'bottomright' }).addTo(map);
    }

    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    const initTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 300);

    return () => {
      window.clearTimeout(initTimer);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markerRef.current = null;
      startMarkerRef.current = null;
    };
  }, [interactive]);

  // Draw color-coded polyline segments by speed zone
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (points.length === 0) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (startMarkerRef.current) {
        startMarkerRef.current.remove();
        startMarkerRef.current = null;
      }
      return;
    }

    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      // Do not connect across paused legs
      if (prev.leg !== curr.leg) continue;

      const stroke = ZONE_META[curr.zone].stroke;
      L.polyline(
        [
          [prev.lat, prev.lng],
          [curr.lat, curr.lng],
        ],
        {
          color: stroke,
          weight: 5,
          opacity: 0.92,
          lineCap: 'round',
          lineJoin: 'round',
        },
      ).addTo(layer);
    }

    // Start marker
    const first = points[0];
    if (startMarkerRef.current) {
      startMarkerRef.current.setLatLng([first.lat, first.lng]);
    } else {
      startMarkerRef.current = L.circleMarker([first.lat, first.lng], {
        radius: 6,
        color: '#181b18',
        weight: 2.5,
        fillColor: '#ffffff',
        fillOpacity: 1,
      }).addTo(map);
    }

    // Current position pulsing dot (always prefers livePosition for real-time movement)
    const last = livePosition
      ? { lat: livePosition.lat, lng: livePosition.lng }
      : points.length > 0
        ? points[points.length - 1]
        : null;

    if (!last) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const icon = L.divIcon({
      className: 'custom-gps-dot',
      html: `<div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
        <span class="gps-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(143,220,24,0.55);"></span>
        <span style="position:relative;width:12px;height:12px;border-radius:9999px;background:#181b18;border:2.5px solid #b9f833;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></span>
      </div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    if (markerRef.current) {
      markerRef.current.setLatLng([last.lat, last.lng]);
    } else {
      markerRef.current = L.marker([last.lat, last.lng], { icon }).addTo(map);
    }

    if (fitToRoute && points.length > 0) {
      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
      }
    } else if (!hasAutoCenteredRef.current) {
      map.setView([last.lat, last.lng], MAP_CONFIG.trackingZoom, { animate: true });
      hasAutoCenteredRef.current = true;
    } else {
      map.panTo([last.lat, last.lng], { animate: true, duration: 0.35 });
    }
  }, [points, livePosition, fitToRoute]);

  // Manual center request trigger
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !centerTrigger) return;
    map.setView(
      [centerTrigger.lat, centerTrigger.lng],
      centerTrigger.zoom ?? MAP_CONFIG.trackingZoom,
      { animate: true },
    );
    hasAutoCenteredRef.current = true;
  }, [centerTrigger]);

  const statusColor =
    gpsStatus === 'connected'
      ? 'bg-[#6fc50a]'
      : gpsStatus === 'connecting'
        ? 'bg-amber-400 animate-pulse'
        : gpsStatus === 'weak' || gpsStatus === 'unstable'
          ? 'bg-amber-500'
          : gpsStatus === 'denied' || gpsStatus === 'error' || gpsStatus === 'stale'
            ? 'bg-red-500'
            : 'bg-[#9fa69f]';

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[#edf1ed] shadow-[var(--shadow-card)] ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {showControls && (
        <>
          {/* Top-left GPS status pill */}
          <div className="pointer-events-none absolute left-3 top-3 z-[400] max-w-[calc(100%-76px)]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white/95 px-3 py-1.5 text-xs font-bold text-[var(--ink)] shadow-sm backdrop-blur-sm">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusColor}`} />
              <span className="truncate">{gpsMessage}</span>
            </div>
          </div>

          {/* Top-right center button (>= 44x44px touch target) */}
          {onCenterRequest && (
            <button
              type="button"
              onClick={onCenterRequest}
              aria-label="Centrar en mi ubicación"
              title="Centrar en mi ubicación"
              className="absolute right-3 top-3 z-[400] inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-white/95 text-[var(--ink)] shadow-sm backdrop-blur-sm transition hover:bg-white active:scale-95"
            >
              <LocateFixed className="h-5 w-5" />
            </button>
          )}
        </>
      )}

      {/* Bottom-left color legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400]">
        <div className="flex items-center gap-3 rounded-full border border-[var(--border)] bg-white/92 px-3 py-1.5 text-[11px] font-bold text-[var(--ink)] shadow-sm backdrop-blur-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--fast)]" />
            Rápido
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--slow)]" />
            Lento
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--walk)]" />
            Caminando
          </span>
        </div>
      </div>
    </div>
  );
}
