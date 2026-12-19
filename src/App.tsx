import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import * as Switch from '@radix-ui/react-switch';
import {
  Activity,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Settings,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { HistoryTab } from './components/HistoryTab';
import { MovementBreakdown } from './components/MovementBreakdown';
import { RecentRoutesCard } from './components/RecentRoutesCard';
import { RouteMap } from './components/RouteMap';
import { SaveActivityCard } from './components/SaveActivityCard';
import { SpeedSettingsModal } from './components/SpeedSettingsModal';
import { SpeedsTab } from './components/SpeedsTab';
import { TabNav } from './components/TabNav';
import { APP_CONFIG, DEFAULT_THRESHOLDS } from './config/appConfig';
import {
  formatDistanceKm,
  formatDuration,
  formatMeters,
  formatPace,
  formatSpeedKmh,
} from './lib/format';
import { compactRoutePoints } from './lib/geo';
import {
  applyGpsFix,
  createInitialSession,
  finishSession,
  getAverageAltitude,
  pauseSession,
  startSession,
  tickSession,
} from './lib/trackingEngine';
import {
  getCurrentCloudUser,
  persistActivity,
  removeActivity,
  signInWithCloudEmail,
  signOutCloud,
  signUpWithCloudEmail,
  syncActivitiesWithCloud,
  type SupabaseUserSummary,
} from './services/activityRepository';
import {
  getCurrentFix,
  openLocationSettings,
  startLocationWatcher,
  type WatcherHandle,
} from './services/geolocationService';
import {
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerSuccessHaptic,
} from './services/hapticsService';
import {
  loadActivities,
  loadBackgroundMode,
  loadDraftSession,
  loadLastCountry,
  loadThresholds,
  saveBackgroundMode,
  saveDraftSession,
  saveThresholds,
} from './services/storageService';
import type {
  ActiveTab,
  CountryInfo,
  SavedActivity,
  SpeedThresholds,
  TrackingSessionState,
} from './types/activity';

export function App() {
  const isNative = Capacitor.isNativePlatform();

  const [activeTab, setActiveTab] = useState<ActiveTab>('record');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [thresholds, setThresholds] = useState<SpeedThresholds>(DEFAULT_THRESHOLDS);
  const [backgroundMode, setBackgroundMode] = useState(true);
  const [session, setSession] = useState<TrackingSessionState>(() =>
    createInitialSession(),
  );
  const [activities, setActivities] = useState<SavedActivity[]>([]);
  const [selectedActivity, setSelectedActivity] = useState<SavedActivity | null>(
    null,
  );
  const [lastCountry, setLastCountry] = useState<CountryInfo | null>(null);
  const [savedCurrentRun, setSavedCurrentRun] = useState(false);
  const [cloudUser, setCloudUser] = useState<SupabaseUserSummary | null>(null);
  const [centerTrigger, setCenterTrigger] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);

  const watcherRef = useRef<WatcherHandle | null>(null);
  const thresholdsRef = useRef<SpeedThresholds>(thresholds);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const centerSeqRef = useRef(0);

  thresholdsRef.current = thresholds;

  // Hydrate persisted state & configure native plugins on launch
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (isNative) {
        StatusBar.setStyle({ style: Style.Light }).catch(() => {});
        StatusBar.setBackgroundColor({ color: '#f7f8f7' }).catch(() => {});
        SplashScreen.hide().catch(() => {});
      }

      const [savedThresh, savedBg, savedActs, savedCountry, draft, user] =
        await Promise.all([
          loadThresholds(),
          loadBackgroundMode(),
          loadActivities(),
          loadLastCountry(),
          loadDraftSession(),
          getCurrentCloudUser(),
        ]);

      if (!mounted) return;
      setThresholds(savedThresh);
      setBackgroundMode(savedBg);
      setActivities(savedActs);
      setLastCountry(savedCountry);
      setCloudUser(user);
      if (draft) {
        setSession(draft);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [isNative]);

  // Persist draft session periodically while active so accidental close doesn't lose data
  useEffect(() => {
    saveDraftSession(session).catch(() => {});
  }, [session.status, session.meters, session.points.length]);

  // Web Wake Lock helper when tracking in browser with backgroundMode ON
  const acquireWakeLock = useCallback(async () => {
    if (isNative || !backgroundMode) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      if (!wakeLockRef.current) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        wakeLockRef.current.addEventListener('release', () => {
          wakeLockRef.current = null;
        });
      }
    } catch {
      // Ignore Wake Lock restrictions
    }
  }, [isNative, backgroundMode]);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // Ignore
      }
      wakeLockRef.current = null;
    }
  }, []);

  // Manage GPS watcher lifecycle based on recording status
  useEffect(() => {
    if (session.status !== 'recording') {
      if (watcherRef.current) {
        watcherRef.current.stop().catch(() => {});
        watcherRef.current = null;
      }
      releaseWakeLock().catch(() => {});
      return;
    }

    let cancelled = false;
    let webWatchId: number | null = null;
    acquireWakeLock().catch(() => {});

    // Dual-source live tracking:
    // 1) Native BackgroundGeolocation watcher (keeps running with screen locked)
    startLocationWatcher(backgroundMode, {
      onFix: (fix) => {
        if (cancelled) return;
        setSession((prev) => applyGpsFix(prev, fix, thresholdsRef.current));
      },
      onError: (message, denied) => {
        if (cancelled) return;
        setSession((prev) => ({
          ...prev,
          gpsStatus: denied ? 'denied' : 'error',
          gpsMessage: message,
        }));
      },
    })
      .then((handle) => {
        if (cancelled) {
          handle.stop().catch(() => {});
        } else {
          watcherRef.current = handle;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSession((prev) => ({
            ...prev,
            gpsStatus: 'error',
            gpsMessage: 'No se pudo iniciar el GPS.',
          }));
        }
      });

    // 2) Simultaneous foreground WebView GPS watcher for instant real-time map updates
    if (isNative && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      webWatchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (cancelled) return;
          setSession((prev) =>
            applyGpsFix(
              prev,
              {
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                accuracy: pos.coords.accuracy,
                speedMps: pos.coords.speed,
                altitude: pos.coords.altitude,
                altitudeAccuracy: pos.coords.altitudeAccuracy,
                timestamp: pos.timestamp || Date.now(),
              },
              thresholdsRef.current,
            ),
          );
        },
        () => {
          // Silent: native watcher handles error UI
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 1000,
        },
      );
    }

    return () => {
      cancelled = true;
      if (webWatchId !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(webWatchId);
      }
      if (watcherRef.current) {
        watcherRef.current.stop().catch(() => {});
        watcherRef.current = null;
      }
    };
  }, [session.status, backgroundMode, acquireWakeLock, releaseWakeLock]);

  // 1-second timer tick while recording
  useEffect(() => {
    if (session.status !== 'recording') return;
    const id = window.setInterval(() => {
      setSession((prev) => tickSession(prev));
    }, 1000);
    return () => window.clearInterval(id);
  }, [session.status]);

  // Refresh timer & wake lock when returning to foreground
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setSession((prev) =>
          prev.status === 'recording' ? tickSession(prev) : prev,
        );
        if (session.status === 'recording') {
          acquireWakeLock().catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    let capListener: { remove: () => Promise<void> } | null = null;
    if (isNative) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          setSession((prev) =>
            prev.status === 'recording' ? tickSession(prev) : prev,
          );
        }
      })
        .then((handle) => {
          capListener = handle;
        })
        .catch(() => {});
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      capListener?.remove().catch(() => {});
    };
  }, [isNative, session.status, acquireWakeLock]);

  const handlePrimaryAction = async () => {
    if (session.status === 'recording') {
      await triggerLightHaptic();
      setSession((prev) => pauseSession(prev));
    } else if (session.status === 'paused') {
      await triggerMediumHaptic();
      setSession((prev) => startSession(prev));
    } else {
      await triggerMediumHaptic();
      setSavedCurrentRun(false);
      setSession((prev) => startSession(prev));
    }
  };

  const handleFinish = async () => {
    await triggerSuccessHaptic();
    setSession((prev) => finishSession(prev));
  };

  const handleCenterOnMe = async () => {
    await triggerLightHaptic();
    const fix = await getCurrentFix();
    if (!fix) {
      setSession((prev) => ({
        ...prev,
        gpsStatus: 'error',
        gpsMessage: 'No se pudo obtener tu ubicación actual.',
      }));
      return;
    }
    centerSeqRef.current += 1;
    setCenterTrigger({
      lat: fix.latitude,
      lng: fix.longitude,
      zoom: 16,
      seq: centerSeqRef.current,
    });
    setSession((prev) =>
      prev.status === 'recording'
        ? applyGpsFix(prev, fix, thresholdsRef.current)
        : {
            ...prev,
            gpsStatus: 'connected',
            gpsMessage: `GPS listo (±${Math.round(fix.accuracy)} m)`,
          },
    );
  };

  const handleToggleBackground = async (checked: boolean) => {
    setBackgroundMode(checked);
    await saveBackgroundMode(checked);
  };

  const handleSaveThresholds = async (next: SpeedThresholds) => {
    setThresholds(next);
    await saveThresholds(next);
  };

  const handleSaveActivity = async (place: string) => {
    const startPt = session.points[0] ?? null;
    const nowIso = new Date().toISOString();
    const record: SavedActivity = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `act_${Date.now()}`,
      sessionId: session.sessionId,
      startedAt: session.startedAt
        ? new Date(session.startedAt).toISOString()
        : nowIso,
      finishedAt: session.finishedAt
        ? new Date(session.finishedAt).toISOString()
        : nowIso,
      meters: session.meters,
      totalSeconds: session.totalSeconds,
      zoneTimes: session.zoneTimes,
      speedBins: session.speedBins,
      noSignalSeconds: session.noSignalSeconds,
      altitudeM: getAverageAltitude(session),
      startLat: startPt?.lat ?? null,
      startLng: startPt?.lng ?? null,
      place,
      routePoints: compactRoutePoints(session.points),
      syncStatus: 'local',
    };

    const nextList = await persistActivity(record);
    setActivities(nextList);
    setSavedCurrentRun(true);
    await saveDraftSession(null);
    await triggerSuccessHaptic();
  };

  const handleDeleteActivity = async (id: string) => {
    const nextList = await removeActivity(id);
    setActivities(nextList);
  };

  const primaryLabel =
    session.status === 'recording'
      ? 'Pausar actividad'
      : session.status === 'paused'
        ? 'Continuar actividad'
        : session.status === 'finished'
          ? 'Nueva actividad'
          : 'Iniciar actividad';

  const statusLabel =
    session.status === 'recording'
      ? 'Grabando recorrido'
      : session.status === 'paused'
        ? 'En pausa'
        : session.status === 'finished'
          ? 'Finalizada'
          : 'Sin iniciar';

  const canFinish =
    session.status === 'recording' || session.status === 'paused';

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <Header onOpenSettings={() => setSettingsOpen(true)} isNative={isNative} />

      <TabNav
        activeTab={activeTab}
        onChange={setActiveTab}
        historyCount={activities.length}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5 sm:px-6">
        {activeTab === 'record' && (
          <div className="space-y-5">
            {/* Hero header */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                  Registro de actividad
                </p>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
                  Tu recorrido, a tu ritmo.
                </h1>
                <p className="mt-1 text-sm font-medium text-[var(--ink-muted)]">
                  {session.status === 'ready'
                    ? 'Todo listo para salir'
                    : session.status === 'recording'
                      ? 'Registrando distancia, velocidad y ruta en vivo.'
                      : session.status === 'paused'
                        ? 'Actividad en pausa. Puedes continuar cuando quieras.'
                        : 'Actividad finalizada. Revisa tu resumen o inicia una nueva.'}
                </p>
              </div>
              {session.status === 'ready' && (
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--ink)] shadow-xs transition hover:bg-[var(--surface-subtle)] active:scale-95"
                >
                  <Activity className="h-4 w-4 text-[#5b8e0a]" />
                  Inicia tu ruta
                </button>
              )}
            </div>

            {/* Main Grid: Map & Controls + Stats Sidebar */}
            <div className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start">
              <div className="space-y-4">
                <RouteMap
                  points={session.points}
                  livePosition={session.livePosition}
                  gpsStatus={session.gpsStatus}
                  gpsMessage={session.gpsMessage}
                  onCenterRequest={handleCenterOnMe}
                  centerTrigger={centerTrigger}
                />

                {session.gpsStatus === 'denied' && isNative && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                    <span className="font-semibold">
                      Activa el permiso de ubicación en Ajustes para registrar tu
                      ruta.
                    </span>
                    <button
                      type="button"
                      onClick={() => openLocationSettings()}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-red-700 px-3 font-bold text-white"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Ajustes
                    </button>
                  </div>
                )}

                {/* Primary Action Bar */}
                <div className="flex items-stretch gap-3">
                  <button
                    type="button"
                    onClick={handlePrimaryAction}
                    className={`flex min-h-[56px] flex-1 items-center justify-center gap-2.5 rounded-2xl px-5 text-base font-extrabold shadow-sm transition active:scale-[0.99] ${
                      session.status === 'recording'
                        ? 'bg-[var(--ink)] text-white hover:opacity-95'
                        : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
                    }`}
                  >
                    {session.status === 'recording' ? (
                      <Pause className="h-5 w-5" />
                    ) : session.status === 'finished' ? (
                      <RotateCcw className="h-5 w-5" />
                    ) : (
                      <Play className="h-5 w-5 fill-current" />
                    )}
                    <span>{primaryLabel}</span>
                  </button>

                  {session.status !== 'finished' && (
                    <button
                      type="button"
                      disabled={!canFinish}
                      onClick={handleFinish}
                      className="inline-flex min-h-[56px] min-w-[120px] items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-extrabold text-[var(--ink)] shadow-xs transition hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Flag className="h-4 w-4" />
                      Finalizar
                    </button>
                  )}
                </div>

                {/* Background tracking switch */}
                <section className="surface-card rounded-3xl p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[var(--ink)]">
                        Mantener registro en segundo plano
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                        {isNative
                          ? 'Usa el servicio nativo de ubicación con notificación persistente para seguir midiendo con la pantalla bloqueada.'
                          : 'Mantiene la pantalla activa y actualiza el GPS al volver. En la app nativa (Android/iOS) funciona también con la pantalla bloqueada.'}
                      </p>
                    </div>
                    <Switch.Root
                      checked={backgroundMode}
                      onCheckedChange={handleToggleBackground}
                      aria-label="Mantener registro en segundo plano"
                      className="relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] p-1 transition data-[state=checked]:border-transparent data-[state=checked]:bg-[var(--ink)]"
                    >
                      <Switch.Thumb className="block h-6 w-6 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-6 data-[state=checked]:bg-[var(--accent)]" />
                    </Switch.Root>
                  </div>
                </section>

                {/* Save card after finishing */}
                {session.status === 'finished' && (
                  <SaveActivityCard
                    averageAltitudeM={getAverageAltitude(session)}
                    hasCloudSession={Boolean(cloudUser)}
                    onSave={handleSaveActivity}
                    saved={savedCurrentRun}
                  />
                )}

                <RecentRoutesCard
                  lastCountry={lastCountry}
                  recentActivities={activities}
                  onViewAll={() => setActiveTab('history')}
                  onSelectActivity={(act) => {
                    setSelectedActivity(act);
                    setActiveTab('history');
                  }}
                />
              </div>

              {/* Activity Stats Sidebar */}
              <aside className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                <div className="surface-card rounded-3xl p-4 sm:p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    Tiempo total
                  </p>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-[var(--ink)] sm:text-3xl">
                    {formatDuration(session.totalSeconds)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[var(--ink-muted)]">
                    {statusLabel}
                  </p>
                </div>

                <div className="surface-card rounded-3xl p-4 sm:p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    Distancia total
                  </p>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-[var(--ink)] sm:text-3xl">
                    {formatDistanceKm(session.meters)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[var(--ink-muted)]">
                    {formatMeters(session.meters)}
                  </p>
                </div>

                <div className="surface-card rounded-3xl p-4 sm:p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    Velocidad actual
                  </p>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-[var(--ink)]">
                    {formatSpeedKmh(session.currentSpeedKmh)}
                  </p>
                </div>

                <div className="surface-card rounded-3xl p-4 sm:p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    Ritmo promedio
                  </p>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-[var(--ink)]">
                    {formatPace(session.meters, session.totalSeconds)}
                  </p>
                </div>
              </aside>
            </div>

            <MovementBreakdown
              zoneTimes={session.zoneTimes}
              totalSeconds={session.totalSeconds}
              thresholds={thresholds}
            />
          </div>
        )}

        {activeTab === 'speeds' && (
          <SpeedsTab
            speedBins={session.speedBins}
            totalSeconds={session.totalSeconds}
            noSignalSeconds={session.noSignalSeconds}
          />
        )}

        {activeTab === 'history' && (
          <HistoryTab
            activities={activities}
            thresholds={thresholds}
            selectedActivity={selectedActivity}
            onSelectActivity={setSelectedActivity}
            onDelete={handleDeleteActivity}
            cloudUser={cloudUser}
            onCloudSignIn={async (email, password) => {
              const res = await signInWithCloudEmail(email, password);
              if (res.user) setCloudUser(res.user);
              return res.error;
            }}
            onCloudSignUp={async (email, password) => {
              const res = await signUpWithCloudEmail(email, password);
              if (res.user) setCloudUser(res.user);
              return res.error;
            }}
            onCloudSignOut={async () => {
              await signOutCloud();
              setCloudUser(null);
            }}
            onCloudSync={async () => {
              const res = await syncActivitiesWithCloud();
              setActivities(res.activities);
              if (res.error) return res.error;
              return res.syncedCount > 0
                ? `${res.syncedCount} actividad(es) sincronizada(s).`
                : 'Historial actualizado.';
            }}
          />
        )}
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg)] px-4 py-4 safe-bottom sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--ink-muted)]">
          <span className="font-bold text-[var(--ink)]">{APP_CONFIG.brandName}</span>
          <span>{APP_CONFIG.footerNote}</span>
        </div>
      </footer>

      <SpeedSettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        thresholds={thresholds}
        onSave={handleSaveThresholds}
      />
    </div>
  );
}
