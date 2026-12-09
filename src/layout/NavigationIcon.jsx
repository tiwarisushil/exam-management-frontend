import { cn, tone } from '../lib/ui.js';

export function NavigationIcon({ icon: Icon, color }) {
  if (!color) return <Icon size={19} strokeWidth={1.75} aria-hidden="true" />;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-current/20',
        tone[color],
      )}
    >
      <Icon size={16} strokeWidth={1.75} />
    </span>
  );
}
