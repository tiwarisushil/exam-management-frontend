import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

import { cn } from '../lib/ui.js';

/**
 * A clickable column header. Pass the state from useSort().
 * `first` is the direction used on the first click (desc suits scores and dates).
 */
export function SortHeader({ label, column, sort, onSort, first = 'asc', className }) {
  const active = sort?.key === column;
  const Icon = !active ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown;
  const centred = className?.includes('text-center');
  return (
    <th
      scope="col"
      className={className}
      aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(column, first)}
        className={cn(
          'inline-flex items-center gap-1 font-semibold hover:text-text',
          active && 'text-text',
          centred && 'justify-center',
        )}
      >
        {label}
        <Icon
          size={13}
          aria-hidden="true"
          className={active ? undefined : 'opacity-40'}
        />
        {active && (
          <span className="sr-only">
            {sort.direction === 'asc' ? ', sorted ascending' : ', sorted descending'}
          </span>
        )}
      </button>
    </th>
  );
}
