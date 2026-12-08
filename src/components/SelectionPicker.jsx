import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { button, cn, dialogLarge, dialogTitle, input } from '../lib/ui.js';

export function SelectionTrigger({ label, selected, disabled, loading, emptyText, onClick }) {
  const summary = selected
    .slice(0, 3)
    .map((item) => item.label)
    .join(' · ');
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <button
        type="button"
        className="flex min-h-10 w-full items-center justify-between gap-2 rounded-md border border-border-strong bg-surface px-3 py-2 text-left text-sm font-semibold hover:border-primary disabled:cursor-not-allowed disabled:opacity-60"
        disabled={disabled || loading}
        onClick={onClick}
      >
        <span className="min-w-0 wrap-anywhere">
          {loading ? 'Loading…' : selected.length ? `Choose ${label}` : `Select ${label}`}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {selected.length > 0 && (
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs whitespace-nowrap text-primary-ink">
              {selected.length} selected
            </span>
          )}
          <ChevronDown size={15} aria-hidden="true" className="text-text-muted" />
        </span>
      </button>
      {selected.length > 0 ? (
        <p
          className="truncate text-xs text-text-muted"
          title={selected.map((item) => item.label).join(', ')}
        >
          {summary}
          {selected.length > 3 ? ` · +${selected.length - 3} more` : ''}
        </p>
      ) : (
        emptyText && <p className="text-xs text-text-muted">{emptyText}</p>
      )}
    </div>
  );
}

export function SelectionDialog({
  title,
  description,
  options,
  selectedIds,
  search,
  onSearchChange,
  onToggle,
  onClose,
}) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const element = ref.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);
  const filtered = options.filter((option) =>
    `${option.label} ${option.title ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const selected = new Set(selectedIds);

  return (
    <dialog
      ref={ref}
      className={dialogLarge}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-labelledby={titleId}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className={dialogTitle}>
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-text-muted">{description}</p>}
          </div>
          <button
            type="button"
            className="rounded-md p-2 text-text-muted hover:bg-surface-muted"
            onClick={onClose}
            aria-label="Close selection"
          >
            <X size={18} />
          </button>
        </div>
        <label className="relative block">
          <Search
            size={16}
            className="pointer-events-none absolute top-3 left-3 text-text-subtle"
            aria-hidden="true"
          />
          <input
            className={cn(input, 'pl-9')}
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault();
            }}
            placeholder="Search options"
            aria-label={`Search ${title.toLowerCase()}`}
          />
        </label>
        <p className="text-xs text-text-muted">{selectedIds.length} selected</p>
        <ul
          className="grid max-h-[min(52vh,460px)] grid-cols-1 gap-1 overflow-y-auto min-[400px]:grid-cols-2 sm:grid-cols-5"
          aria-label={title}
        >
          {filtered.map((option) => (
            <li key={option.value}>
              <label className="flex h-full cursor-pointer items-start gap-2 rounded-md px-2 py-2.5 hover:bg-surface-muted has-[:checked]:bg-primary-soft has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                  checked={selected.has(option.value)}
                  disabled={option.disabled}
                  onChange={() => onToggle(option.value)}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium wrap-anywhere">{option.label}</span>
                  {option.title && (
                    <span className="block text-xs text-text-muted wrap-anywhere">
                      {option.title}
                    </span>
                  )}
                </span>
              </label>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="col-span-full px-3 py-8 text-center text-sm text-text-muted">
              No matching options.
            </li>
          )}
        </ul>
        <div className="flex justify-end">
          <button type="button" className={button('primary')} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function SelectionPicker({ label, options, value, onChange, disabled, emptyText, loading }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selected = options
    .filter((option) => value.includes(option.value))
    .map((option) => ({ id: option.value, label: option.label }));

  return (
    <>
      <SelectionTrigger
        label={label.toLowerCase()}
        selected={selected}
        disabled={disabled || options.length === 0}
        loading={loading}
        emptyText={options.length === 0 ? emptyText : undefined}
        onClick={() => {
          setSearch('');
          setOpen(true);
        }}
      />
      {open && (
        <SelectionDialog
          title={'Choose ' + label.toLowerCase()}
          options={options}
          selectedIds={value}
          search={search}
          onSearchChange={setSearch}
          onToggle={(id) =>
            onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
          }
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
