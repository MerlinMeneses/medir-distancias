import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Cloud,
  Download,
  HardDrive,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  formatAltitude,
  formatDateTime,
  formatDistanceKm,
  formatDuration,
  formatPace,
} from '../lib/format';
import { buildGpxString } from '../lib/geo';
import type { SupabaseUserSummary } from '../services/activityRepository';
import { isSupabaseConfigured } from '../services/supabaseClient';
import type { SavedActivity, SpeedThresholds } from '../types/activity';
import { MovementBreakdown } from './MovementBreakdown';
import { RouteMap } from './RouteMap';

interface HistoryTabProps {
  activities: SavedActivity[];
  thresholds: SpeedThresholds;
  selectedActivity: SavedActivity | null;
  onSelectActivity: (activity: SavedActivity | null) => void;
  onDelete: (id: string) => Promise<void>;
  cloudUser: SupabaseUserSummary | null;
  onCloudSignIn: (email: string, password: string) => Promise<string | null>;
  onCloudSignUp: (email: string, password: string) => Promise<string | null>;
  onCloudSignOut: () => Promise<void>;
  onCloudSync: () => Promise<string | null>;
}

export function HistoryTab({
  activities,
  thresholds,
  selectedActivity,
  onSelectActivity,
  onDelete,
  cloudUser,
  onCloudSignIn,
  onCloudSignUp,
  onCloudSignOut,
  onCloudSync,
}: HistoryTabProps) {
  const [query, setQuery] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const filtered = activities.filter((act) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      act.place.toLowerCase().includes(q) ||
      formatDateTime(act.startedAt).toLowerCase().includes(q)
    );
  });

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const err =
        authMode === 'login'
          ? await onCloudSignIn(email.trim(), password)
          : await onCloudSignUp(email.trim(), password);
      if (err) {
        setAuthError(err);
      } else {
        setPassword('');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const msg = await onCloudSync();
      setSyncMessage(msg ?? 'Sincronización completa.');
    } finally {
      setSyncing(false);
    }
  };

  const handleExportGpx = async (activity: SavedActivity) => {
    if (activity.routePoints.length === 0) {
      setExportStatus('Esta actividad no contiene puntos GPS para exportar.');
      return;
    }

    const gpx = buildGpxString(activity);
    const safeName = (activity.place || 'actividad')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40);
    const filename = `ruta-gps-${safeName || 'recorrido'}.gpx`;

    try {
      if (Capacitor.isNativePlatform()) {
        const result = await Filesystem.writeFile({
          path: filename,
          data: gpx,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        await Share.share({
          title: activity.place,
          text: `Recorrido ${formatDistanceKm(activity.meters)} · ${formatDuration(activity.totalSeconds)}`,
          url: result.uri,
          dialogTitle: 'Compartir ruta GPX',
        });
        setExportStatus('Ruta GPX lista para compartir.');
        return;
      }

      const blob = new Blob([gpx], { type: 'application/gpx+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportStatus('Archivo GPX descargado.');
    } catch {
      setExportStatus('No se pudo exportar la ruta GPX.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Cloud Sync / Local Status Banner */}
      <section className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Tus recorridos guardados
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
              Historial de actividades
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--ink-muted)]">
            {cloudUser ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-[#147a59]" />
                <span className="max-w-[160px] truncate">{cloudUser.email}</span>
              </>
            ) : (
              <>
                <HardDrive className="h-3.5 w-3.5" />
                <span>Modo local (offline)</span>
              </>
            )}
          </div>
        </div>

        {/* Optional Supabase Cloud Auth Panel */}
        {isSupabaseConfigured ? (
          cloudUser ? (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--ink)] px-4 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`}
                />
                {syncing ? 'Sincronizando…' : 'Sincronizar ahora'}
              </button>
              <button
                type="button"
                onClick={onCloudSignOut}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink-muted)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
              >
                <LogOut className="h-4 w-4" />
                Cerrar sesión
              </button>
              {syncMessage && (
                <span className="text-xs font-semibold text-[#147a59]">
                  {syncMessage}
                </span>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleAuthSubmit}
              className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4"
            >
              <p className="text-xs font-bold text-[var(--ink)]">
                Opcional: inicia sesión para respaldar tu historial en Supabase
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <input
                  type="email"
                  required
                  placeholder="Correo electrónico"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 rounded-xl border border-[var(--border)] bg-white px-3 text-sm font-medium outline-none focus:border-[var(--ink)]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 rounded-xl border border-[var(--border)] bg-white px-3 text-sm font-medium outline-none focus:border-[var(--ink)]"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="h-11 rounded-xl bg-[var(--accent)] px-4 text-sm font-extrabold text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {authBusy
                    ? 'Cargando…'
                    : authMode === 'login'
                      ? 'Iniciar sesión'
                      : 'Crear cuenta'}
                </button>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setAuthMode(authMode === 'login' ? 'signup' : 'login')
                  }
                  className="font-bold text-[var(--ink)] underline underline-offset-2"
                >
                  {authMode === 'login'
                    ? '¿No tienes cuenta? Regístrate'
                    : '¿Ya tienes cuenta? Inicia sesión'}
                </button>
                {authError && (
                  <span className="font-semibold text-red-600">{authError}</span>
                )}
              </div>
            </form>
          )
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-muted)]">
            Tus actividades se guardan localmente en este dispositivo (funciona
            sin internet). Cuando quieras activar cuentas y sincronización en la
            nube, solo agrega{' '}
            <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono text-[11px] text-[var(--ink)]">
              VITE_SUPABASE_URL
            </code>{' '}
            y{' '}
            <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono text-[11px] text-[var(--ink)]">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            en tu archivo <code className="font-mono text-[11px]">.env</code>.
          </p>
        )}

        {/* Search input */}
        {activities.length > 0 && (
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              placeholder="Buscar por lugar o fecha…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-10 pr-4 text-sm font-medium outline-none transition focus:border-[var(--ink)] focus:bg-white"
            />
          </div>
        )}

        {/* Activity List / Table */}
        {filtered.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[var(--border)] py-12 text-center">
            <MapPin className="mx-auto h-8 w-8 text-[var(--ink-muted)]/60" />
            <p className="mt-2 text-sm font-bold text-[var(--ink)]">
              {activities.length === 0
                ? 'Aún no tienes recorridos guardados'
                : 'No hay resultados para tu búsqueda'}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Inicia y finaliza una actividad en «Mi recorrido» para guardarla
              aquí.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--border)]">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/70">
                  <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    Fecha y hora
                  </th>
                  <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    Lugar
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    Distancia
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    Tiempo
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    Altitud prom.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((act) => (
                  <tr
                    key={act.id}
                    onClick={() => {
                      setExportStatus(null);
                      onSelectActivity(act);
                    }}
                    className="cursor-pointer bg-[var(--surface)] transition hover:bg-[var(--bg)]"
                  >
                    <td className="px-4 py-3.5 text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
                      {formatDateTime(act.startedAt)}
                    </td>
                    <td className="px-4 py-3.5 text-sm font-bold text-[var(--ink)]">
                      <div className="flex items-center gap-2">
                        <span className="truncate">{act.place}</span>
                        {act.syncStatus === 'synced' && (
                          <Cloud
                            className="h-3.5 w-3.5 shrink-0 text-[#147a59]"
                            aria-label="Sincronizado en la nube"
                          />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right text-sm font-extrabold tabular-nums text-[var(--ink)]">
                      {formatDistanceKm(act.meters)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-sm font-bold tabular-nums text-[var(--ink)]">
                      {formatDuration(act.totalSeconds)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
                      {formatAltitude(act.altitudeM)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Activity Detail Dialog with Full Route Replay Map & GPX Export */}
      <Dialog.Root
        open={selectedActivity !== null}
        onOpenChange={(open) => {
          if (!open) {
            setExportStatus(null);
            onSelectActivity(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="radix-overlay fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
          <Dialog.Content className="radix-dialog fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-24px)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--bg)] p-5 shadow-2xl sm:p-6">
            {selectedActivity && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Dialog.Title className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                      {selectedActivity.place}
                    </Dialog.Title>
                    <Dialog.Description className="mt-0.5 text-xs font-semibold text-[var(--ink-muted)]">
                      {formatDateTime(selectedActivity.startedAt)}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close
                    aria-label="Cerrar detalle"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] transition hover:text-[var(--ink)]"
                  >
                    <X className="h-5 w-5" />
                  </Dialog.Close>
                </div>

                {/* Stats summary */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="surface-card rounded-2xl p-3.5">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                      Tiempo
                    </span>
                    <span className="mt-1 block text-lg font-extrabold tabular-nums text-[var(--ink)]">
                      {formatDuration(selectedActivity.totalSeconds)}
                    </span>
                  </div>
                  <div className="surface-card rounded-2xl p-3.5">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                      Distancia
                    </span>
                    <span className="mt-1 block text-lg font-extrabold tabular-nums text-[var(--ink)]">
                      {formatDistanceKm(selectedActivity.meters)}
                    </span>
                  </div>
                  <div className="surface-card rounded-2xl p-3.5">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                      Ritmo prom.
                    </span>
                    <span className="mt-1 block text-lg font-extrabold tabular-nums text-[var(--ink)]">
                      {formatPace(
                        selectedActivity.meters,
                        selectedActivity.totalSeconds,
                      )}
                    </span>
                  </div>
                  <div className="surface-card rounded-2xl p-3.5">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                      Altitud prom.
                    </span>
                    <span className="mt-1 block text-sm font-extrabold tabular-nums text-[var(--ink)]">
                      {formatAltitude(selectedActivity.altitudeM)}
                    </span>
                  </div>
                </div>

                {/* Full route replay map */}
                {selectedActivity.routePoints.length > 0 ? (
                  <RouteMap
                    points={selectedActivity.routePoints}
                    showControls={false}
                    fitToRoute
                    heightClass="h-[260px] sm:h-[300px]"
                  />
                ) : (
                  <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                    Esta actividad no tiene puntos GPS registrados para dibujar
                    en el mapa.
                  </div>
                )}

                <MovementBreakdown
                  zoneTimes={selectedActivity.zoneTimes}
                  totalSeconds={selectedActivity.totalSeconds}
                  thresholds={thresholds}
                />

                {exportStatus && (
                  <p className="text-xs font-semibold text-[#147a59]">
                    {exportStatus}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleExportGpx(selectedActivity)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--ink)] px-4 text-sm font-bold text-white transition hover:opacity-90"
                  >
                    <Download className="h-4 w-4" />
                    Exportar / Compartir GPX
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(selectedActivity.id);
                      onSelectActivity(null);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-700 transition hover:bg-red-100"
                  >
                    <Trash2 className="h-4 w-4" />
                    Eliminar
                  </button>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
