import { CalendarDays, ChevronDown, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { DATE_OPTIONS } from '../lib/date-range.js';
import { button, cn, fieldError, filterBar, input, select } from '../lib/ui.js';

const dateLabel = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatBoundary(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(+date) ? value : dateLabel.format(date);
}

export function DateRangeFilter({
  applied,
  onChange,
  options = DATE_OPTIONS.created,
  label = 'List filters',
  className,
  heading,
  actions,
  children,
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const panelId = useId();
  const active = Boolean(applied.dateFrom || applied.dateTo);
  const fieldLabel = options.find(([value]) => value === applied.dateField)?.[1] ?? options[0][1];
  const from = formatBoundary(applied.dateFrom);
  const to = formatBoundary(applied.dateTo);
  const summary =
    from && to ? (from === to ? from : `${from} – ${to}`) : from ? `From ${from}` : `Through ${to}`;

  function apply(range) {
    onChange(range);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <section className={cn(filterBar, 'min-w-0', className)} aria-label={label}>
      <div className={cn('flex min-w-0 flex-wrap gap-2', heading ? 'items-center' : 'items-start')}>
        {heading}
        {children && (
          <div className="grid min-w-0 flex-1 basis-full grid-cols-2 gap-2 [&>*:first-child]:col-span-full sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] sm:[&>*:first-child]:col-span-1 lg:basis-0">
            {children}
          </div>
        )}
        <div className={cn('flex flex-wrap items-center justify-end gap-2', heading && 'ml-auto')}>
          <button
            ref={triggerRef}
            type="button"
            className={cn(
              button('secondary'),
              'h-10 gap-2',
              (open || active) && 'border-primary-soft-border! bg-primary-soft! text-primary-ink',
            )}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((value) => !value)}
          >
            <CalendarDays size={16} aria-hidden="true" />
            Dates
            <ChevronDown size={14} className={cn(open && 'rotate-180')} aria-hidden="true" />
          </button>
          {actions}
        </div>
      </div>

      {active && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Applied date filter">
          <span className="inline-flex min-w-0 items-center gap-1 border border-primary-soft-border bg-primary-soft pl-2 text-xs text-primary-ink">
            <span className="min-w-0 wrap-anywhere">
              <strong className="font-semibold">{fieldLabel}</strong> · {summary}
            </span>
            <button
              type="button"
              className="grid size-7 shrink-0 place-items-center hover:bg-surface"
              aria-label="Clear date filter"
              onClick={() => apply({ dateField: '', dateFrom: '', dateTo: '' })}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </span>
        </div>
      )}
      <div id={panelId} hidden={!open}>
        {open && (
          <DateRangeForm
            key={JSON.stringify(applied)}
            applied={applied}
            onChange={apply}
            options={options}
          />
        )}
      </div>
    </section>
  );
}

function DateRangeForm({ applied, onChange, options }) {
  const [field, setField] = useState(
    options.some(([value]) => value === applied.dateField) ? applied.dateField : options[0][0],
  );
  const [from, setFrom] = useState(applied.dateFrom ?? '');
  const [to, setTo] = useState(applied.dateTo ?? '');
  const active = Boolean(applied.dateFrom || applied.dateTo);
  const invalid = Boolean(from && to && to < from);

  function clear() {
    setFrom('');
    setTo('');
    setField(options[0][0]);
    if (active || applied.dateField) onChange({ dateField: '', dateFrom: '', dateTo: '' });
  }

  return (
    <form
      aria-label="Filter by date"
      className="grid min-w-0 gap-2 border-t border-border bg-surface-muted p-2.5 min-[380px]:grid-cols-2 xl:grid-cols-[minmax(10rem,1fr)_minmax(9rem,1fr)_minmax(9rem,1fr)_auto] xl:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid && (from || to)) onChange({ dateField: field, dateFrom: from, dateTo: to });
      }}
    >
      <label className="col-span-full grid min-w-0 gap-1 text-xs font-medium text-text-muted xl:col-span-1">
        Date field
        {options.length > 1 ? (
          <select
            aria-label="Date field"
            className={cn(select, 'text-sm text-text')}
            value={field}
            onChange={(event) => setField(event.target.value)}
          >
            {options.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ) : (
          <span className="flex h-10 items-center text-sm font-semibold text-text">
            {options[0][1]}
          </span>
        )}
      </label>
      <label className="grid min-w-0 gap-1 text-xs font-medium text-text-muted">
        From
        <input
          type="date"
          className={cn(input, 'min-w-0 px-2 text-sm text-text')}
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
      </label>
      <label className="grid min-w-0 gap-1 text-xs font-medium text-text-muted">
        To
        <input
          type="date"
          className={cn(input, 'min-w-0 px-2 text-sm text-text')}
          value={to}
          aria-invalid={invalid || undefined}
          onChange={(event) => setTo(event.target.value)}
        />
      </label>
      <div className="col-span-full flex min-w-0 flex-wrap items-center gap-2 xl:col-span-1">
        <button
          className={cn(button('primary'), 'h-10')}
          type="submit"
          disabled={invalid || (!from && !to)}
        >
          Apply dates
        </button>
        {(active || from || to) && (
          <button className={cn(button('secondary'), 'h-10')} type="button" onClick={clear}>
            Clear dates
          </button>
        )}
      </div>
      {invalid && (
        <p className={cn(fieldError, 'col-span-full')} role="alert">
          The end date must be on or after the start date.
        </p>
      )}
      <p className="col-span-full text-xs text-text-muted">Dates use UTC.</p>
    </form>
  );
}
