import { CheckCircle2, Cloud, HardDrive, MapPin } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatAltitude } from '../lib/format';

interface SaveActivityCardProps {
  averageAltitudeM: number | null;
  hasCloudSession: boolean;
  onSave: (place: string) => Promise<void>;
  saved: boolean;
}

export function SaveActivityCard({
  averageAltitudeM,
  hasCloudSession,
  onSave,
  saved,
}: SaveActivityCardProps) {
  const [place, setPlace] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = place.trim();
    if (cleaned.length < 1 || cleaned.length > 160) {
      setError('Escribe un lugar (entre 1 y 160 caracteres).');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(cleaned);
    } catch {
      setError('No se pudo guardar la actividad. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  if (saved) {
    return (
      <section className="surface-card rounded-3xl border-[#b7e86d] bg-[#f4fce7] p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-[#4c8600]" />
          <div>
            <h3 className="text-base font-extrabold text-[var(--ink)]">
              Actividad guardada en tu historial
            </h3>
            <p className="text-sm text-[var(--ink-muted)]">
              Puedes revisar la ruta completa y exportarla en GPX desde la
              pestaña Historial.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        Actividad finalizada
      </p>
      <h3 className="mt-1 text-xl font-extrabold tracking-tight text-[var(--ink)]">
        Guardar en mi historial
      </h3>
      <p className="mt-1 text-sm text-[var(--ink-muted)]">
        Este es el resumen de tu recorrido. Ponle un lugar para identificarlo
        fácilmente.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2">
          <MapPin className="h-4 w-4 text-[var(--ink-muted)]" />
          <span className="font-semibold text-[var(--ink-muted)]">
            Altitud GPS promedio:
          </span>
          <span className="font-extrabold text-[var(--ink)]">
            {formatAltitude(averageAltitudeM)}
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-bold text-[var(--ink-muted)]">
          {hasCloudSession ? (
            <>
              <Cloud className="h-3.5 w-3.5 text-[#147a59]" />
              Se guarda local + nube
            </>
          ) : (
            <>
              <HardDrive className="h-3.5 w-3.5" />
              Se guarda en el dispositivo
            </>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="activity-place-input">
          Lugar
        </label>
        <input
          id="activity-place-input"
          type="text"
          maxLength={160}
          placeholder="Lugar (ej. Parque Metropolitano)"
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          className="h-12 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-semibold text-[var(--ink)] outline-none transition placeholder:font-medium placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:bg-white"
        />
        <button
          type="submit"
          disabled={saving}
          className="h-12 rounded-xl bg-[var(--accent)] px-6 text-sm font-extrabold text-[var(--accent-ink)] shadow-xs transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {saving ? 'Guardando…' : 'Guardar actividad'}
        </button>
      </form>

      {error && (
        <p className="mt-2 text-xs font-semibold text-red-600">{error}</p>
      )}
    </section>
  );
}
