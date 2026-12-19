import { GPS_RULES } from '../config/appConfig';
import { formatDuration, formatPercent } from '../lib/format';
import type { SpeedBins } from '../types/activity';

interface SpeedsTabProps {
  speedBins: SpeedBins;
  totalSeconds: number;
  noSignalSeconds: number;
}

export function SpeedsTab({
  speedBins,
  totalSeconds,
  noSignalSeconds,
}: SpeedsTabProps) {
  // Determine highest active bin so default view shows 0..20 km/h (10 rows), expanding up to 54 km/h
  let maxLower = (GPS_RULES.defaultVisibleBinsCount - 1) * GPS_RULES.binSizeKmh;
  for (const [key, sec] of Object.entries(speedBins)) {
    const parsed = Number(key);
    if (Number.isFinite(parsed) && sec > 0 && parsed > maxLower) {
      maxLower = Math.min(parsed, GPS_RULES.maxSpeedBinKmh - GPS_RULES.binSizeKmh);
    }
  }

  const rows: { label: string; seconds: number }[] = [];
  for (let low = 0; low <= maxLower; low += GPS_RULES.binSizeKmh) {
    rows.push({
      label: `${low} a < ${low + GPS_RULES.binSizeKmh}`,
      seconds: speedBins[String(low)] ?? 0,
    });
  }

  const denom = Math.max(
    totalSeconds,
    rows.reduce((acc, r) => acc + r.seconds, 0) + noSignalSeconds,
  );

  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Intervalos de 2 km/h
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Tiempo por velocidad
          </h2>
        </div>
        <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2 text-right">
          <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            Tiempo total
          </span>
          <span className="text-lg font-extrabold tabular-nums text-[var(--ink)]">
            {formatDuration(totalSeconds)}
          </span>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--border)]">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/70">
              <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                Velocidad (km/h)
              </th>
              <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                Tiempo
              </th>
              <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                % del total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rows.map((row) => {
              const ratio = denom > 0 ? (row.seconds / denom) * 100 : 0;
              return (
                <tr
                  key={row.label}
                  className={row.seconds > 0 ? 'bg-[var(--surface)]' : 'bg-transparent'}
                >
                  <td className="px-4 py-3 text-sm font-semibold tabular-nums text-[var(--ink)]">
                    <div className="flex flex-col gap-1">
                      <span>{row.label}</span>
                      {ratio > 0 && (
                        <div className="h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent)]"
                            style={{ width: `${Math.max(4, Math.min(100, ratio))}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-bold tabular-nums text-[var(--ink)]">
                    {formatDuration(row.seconds)}
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-semibold tabular-nums text-[var(--ink-muted)]">
                    {formatPercent(row.seconds, denom)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm">
        <span className="font-semibold text-[var(--ink-muted)]">Sin señal GPS</span>
        <span className="font-extrabold tabular-nums text-[var(--ink)]">
          {formatDuration(noSignalSeconds)}
        </span>
      </div>
    </section>
  );
}
