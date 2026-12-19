import { ArrowRight, Globe2, MapPin } from 'lucide-react';
import { formatDistanceKm, formatDuration, formatShortDate } from '../lib/format';
import type { CountryInfo, SavedActivity } from '../types/activity';

interface RecentRoutesCardProps {
  lastCountry: CountryInfo | null;
  recentActivities: SavedActivity[];
  onViewAll: () => void;
  onSelectActivity: (activity: SavedActivity) => void;
}

export function RecentRoutesCard({
  lastCountry,
  recentActivities,
  onViewAll,
  onSelectActivity,
}: RecentRoutesCardProps) {
  const latestTwo = recentActivities.slice(0, 2);

  return (
    <section className="surface-card rounded-3xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe2 className="h-4 w-4 text-[var(--ink-muted)]" />
          <h3 className="text-sm font-extrabold text-[var(--ink)]">
            País y rutas recientes
          </h3>
        </div>
        {latestTwo.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-[var(--ink)] transition hover:bg-[var(--surface-subtle)]"
          >
            Ver rutas
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {lastCountry && (
        <p className="mt-1.5 text-xs font-semibold text-[var(--ink-muted)]">
          Último país:{' '}
          <span className="font-bold text-[var(--ink)]">{lastCountry.name}</span>
        </p>
      )}

      {latestTwo.length === 0 ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
          Tus dos últimas rutas aparecerán aquí automáticamente al guardar una
          actividad. Funciona sin conexión en tu dispositivo.
        </p>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {latestTwo.map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => onSelectActivity(act)}
              className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)]/70 px-3.5 py-2.5 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#5b8e0a]" />
                  <span className="truncate text-xs font-extrabold text-[var(--ink)]">
                    {act.place}
                  </span>
                </div>
                <span className="mt-0.5 block text-[11px] font-medium text-[var(--ink-muted)]">
                  {formatShortDate(act.startedAt)}
                </span>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <span className="block text-xs font-extrabold text-[var(--ink)]">
                  {formatDistanceKm(act.meters)}
                </span>
                <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                  {formatDuration(act.totalSeconds)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
