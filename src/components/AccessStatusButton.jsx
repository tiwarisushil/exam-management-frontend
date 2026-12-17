import { Pause, Play } from 'lucide-react';
import { cn } from '../lib/ui.js';

export function AccessStatusButton({ name, suspended, expired = false, disabled, onClick }) {
  const action = expired ? 'Manage expiry for' : suspended ? 'Enable' : 'Suspend';
  const Icon = suspended ? Play : Pause;
  return (
    <button
      type="button"
      title={action + ' ' + name}
      aria-label={action + ' ' + name}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold hover:underline disabled:opacity-60',
        expired
          ? 'bg-gray-200 text-gray-700'
          : suspended
            ? 'bg-red-200 text-danger-ink'
            : 'bg-success-soft text-success',
      )}
    >
      {!expired && <Icon size={13} aria-hidden="true" />}
      {expired ? 'Expired' : suspended ? 'Suspended' : 'Enabled'}
    </button>
  );
}
