import { cn } from '../lib/ui.js';

/** Tab strip driven by the caller (usually a URL search param), so tabs survive reloads. */
export function Tabs({ tabs, value, onChange, label, actions, wrapOnMobile = false }) {
  return (
    <div className="flex items-center gap-3 overflow-x-auto overflow-y-hidden border-b border-border">
      <div
        className={cn(
          'flex shrink-0 gap-1',
          wrapOnMobile && 'max-sm:min-w-0 max-sm:flex-1 max-sm:flex-wrap',
        )}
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
                wrapOnMobile &&
                  'max-sm:h-11 max-sm:grow max-sm:justify-center max-sm:px-2 max-sm:text-sm',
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
                    'h-5 min-w-5 border px-1.5 text-center text-[11.5px] leading-[18px]',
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
      {actions && <div className="ml-auto flex shrink-0 items-center gap-3">{actions}</div>}
    </div>
  );
}
