import { SlidersHorizontal } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { BrandIcon } from './BrandIcon';

interface HeaderProps {
  onOpenSettings: () => void;
  isNative: boolean;
}

export function Header({ onOpenSettings, isNative }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/92 backdrop-blur-md safe-top">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 pb-3 pt-1 sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandIcon size={34} />
          <div className="leading-tight">
            <span className="block text-[17px] font-extrabold tracking-tight text-[var(--ink)]">
              {APP_CONFIG.brandName}
              <span className="text-[#78be10]">.</span>
            </span>
            {isNative && (
              <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                GPS nativo activo
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Ajustes de velocidad"
          title="Ajustes de velocidad"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-xs transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)] active:scale-95"
        >
          <SlidersHorizontal className="h-[19px] w-[19px]" />
        </button>
      </div>
    </header>
  );
}
