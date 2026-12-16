import { useLocalPagination } from '../../lib/pagination.js';
import { Search } from 'lucide-react';
import { useState } from 'react';

import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import {
  badge,
  badgeMuted,
  button,
  cn,
  linkQuiet,
  muted,
  rowBetween,
  searchField,
  searchIcon,
  searchInput,
  segment,
  segmented,
  select,
  small,
  table,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { useClassCatalog, useUsers } from './queries.js';

const SELECTION_LIMIT = 500;
const OUTSIDE_BATCH = 'outside';
const NO_BATCH = 'unassigned';
const BATCH_OPTION_PREFIX = 'batch:';
const rosterSelect = cn(
  select,
  'min-w-0 truncate max-sm:pr-6 max-sm:pl-2 max-sm:bg-[position:right_6px_center]',
);

export function BatchStudentsDialog({
  batchName,
  allowedClassIds = [],
  customBatches,
  busy,
  error,
  onSave,
  onClose,
}) {
  const [filters, setFilters] = useState({ search: '', batch: '', classId: '', status: '' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [changes, setChanges] = useState(new Map());
  const [showChanges, setShowChanges] = useState(false);
  const search = filters.search.trim();
  const term = useDebouncedValue(search, 250);
  const outsideBatch = filters.batch === OUTSIDE_BATCH;
  const currentBatch = filters.batch.startsWith(BATCH_OPTION_PREFIX)
    ? filters.batch.slice(BATCH_OPTION_PREFIX.length)
    : undefined;
  const students = useUsers(
    {
      role: 'student',
      page,
      limit: pageSize,
      sort: 'fullName email',
      search: term || undefined,
      batch: currentBatch,
      unassignedBatch: filters.batch === NO_BATCH ? 'true' : undefined,
      classId: filters.classId || undefined,
      status: filters.status || undefined,
      excludeBatch: outsideBatch ? batchName : undefined,
    },
    { enabled: !showChanges && search === term },
  );
  const classes = useClassCatalog({ includeArchived: true });
  const batchOptions = customBatches.filter(({ name }) => name !== batchName);

  const loading = search !== term || students.isPending || students.isPlaceholderData;
  const results = loading ? undefined : students.data;
  const pendingPages = useLocalPagination([...changes.values()], showChanges);
  const rows = showChanges ? pendingPages.rows : (results?.data ?? []);
  const toUnassign = [...changes.values()].filter(({ batch }) => batch === batchName);
  const toAssign = [...changes.values()].filter(({ batch }) => batch !== batchName);
  const atLimit = changes.size === SELECTION_LIMIT;
  const currentlyAssigned = (student) => (changes.get(student.id) ?? student).batch === batchName;
  const canAssign = (student) =>
    !allowedClassIds.length || student.classes?.some(({ id }) => allowedClassIds.includes(id));
  const availableMessage = loading
    ? 'Loading students…'
    : students.isError
      ? 'Student list unavailable.'
      : 'No students match these filters.';

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }));
    setPage(1);
  }

  function setPending(studentsToChange, pending) {
    setChanges((current) => {
      const next = new Map(current);
      for (const student of studentsToChange) {
        if (pending) next.set(student.id, student);
        else next.delete(student.id);
      }
      return next.size <= SELECTION_LIMIT ? next : current;
    });
  }

  return (
    <FormDialog
      open
      size="large"
      title={'Assign Students to ' + batchName}
      description="Check students to move them into this batch. Uncheck members to leave them without a batch."
      submitLabel="Save changes"
      submitDisabled={changes.size === 0}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() =>
        onSave({
          studentIds: toAssign.map(({ id }) => id),
          removeStudentIds: toUnassign.map(({ id }) => id),
        })
      }
    >
      {!showChanges && (
        <div
          className="grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr_1fr_1fr]"
          role="group"
          aria-label="Filter students"
        >
          <label className={cn(searchInput, 'col-span-2 md:col-span-1')}>
            <Search size={16} className={searchIcon} aria-hidden="true" />
            <span className="sr-only">Search students</span>
            <input
              type="search"
              className={cn(searchField, 'min-w-0')}
              placeholder="Search name or email"
              maxLength={120}
              value={filters.search}
              disabled={busy}
              onChange={(event) => updateFilter('search', event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault();
              }}
            />
          </label>
          <select
            className={rosterSelect}
            aria-label="Current batch"
            value={filters.batch}
            disabled={busy}
            onChange={(event) => updateFilter('batch', event.target.value)}
          >
            <option value="">All batches</option>
            <option value={NO_BATCH}>Unassigned</option>
            <option value={BATCH_OPTION_PREFIX + batchName}>{batchName} (this batch)</option>
            <option value={OUTSIDE_BATCH}>Outside this batch</option>
            {batchOptions.map(({ name }) => (
              <option key={name} value={BATCH_OPTION_PREFIX + name}>
                {name}
              </option>
            ))}
          </select>
          <select
            className={rosterSelect}
            aria-label="Class"
            value={filters.classId}
            disabled={busy}
            onChange={(event) => updateFilter('classId', event.target.value)}
          >
            <option value="">All classes</option>
            {(classes.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.code})
              </option>
            ))}
          </select>
          <select
            className={rosterSelect}
            aria-label="Account status"
            value={filters.status}
            disabled={busy}
            onChange={(event) => updateFilter('status', event.target.value)}
          >
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
      )}

      <div className={rowBetween}>
        <div
          className={cn(segmented, 'max-sm:flex-wrap')}
          role="group"
          aria-label="Student selection view"
        >
          <button
            type="button"
            className={segment(!showChanges)}
            aria-pressed={!showChanges}
            onClick={() => setShowChanges(false)}
          >
            All students
          </button>
          <button
            type="button"
            className={segment(showChanges)}
            aria-pressed={showChanges}
            onClick={() => setShowChanges(true)}
          >
            Changes ({changes.size})
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!showChanges && (
            <>
              <PageChangeButton
                rows={rows.filter((student) => !currentlyAssigned(student) && canAssign(student))}
                changes={changes}
                busy={busy}
                applyLabel="Select page"
                undoLabel="Deselect page"
                onChange={setPending}
              />
              <PageChangeButton
                rows={rows.filter(currentlyAssigned)}
                changes={changes}
                busy={busy}
                applyLabel="Unassign page"
                undoLabel="Restore page"
                onChange={setPending}
              />
            </>
          )}
          {changes.size > 0 && (
            <button
              type="button"
              className={cn(linkQuiet, small)}
              disabled={busy}
              onClick={() => setChanges(new Map())}
            >
              Clear changes
            </button>
          )}
        </div>
      </div>

      {!showChanges && (
        <>
          <ErrorNotice
            error={students.error}
            title="Could Not Load Students"
            onRetry={students.refetch}
          />
          <ErrorNotice
            error={classes.error}
            title="Could Not Load Classes"
            onRetry={classes.refetch}
          />
        </>
      )}
      {atLimit && (
        <p className={cn(small, muted)}>
          You can change up to {SELECTION_LIMIT} memberships at a time.
        </p>
      )}

      <div
        key={showChanges ? 'changes' : JSON.stringify([page, filters])}
        className="h-[clamp(155px,43dvh,390px)] overflow-auto border border-border"
        aria-busy={!showChanges && loading}
      >
        {rows.length > 0 ? (
          <StudentSelectionTable
            rows={rows}
            batchName={batchName}
            canAssign={canAssign}
            changes={changes}
            busy={busy}
            setPending={setPending}
          />
        ) : (
          <div
            className={cn('flex h-full items-center justify-center gap-2 p-3 text-center', muted)}
          >
            {!showChanges && loading && <Spinner size={16} />}
            {showChanges ? 'No membership changes queued.' : availableMessage}
          </div>
        )}
      </div>

      {showChanges && <Pagination {...pendingPages.controls} />}
      {showChanges && changes.size > 0 && (
        <p className={cn(muted, small)}>
          {toAssign.length} to assign {'\u00b7'} {toUnassign.length} to unassign
        </p>
      )}
      {!showChanges && results && (
        <div className={rowBetween}>
          <p className={cn(muted, small)} aria-live="polite">
            {results.meta.total} {results.meta.total === 1 ? 'student' : 'students'} found
          </p>
          <Pagination
            page={page}
            totalPages={results.meta.totalPages}
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            onChange={setPage}
          />
        </div>
      )}
    </FormDialog>
  );
}

function PageChangeButton({ rows, changes, busy, applyLabel, undoLabel, onChange }) {
  if (rows.length === 0) return null;
  const remaining = rows.filter(({ id }) => !changes.has(id)).length;
  const undo = remaining === 0;
  const overLimit = changes.size + remaining > SELECTION_LIMIT;
  return (
    <button
      type="button"
      className={button('secondary', 'sm')}
      disabled={busy || overLimit}
      title={overLimit ? 'Up to 500 memberships can change at a time' : undefined}
      onClick={() => onChange(rows, !undo)}
    >
      {undo ? undoLabel : applyLabel}
    </button>
  );
}

function StudentSelectionTable({ rows, batchName, canAssign, changes, busy, setPending }) {
  return (
    <table
      className={cn(
        table,
        'max-md:table-fixed max-md:min-w-0! max-md:[&_td]:px-2! max-md:[&_th]:px-2!',
      )}
    >
      <thead className="sticky top-0 z-10">
        <tr>
          <th scope="col" className="w-10">
            <span className="sr-only">Select</span>
          </th>
          <th scope="col">Student</th>
          <th scope="col" className="max-md:hidden">
            Current batch
          </th>
          <th scope="col" className="max-md:hidden">
            Class
          </th>
          <th scope="col" className="max-md:hidden">
            Status
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((student) => {
          const alreadyAssigned = (changes.get(student.id) ?? student).batch === batchName;
          const pending = changes.has(student.id);
          const checkboxId = 'assign-student-' + student.id;
          const ineligible = !alreadyAssigned && !canAssign(student);
          const disabled = busy || (!pending && (ineligible || changes.size >= SELECTION_LIMIT));
          const classNames = (student.classes ?? []).map(({ name }) => name).join(', ');
          let membershipLabel;
          if (pending) membershipLabel = alreadyAssigned ? 'Will unassign' : 'Will assign';
          else if (alreadyAssigned) membershipLabel = 'In this batch';
          else if (ineligible) membershipLabel = 'Class/Course outside this batch';
          return (
            <tr key={student.id} className={pending ? 'bg-primary-soft' : 'hover:bg-surface-muted'}>
              <td>
                <input
                  id={checkboxId}
                  type="checkbox"
                  className="block size-4 appearance-auto accent-primary before:hidden"
                  aria-label={student.fullName + ' batch membership'}
                  checked={alreadyAssigned !== pending}
                  disabled={disabled}
                  onChange={() => setPending([student], !pending)}
                />
              </td>
              <td className="w-1/2 max-md:w-auto">
                <label htmlFor={checkboxId} className={cn('block', !disabled && 'cursor-pointer')}>
                  <span className="block font-semibold wrap-anywhere">{student.fullName}</span>
                  <span className={cn('block wrap-anywhere', muted, small)}>{student.email}</span>
                  {membershipLabel && (
                    <span
                      className={cn(
                        badge,
                        badgeMuted,
                        'mt-1 max-md:h-auto max-md:whitespace-normal',
                      )}
                    >
                      {membershipLabel}
                    </span>
                  )}
                </label>
                <div
                  className={cn(
                    'mt-1 flex flex-wrap items-center gap-2 wrap-anywhere md:hidden',
                    small,
                  )}
                >
                  <span className="min-w-0">{student.batch || 'Unassigned'}</span>
                  {classNames && <span className="min-w-0">{classNames}</span>}
                  <StatusBadge status={student.status} />
                </div>
              </td>
              <td className="max-md:hidden">{student.batch || 'Unassigned'}</td>
              <td className="max-md:hidden">{classNames || '—'}</td>
              <td className="max-md:hidden">
                <StatusBadge status={student.status} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
