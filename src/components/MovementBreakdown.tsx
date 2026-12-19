import { ZONE_META } from '../config/appConfig';
import { formatDuration, formatPercent } from '../lib/format';
import type { SpeedThresholds, ZoneTimes } from '../types/activity';

interface MovementBreakdownProps {
  zoneTimes: ZoneTimes;
  totalSeconds: number;
  thresholds: SpeedThresholds;
}

export function MovementBreakdown({
  zoneTimes,
  totalSeconds,
  thresholds,
}: MovementBreakdownProps) {
  const denom =
    totalSeconds > 0
      ? totalSeconds
      : zoneTimes.fast + zoneTimes.slow + zoneTimes.walk + zoneTimes.still;

  const cards = [
    {
      key: 'fast' as const,
      range: `≥ ${thresholds.fastMinKmh} km/h`,
      seconds: zoneTimes.fast,
    },
    {
      key: 'slow' as const,
      range: `${thresholds.slowMinKmh}–${thresholds.fastMinKmh} km/h`,
      seconds: zoneTimes.slow,
    },
    {
      key: 'walk' as const,
      range: `${thresholds.walkMinKmh}–${thresholds.slowMinKmh} km/h`,
      seconds: zoneTimes.walk,
    },
    {
      key: 'still' as const,
      range: `< ${thresholds.walkMinKmh} km/h`,
      seconds: zoneTimes.still,
    },
  ];

  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Distribución del tiempo por movimiento
          </p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[var(--ink)]">
            Tu movimiento, en detalle
          </h2>
        </div>
        <span className="shrink-0 rounded-xl bg-[var(--surface-subtle)] px-3 py-1.5 text-sm font-extrabold tabular-nums text-[var(--ink)]">
          {formatDuration(denom)}
        </span>
      </div>

      {/* Stacked progress bar */}
      <div
        className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]"
        role="img"
        aria-label="Distribución proporcional del tiempo por tipo de movimiento"
      >
        {denom > 0 &&
          cards.map((card) => {
            const widthPct = (card.seconds / denom) * 100;
            if (widthPct <= 0) return null;
            return (
              <div
                key={card.key}
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: ZONE_META[card.key].color,
                }}
                className="h-full transition-all duration-300"
              />
            );
          })}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const meta = ZONE_META[card.key];
          return (
            <div
              key={card.key}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/60 p-3.5"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span className="truncate text-[12px] font-bold text-[var(--ink)]">
                  {meta.label}
                </span>
              </div>
              <p className="mt-0.5 pl-4 text-[11px] font-medium text-[var(--ink-muted)]">
                {card.range}
              </p>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-[18px] font-extrabold tabular-nums tracking-tight text-[var(--ink)]">
                  {formatDuration(card.seconds)}
                </span>
                <span className="text-[12px] font-bold tabular-nums text-[var(--ink-muted)]">
                  {formatPercent(card.seconds, denom)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
