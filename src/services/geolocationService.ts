import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  BackgroundGeolocationPlugin,
  CallbackError,
  Location,
} from '@capacitor-community/background-geolocation';
import type { GpsFix } from '../types/activity';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>(
  'BackgroundGeolocation',
);

export interface WatcherHandle {
  stop: () => Promise<void>;
}

export interface WatchCallbacks {
  onFix: (fix: GpsFix) => void;
  onError: (message: string, denied: boolean) => void;
}

/**
 * Starts a GPS watcher.
 * - On Android/iOS (Capacitor native): uses @capacitor-community/background-geolocation
 *   with a foreground service notification so tracking continues with screen locked.
 * - On Web browser: falls back to navigator.geolocation.watchPosition.
 */
export async function startLocationWatcher(
  backgroundEnabled: boolean,
  callbacks: WatchCallbacks,
): Promise<WatcherHandle> {
  if (Capacitor.isNativePlatform()) {
    const watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: backgroundEnabled ? 'Ruta GPS activa' : undefined,
        backgroundMessage: backgroundEnabled
          ? 'Registrando tu recorrido en segundo plano.'
          : undefined,
        requestPermissions: true,
        stale: false,
        distanceFilter: 2,
      },
      (position?: Location, error?: CallbackError) => {
        if (error) {
          const denied = error.code === 'NOT_AUTHORIZED';
          callbacks.onError(
            denied
              ? 'Permiso de ubicación denegado. Actívalo en Ajustes.'
              : error.message || 'Error al obtener ubicación GPS.',
            denied,
          );
          return;
        }
        if (position) {
          callbacks.onFix({
            latitude: position.latitude,
            longitude: position.longitude,
            accuracy: position.accuracy,
            speedMps: position.speed,
            altitude: position.altitude,
            altitudeAccuracy: position.altitudeAccuracy,
            timestamp: position.time ?? Date.now(),
          });
        }
      },
    );

    return {
      stop: async () => {
        try {
          await BackgroundGeolocation.removeWatcher({ id: watcherId });
        } catch {
          // Ignore if already removed
        }
      },
    };
  }

  // Web fallback
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    callbacks.onError('Este navegador no soporta geolocalización GPS.', false);
    return { stop: async () => {} };
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      callbacks.onFix({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        speedMps: pos.coords.speed,
        altitude: pos.coords.altitude,
        altitudeAccuracy: pos.coords.altitudeAccuracy,
        timestamp: pos.timestamp || Date.now(),
      });
    },
    (err) => {
      const denied = err.code === err.PERMISSION_DENIED;
      callbacks.onError(
        denied
          ? 'Permiso de ubicación denegado.'
          : err.code === err.TIMEOUT
            ? 'Tiempo de espera agotado al buscar GPS.'
            : 'No se pudo obtener la señal GPS.',
        denied,
      );
    },
    {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0,
    },
  );

  return {
    stop: async () => {
      navigator.geolocation.clearWatch(watchId);
    },
  };
}

/**
 * Gets a single high-accuracy GPS position to center the map on demand.
 */
export async function getCurrentFix(): Promise<GpsFix | null> {
  if (Capacitor.isNativePlatform()) {
    return new Promise<GpsFix | null>((resolve) => {
      let settled = false;
      let watcherId = '';

      const done = (value: GpsFix | null) => {
        if (settled) return;
        settled = true;
        if (watcherId) {
          BackgroundGeolocation.removeWatcher({ id: watcherId }).catch(() => {});
        }
        resolve(value);
      };

      const timer = window.setTimeout(() => done(null), 15000);

      BackgroundGeolocation.addWatcher(
        {
          requestPermissions: true,
          stale: false,
          distanceFilter: 0,
        },
        (position?: Location, error?: CallbackError) => {
          window.clearTimeout(timer);
          if (error || !position) {
            done(null);
            return;
          }
          done({
            latitude: position.latitude,
            longitude: position.longitude,
            accuracy: position.accuracy,
            speedMps: position.speed,
            altitude: position.altitude,
            altitudeAccuracy: position.altitudeAccuracy,
            timestamp: position.time ?? Date.now(),
          });
        },
      )
        .then((id) => {
          watcherId = id;
          if (settled) {
            BackgroundGeolocation.removeWatcher({ id }).catch(() => {});
          }
        })
        .catch(() => {
          window.clearTimeout(timer);
          done(null);
        });
    });
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return null;
  }

  return new Promise<GpsFix | null>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          speedMps: pos.coords.speed,
          altitude: pos.coords.altitude,
          altitudeAccuracy: pos.coords.altitudeAccuracy,
          timestamp: pos.timestamp || Date.now(),
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

export async function openLocationSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await BackgroundGeolocation.openSettings();
  } catch {
    // Ignore
  }
}
