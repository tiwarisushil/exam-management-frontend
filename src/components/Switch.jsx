import { cn } from '../lib/ui.js';

/** Accessible on/off switch (role="switch"), styled as a pill toggle. */
export function Switch({ checked, onChange, label, disabled = false, id }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cn(
        'relative h-6 w-10 shrink-0 rounded-full border-0 p-0 transition-colors duration-[140ms] disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-border-strong',
      )}
      onClick={() => onChange(!checked)}
      disabled={disabled}
    >
      <span
        className={cn(
          'absolute top-[3px] left-[3px] size-[18px] rounded-full bg-surface shadow-xs transition-transform duration-[140ms]',
          checked && 'translate-x-4',
        )}
        aria-hidden="true"
      />
    </button>
  );
}
