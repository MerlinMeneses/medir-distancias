import type { ActiveTab } from '../types/activity';

interface TabNavProps {
  activeTab: ActiveTab;
  onChange: (tab: ActiveTab) => void;
  historyCount: number;
}

const TABS: { id: ActiveTab; label: string }[] = [
  { id: 'record', label: 'Mi recorrido' },
  { id: 'speeds', label: 'Velocidades' },
  { id: 'history', label: 'Historial' },
];

export function TabNav({ activeTab, onChange, historyCount }: TabNavProps) {
  return (
    <nav
      aria-label="Navegación principal"
      className="mx-auto mt-4 max-w-6xl px-4 sm:px-6"
    >
      <div className="inline-flex w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-xs sm:w-auto">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-bold transition sm:flex-none sm:px-5 ${
                isActive
                  ? 'bg-[var(--ink)] text-white shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === 'history' && historyCount > 0 && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                    isActive
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                  }`}
                >
                  {historyCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
