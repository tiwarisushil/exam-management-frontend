import { useMemo, useState } from 'react';

/**
 * Sorts rows by an accessor. Empty values (null, undefined, NaN) always go last,
 * whichever direction is chosen. Ties keep their original order.
 */
export function sortRows(rows, accessor, direction = 'asc') {
  if (!accessor) return rows;
  const sign = direction === 'desc' ? -1 : 1;
  const empty = (value) => value == null || (typeof value === 'number' && Number.isNaN(value));
  return rows
    .map((row, index) => ({ row, index, value: accessor(row) }))
    .sort((a, b) => {
      if (empty(a.value) || empty(b.value)) {
        if (empty(a.value) && empty(b.value)) return a.index - b.index;
        return empty(a.value) ? 1 : -1;
      }
      const order =
        typeof a.value === 'string' || typeof b.value === 'string'
          ? String(a.value).localeCompare(String(b.value), undefined, { sensitivity: 'base' })
          : a.value - b.value;
      return order * sign || a.index - b.index;
    })
    .map(({ row }) => row);
}

/**
 * Column sorting state for a table.
 * columns: { key: (row) => comparable value }
 * initial: { key, direction } or null to keep the server order until a header is clicked.
 */
export function useSort(rows, columns, initial = null) {
  const [sort, setSort] = useState(() => defaultSort(initial));
  const sorted = useMemo(
    () => (sort ? sortRows(rows ?? [], columns[sort.key], sort.direction) : (rows ?? [])),
    // Columns are declared inline by callers; their accessors only depend on the row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, sort],
  );
  function toggle(key, firstDirection = 'asc') {
    setSort((current) => nextSort(current, key, firstDirection, initial));
  }
  return { rows: sorted, sort, toggle, sortKey: sort ? `${sort.key}:${sort.direction}` : '' };
}

const flip = (direction) => (direction === 'asc' ? 'desc' : 'asc');

function defaultSort(initial) {
  return initial ? { ...initial, isDefault: true } : null;
}

/**
 * Header clicks cycle through three states: the column's first direction
 * (A–Z for text, highest first for numbers), the reverse, then back to the
 * table's default order. If the first direction is already the default,
 * the cycle starts at the reverse so every click changes the table.
 */
export function nextSort(current, key, firstDirection, initial = null) {
  if (current && !current.isDefault && current.key === key) {
    return current.step === 1 && !current.startedReversed
      ? { key, direction: flip(current.direction), step: 2 }
      : defaultSort(initial);
  }
  const matchesDefault = initial?.key === key && initial.direction === firstDirection;
  return {
    key,
    direction: matchesDefault ? flip(firstDirection) : firstDirection,
    step: 1,
    startedReversed: matchesDefault,
  };
}
