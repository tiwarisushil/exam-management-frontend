import { ChevronLeft, ChevronRight } from 'lucide-react';

import { button, select } from '../lib/ui.js';
import { PAGE_SIZES } from '../lib/pagination.js';

export function Pagination({
  page,
  totalPages,
  onChange,
  pageSize,
  onPageSizeChange,
  pageSizeLabel = 'Rows per page',
}) {
  if (!onPageSizeChange && (!totalPages || totalPages <= 1)) return null;
  const lastPage = Math.max(1, totalPages ?? 1);

  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 p-2 max-sm:px-0"
      aria-label="Pagination"
    >
      {onPageSizeChange && (
        <label className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-text-muted">
          {pageSizeLabel}
          <select
            className={`${select} w-auto!`}
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          className={button('secondary', 'sm')}
          disabled={page <= 1}
          onClick={() => onChange(Math.min(page - 1, lastPage))}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Previous
        </button>
        <span className="text-[12.5px] text-text-muted">
          Page {page} of {lastPage}
        </span>
        <button
          type="button"
          className={button('secondary', 'sm')}
          disabled={page >= lastPage}
          onClick={() => onChange(page + 1)}
        >
          Next
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
