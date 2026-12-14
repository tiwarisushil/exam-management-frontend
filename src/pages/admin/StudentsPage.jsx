import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { DATE_OPTIONS, readDateRange } from '../../lib/date-range.js';
import { readPageSize } from '../../lib/pagination.js';
import { ChevronDown, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { CreateStudentDialog } from '../../features/admin/CreateStudentDialog.jsx';
import { BulkStudentUploadDialog } from '../../features/admin/BulkStudentUploadDialog.jsx';
import { useClassCatalog, useOrgBatches, useUsers } from '../../features/admin/queries.js';
import { UsersTable } from '../../features/admin/UsersTable.jsx';
import {
  button,
  cardFlush,
  cn,
  muted,
  page as pageLayout,
  pageHead,
  pageSubtitle,
  pageTitle,
  searchField,
  searchIcon,
  searchInput,
  select,
  small,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';

const SORTS = [
  { value: 'fullName', label: 'Name A–Z' },
  { value: '-createdAt', label: 'Newest accounts' },
  { value: '-lastLoginAt', label: 'Recent login' },
  { value: 'batch', label: 'Batch' },
];
const studentFilter = cn(
  select,
  'min-w-0 truncate max-sm:h-11 max-sm:bg-[position:right_6px_center] max-sm:pr-6 max-sm:pl-2',
);

export function StudentsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const batches = useOrgBatches();
  const classes = useClassCatalog({ includeArchived: true });

  const pageSize = readPageSize(params.get('limit'));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const sort = params.get('sort') ?? 'fullName';
  const status = params.get('status') ?? '';
  const batch = params.get('batch') ?? '';
  const unassigned = params.get('unassignedBatch') === 'true';
  const classId = params.get('classId') ?? '';
  const creating = params.get('create') === '1';
  const bulkCreating = params.get('bulk') === '1';
  const [addMenu, setAddMenu] = useState(false);

  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebouncedValue(search.trim(), 300);

  function update(changes) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value === '' || value === undefined || value === null) next.delete(key);
          else next.set(key, String(value));
        }
        if (!('page' in changes)) next.delete('page');
        return next;
      },
      { replace: true },
    );
  }

  useEffect(() => {
    if (debounced !== (params.get('q') ?? '')) update({ q: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query = useMemo(
    () => ({
      page,
      limit: pageSize,
      ...readDateRange(params),
      role: 'student',
      sort,
      search: params.get('q') || undefined,
      status: status || undefined,
      batch: batch || undefined,
      unassignedBatch: unassigned ? 'true' : undefined,
      classId: classId || undefined,
    }),
    [page, pageSize, sort, status, batch, unassigned, classId, params],
  );

  const list = useUsers(query);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  return (
    <div className={cn(pageLayout, 'min-w-0 max-sm:gap-4')}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Students</h1>
          <p className={pageSubtitle}>
            Accounts and batches used for exam assignment. Students take exams in a separate app.
          </p>
        </div>
        <div className="relative max-sm:w-full">
          <button
            type="button"
            className={cn(button('primary'), 'max-sm:h-11 max-sm:w-full')}
            aria-expanded={addMenu}
            onClick={() => setAddMenu((open) => !open)}
          >
            <Plus size={18} aria-hidden="true" />
            Add student
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {addMenu && (
            <div className="absolute right-0 z-20 mt-1 min-w-48 border border-border bg-surface p-1 shadow-lg max-sm:left-0">
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-surface-muted"
                onClick={() => {
                  setAddMenu(false);
                  update({ create: 1 });
                }}
              >
                Add one student
              </button>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-surface-muted"
                onClick={() => {
                  setAddMenu(false);
                  update({ bulk: 1 });
                }}
              >
                Bulk upload
              </button>
            </div>
          )}
        </div>
      </header>

      <DateRangeFilter
        label="Filter students"
        applied={readDateRange(params)}
        onChange={update}
        options={DATE_OPTIONS.accounts}
      >
        <label className={searchInput}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <span className="sr-only">Search students</span>
          <input
            type="search"
            className={cn(searchField, 'min-w-0 max-sm:h-11')}
            placeholder="Search name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          className={studentFilter}
          value={unassigned ? 'unassigned' : batch ? 'batch:' + batch : ''}
          onChange={(event) => {
            const value = event.target.value;
            update({
              batch: value.startsWith('batch:') ? value.slice(6) : '',
              unassignedBatch: value === 'unassigned' ? 'true' : '',
            });
          }}
          aria-label="Batch"
        >
          <option value="">All batches</option>
          <option value="unassigned">Unassigned</option>
          {(batches.data ?? []).map((entry) => (
            <option key={entry.name} value={'batch:' + entry.name}>
              {entry.name}
            </option>
          ))}
        </select>
        <select
          className={studentFilter}
          value={classId}
          onChange={(event) => update({ classId: event.target.value })}
          aria-label="Class"
        >
          <option value="">All classes</option>
          {(classes.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({item.code})
            </option>
          ))}
        </select>
        <select
          className={studentFilter}
          value={status}
          onChange={(event) => update({ status: event.target.value })}
          aria-label="Status"
        >
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
        <select
          className={studentFilter}
          value={sort}
          onChange={(event) => update({ sort: event.target.value })}
          aria-label="Sort"
        >
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </DateRangeFilter>

      <div className="flex min-h-5 items-center gap-3">
        <p className={cn(muted, small)}>
          {meta ? `${meta.total} student${meta.total === 1 ? '' : 's'}` : 'Loading…'}
        </p>
        {list.isFetching && <Spinner size={14} />}
      </div>

      <ErrorNotice error={list.error} title="Couldn't load students" onRetry={list.refetch} />

      {list.data && (
        <section className={cardFlush}>
          <UsersTable
            rows={rows}
            detailBase="/admin/students"
            showBatch
            mobileCards
            emptyLabel="No students match. Add one to start assigning exams."
          />
        </section>
      )}

      <Pagination
        page={page}
        totalPages={meta?.totalPages}
        pageSize={pageSize}
        onPageSizeChange={(limit) => update({ limit })}
        onChange={(next) => update({ page: next })}
      />

      <CreateStudentDialog
        open={creating}
        onClose={() => update({ create: '' })}
        onCreated={(student) => navigate(`/admin/students/${student.id}`)}
      />
      <BulkStudentUploadDialog
        open={bulkCreating}
        onClose={() => update({ bulk: '' })}
      />
    </div>
  );
}
