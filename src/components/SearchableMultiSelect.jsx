import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { cn, emptyInline, input, muted, small } from '../lib/ui.js';

/**
 * Multi-select for long lists: selected values as removable chips, plus a
 * search field that opens a filtered dropdown. Pass `onSearchChange` to drive
 * server-side search; otherwise options are filtered locally by label.
 */
export function SearchableMultiSelect({
  options,
  value,
  onChange,
  disabled = false,
  label,
  placeholder = 'Search…',
  emptyText = 'Nothing to choose from',
  noMatchesText = 'No matches',
  loading = false,
  search: controlledSearch,
  onSearchChange,
}) {
  const listId = useId();
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [internalSearch, setInternalSearch] = useState('');
  const search = controlledSearch ?? internalSearch;
  const selected = useMemo(() => new Set(value), [value]);

  const byValue = useMemo(() => {
    const map = new Map();
    for (const option of options) map.set(option.value, option);
    return map;
  }, [options]);

  const selectedOptions = value
    .map((id) => byValue.get(id) ?? { value: id, label: id })
    .filter(Boolean);

  const filtered = useMemo(() => {
    const available = options.filter((option) => !selected.has(option.value));
    if (onSearchChange) return available;
    const needle = search.trim().toLowerCase();
    if (!needle) return available;
    return available.filter((option) => option.label.toLowerCase().includes(needle));
  }, [options, selected, search, onSearchChange]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'mousedown' && rootRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  function setSearch(next) {
    if (onSearchChange) onSearchChange(next);
    else setInternalSearch(next);
  }

  function add(optionValue) {
    if (selected.has(optionValue) || disabled) return;
    onChange([...value, optionValue]);
    setSearch('');
    inputRef.current?.focus();
  }

  function remove(optionValue) {
    if (disabled) return;
    const option = byValue.get(optionValue);
    if (option?.disabled) return;
    onChange(value.filter((id) => id !== optionValue));
  }

  if (!options.length && !value.length && !search && !loading) {
    return <p className={emptyInline}>{emptyText}</p>;
  }

  return (
    <div ref={rootRef} className="flex flex-col gap-2">
      {selectedOptions.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={`${label ?? 'Selected'} selected`}>
          {selectedOptions.map((option) => (
            <li
              key={option.value}
              className={cn(
                'inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-primary bg-primary-soft px-2.5 text-[13px] font-semibold text-primary-ink',
                option.disabled && 'opacity-70',
              )}
            >
              <Check size={14} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{option.label}</span>
              {!disabled && !option.disabled && (
                <button
                  type="button"
                  className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-primary-ink hover:bg-primary/15"
                  onClick={() => remove(option.value)}
                  aria-label={`Remove ${option.label}`}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <div className="relative flex items-center">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 text-text-subtle"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            className={cn(input, 'h-10 pr-9 pl-9')}
            value={search}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={label ? `Search ${label}` : 'Search'}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            role="combobox"
            autoComplete="off"
            onChange={(event) => {
              setSearch(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
          />
          <ChevronDown
            size={16}
            className={cn(
              'pointer-events-none absolute right-3 text-text-subtle transition-transform',
              open && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </div>

        {open && !disabled && (
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            aria-multiselectable="true"
            className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-surface py-1 shadow-lg"
          >
            {loading && (
              <li className={cn(muted, small, 'px-3 py-2')} role="presentation">
                Searching…
              </li>
            )}
            {!loading && filtered.length === 0 && (
              <li className={cn(muted, small, 'px-3 py-2')} role="presentation">
                {search.trim() ? noMatchesText : emptyText}
              </li>
            )}
            {!loading &&
              filtered.map((option) => (
                <li key={option.value} role="option" aria-selected={false}>
                  <button
                    type="button"
                    className="flex w-full items-center px-3 py-2 text-left text-[13.5px] font-medium hover:bg-primary-soft hover:text-primary-ink disabled:opacity-50"
                    disabled={option.disabled}
                    title={option.title}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => add(option.value)}
                  >
                    {option.label}
                  </button>
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}
