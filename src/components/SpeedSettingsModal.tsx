import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { DEFAULT_THRESHOLDS } from '../config/appConfig';
import type { SpeedThresholds } from '../types/activity';

interface SpeedSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  thresholds: SpeedThresholds;
  onSave: (next: SpeedThresholds) => void;
}

export function SpeedSettingsModal({
  open,
  onOpenChange,
  thresholds,
  onSave,
}: SpeedSettingsModalProps) {
  const [fast, setFast] = useState(String(thresholds.fastMinKmh));
  const [slow, setSlow] = useState(String(thresholds.slowMinKmh));
  const [walk, setWalk] = useState(String(thresholds.walkMinKmh));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFast(String(thresholds.fastMinKmh));
      setSlow(String(thresholds.slowMinKmh));
      setWalk(String(thresholds.walkMinKmh));
      setError(null);
    }
  }, [open, thresholds]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const fastNum = Number(fast);
    const slowNum = Number(slow);
    const walkNum = Number(walk);

    if (
      !Number.isFinite(fastNum) ||
      !Number.isFinite(slowNum) ||
      !Number.isFinite(walkNum)
    ) {
      setError('Introduce valores numéricos válidos.');
      return;
    }

    if (walkNum < 0.1 || fastNum > 50 || slowNum < 0.1) {
      setError('Los valores deben estar entre 0.1 y 50 km/h.');
      return;
    }

    if (!(fastNum > slowNum && slowNum > walkNum)) {
      setError(
        'El orden debe ser: Corriendo rápido > Corriendo lento > Caminando.',
      );
      return;
    }

    onSave({
      fastMinKmh: Number(fastNum.toFixed(1)),
      slowMinKmh: Number(slowNum.toFixed(1)),
      walkMinKmh: Number(walkNum.toFixed(1)),
    });
    onOpenChange(false);
  };

  const handleReset = () => {
    setFast(String(DEFAULT_THRESHOLDS.fastMinKmh));
    setSlow(String(DEFAULT_THRESHOLDS.slowMinKmh));
    setWalk(String(DEFAULT_THRESHOLDS.walkMinKmh));
    setError(null);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="radix-overlay fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <Dialog.Content className="radix-dialog fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                Ajustes de velocidad
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-[var(--ink-muted)]">
                Velocidades mínimas en km/h. Por debajo de caminar se considera
                sin movimiento.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Cerrar ajustes"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--ink-muted)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block">
              <span className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--fast)]" />
                Corriendo rápido (km/h)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={0.1}
                max={50}
                step={0.1}
                required
                value={fast}
                onChange={(e) => setFast(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-base font-bold tabular-nums text-[var(--ink)] outline-none transition focus:border-[var(--ink)] focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--slow)]" />
                Corriendo lento (km/h)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={0.1}
                max={50}
                step={0.1}
                required
                value={slow}
                onChange={(e) => setSlow(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-base font-bold tabular-nums text-[var(--ink)] outline-none transition focus:border-[var(--ink)] focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--walk)]" />
                Caminando (km/h)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={0.1}
                max={50}
                step={0.1}
                required
                value={walk}
                onChange={(e) => setWalk(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-base font-bold tabular-nums text-[var(--ink)] outline-none transition focus:border-[var(--ink)] focus:bg-white"
              />
            </label>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <p className="text-xs text-[var(--ink-muted)]">
              Los ajustes se guardan automáticamente en tu dispositivo y se
              conservan al cerrar la app.
            </p>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="h-12 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--ink-muted)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
              >
                Restablecer
              </button>
              <button
                type="submit"
                className="h-12 flex-1 rounded-xl bg-[var(--accent)] px-5 text-sm font-extrabold text-[var(--accent-ink)] shadow-xs transition hover:bg-[var(--accent-hover)] active:scale-[0.99]"
              >
                Guardar ajustes
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
