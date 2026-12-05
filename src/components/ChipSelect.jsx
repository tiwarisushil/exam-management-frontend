import { Check } from 'lucide-react';

import { cn, emptyInline } from '../lib/ui.js';

/** Multi-select as toggleable chips; fits short lists such as subjects or batches. */
export function ChipSelect({
  options,
  value,
  onChange,
  disabled = false,
  emptyText = 'Nothing to choose from',
  label,
}) {
  const selected = new Set(value);

  if (options.length === 0) return <p className={emptyInline}>{emptyText}</p>;

  function toggle(optionValue) {
    const next = new Set(selected);
    if (next.has(optionValue)) next.delete(optionValue);
    else next.add(optionValue);
    onChange([...next]);
  }

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((option) => {
        const on = selected.has(option.value);
        return (
          <button
            key={option.value}
            type="button"
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold hover:not-disabled:border-primary disabled:opacity-50',
              on
                ? 'border-primary bg-primary-soft text-primary-ink'
                : 'border-border-strong bg-surface text-text',
            )}
            aria-pressed={on}
            onClick={() => toggle(option.value)}
            disabled={disabled || option.disabled}
            title={option.title}
          >
            {on && <Check size={14} aria-hidden="true" />}
            {option.label}
            {option.meta !== undefined && (
              <span className="rounded-full bg-surface-muted px-1.5 text-[11.5px] font-medium text-text-muted">
                {option.meta}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
