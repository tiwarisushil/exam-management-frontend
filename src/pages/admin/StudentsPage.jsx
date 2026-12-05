import { readPageSize } from '../../lib/pagination.js';
import { Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { CreateStudentDialog } from '../../features/admin/CreateStudentDialog.jsx';
import { useClassCatalog, useOrgBatches, useUsers } from '../../features/admin/queries.js';
import { UsersTable } from '../../features/admin/UsersTable.jsx';
import {
  button,
  cardFlush,
  cn,
  filterBar,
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
    <div className={pageLayout}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Students</h1>
          <p className={pageSubtitle}>
            Accounts and batches used for exam assignment. Students take exams in a separate app.
          </p>
        </div>
        <button type="button" className={button('primary')} onClick={() => update({ create: 1 })}>
          <Plus size={18} aria-hidden="true" />
          Add student
        </button>
      </header>

      <section
        className={cn(
          filterBar,
          'grid-cols-[minmax(220px,2fr)_repeat(4,minmax(0,1fr))] max-lg:grid-cols-2 max-sm:grid-cols-1',
        )}
        aria-label="Filter students"
      >
        <label className={cn(searchInput, 'max-sm:col-span-full')}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <span className="sr-only">Search students</span>
          <input
            type="search"
            className={searchField}
            placeholder="Search name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          className={select}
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
          className={select}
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
          className={select}
          value={status}
          onChange={(event) => update({ status: event.target.value })}
          aria-label="Status"
        >
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
        <select
          className={select}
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
      </section>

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
    </div>
  );
}
