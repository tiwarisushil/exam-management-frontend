import { cn } from '../lib/ui.js';

/** Tab strip driven by the caller (usually a URL search param), so tabs survive reloads. */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div
      className="flex gap-1 overflow-x-auto border-b border-border"
      role="tablist"
      aria-label={label}
    >
      {tabs.map((tab) => {
        const on = value === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={on}
            className={cn(
              '-mb-px inline-flex h-10 items-center gap-2 border-0 border-b-2 bg-transparent px-3.5 font-semibold whitespace-nowrap',
              on
                ? 'border-primary text-primary-ink'
                : 'border-transparent text-text-muted hover:text-text',
            )}
            onClick={() => onChange(tab.value)}
          >
            {tab.icon && <tab.icon size={16} aria-hidden="true" />}
            {tab.label}
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'h-5 min-w-5 rounded-full border px-1.5 text-center text-[11.5px] leading-[18px]',
                  on
                    ? 'border-primary-soft-border bg-primary-soft text-primary-ink'
                    : 'border-border bg-surface-muted text-text-muted',
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
