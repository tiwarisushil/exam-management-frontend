import { ChevronDown, ListFilter } from 'lucide-react';
import { button, cn } from '../lib/ui.js';

const statuses = { enabled: 'Enabled', suspended: 'Suspended', expired: 'Expired' };

export function AccessStatusFilter({ value, onChange, includeExpired = false }) {
  return (
    <label
      className={cn(
        button('secondary'),
        'relative h-10 gap-2 focus-within:ring-2 focus-within:ring-primary',
        value && 'border-primary-soft-border! bg-primary-soft! text-primary-ink',
      )}
    >
      <select
        aria-label="Filter by status"
        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">All statuses</option>
        {Object.entries(statuses).map(([key, label]) =>
          key !== 'expired' || includeExpired ? (
            <option key={key} value={key}>
              {label}
            </option>
          ) : null,
        )}
      </select>
      <ListFilter size={16} aria-hidden="true" />
      {statuses[value] ?? 'Status'}
      <ChevronDown size={14} className="peer-[:open]:rotate-180" aria-hidden="true" />
    </label>
  );
}
