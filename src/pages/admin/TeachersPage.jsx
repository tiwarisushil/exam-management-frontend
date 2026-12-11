import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { DATE_OPTIONS, readDateRange } from '../../lib/date-range.js';
import { readPageSize } from '../../lib/pagination.js';
import { Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { CreateTeacherDialog } from '../../features/admin/CreateTeacherDialog.jsx';
import {
  useClassCatalog,
  useSubjectCatalog,
  useTeacherMetrics,
} from '../../features/admin/queries.js';
import { TeacherMetricsTable } from '../../features/admin/TeacherMetricsTable.jsx';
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
  { value: 'name', label: 'Name A–Z' },
  { value: 'questions', label: 'Most questions' },
  { value: 'recent', label: 'Recently authored' },
  { value: 'lastLogin', label: 'Recent login' },
  { value: 'newest', label: 'Newest accounts' },
];
const teacherFilter = cn(
  select,
  'min-w-0 truncate max-sm:h-11 max-sm:bg-[position:right_6px_center] max-sm:pr-6 max-sm:pl-2',
);

export function TeachersPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const subjects = useSubjectCatalog();
  const classes = useClassCatalog();

  const pageSize = readPageSize(params.get('limit'));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const sort = params.get('sort') ?? 'name';
  const status = params.get('status') ?? '';
  const subjectId = params.get('subjectId') ?? '';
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
      ...readDateRange(params),
      sort,
      search: params.get('q') || undefined,
      status: status || undefined,
      subjectId: subjectId || undefined,
      classId: classId || undefined,
    }),
    [page, pageSize, sort, status, subjectId, classId, params],
  );

  const metrics = useTeacherMetrics(query);
  const rows = metrics.data?.data ?? [];
  const meta = metrics.data?.meta;

  return (
    <div className={cn(pageLayout, 'min-w-0 max-sm:gap-4')}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Teachers</h1>
          <p className={pageSubtitle}>Accounts, subject assignments and authoring activity.</p>
        </div>
        <button
          type="button"
          className={cn(button('primary'), 'max-sm:h-11 max-sm:w-full')}
          onClick={() => update({ create: 1 })}
        >
          <Plus size={18} aria-hidden="true" />
          Add teacher
        </button>
      </header>

      <DateRangeFilter
        label="Filter teachers"
        applied={readDateRange(params)}
        onChange={update}
        options={DATE_OPTIONS.accounts}
      >
        <label className={searchInput}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <span className="sr-only">Search teachers</span>
          <input
            type="search"
            className={cn(searchField, 'min-w-0 max-sm:h-11')}
            placeholder="Search name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          className={teacherFilter}
          value={subjectId}
          onChange={(event) => update({ subjectId: event.target.value })}
          aria-label="Subject"
        >
          <option value="">All subjects</option>
          {subjects.data?.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.code} · {subject.name}
            </option>
          ))}
        </select>
        <select
          className={teacherFilter}
          value={classId}
          onChange={(event) => update({ classId: event.target.value })}
          aria-label="Class"
        >
          <option value="">All classes</option>
          {classes.data?.map((item) => (
            <option key={item.id} value={item.id}>
              {item.code} · {item.name}
            </option>
          ))}
        </select>
        <select
          className={teacherFilter}
          value={status}
          onChange={(event) => update({ status: event.target.value })}
          aria-label="Status"
        >
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
        <select
          className={teacherFilter}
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
          {meta ? `${meta.total} teacher${meta.total === 1 ? '' : 's'}` : 'Loading…'}
        </p>
        {metrics.isFetching && <Spinner size={14} />}
      </div>

      <ErrorNotice error={metrics.error} title="Couldn't load teachers" onRetry={metrics.refetch} />

      {metrics.data && (
        <section className={cardFlush}>
          <TeacherMetricsTable rows={rows} />
        </section>
      )}

      <Pagination
        page={page}
        totalPages={meta?.totalPages}
        pageSize={pageSize}
        onPageSizeChange={(limit) => update({ limit })}
        onChange={(next) => update({ page: next })}
      />

      <CreateTeacherDialog
        open={creating}
        onClose={() => update({ create: '' })}
        onCreated={(teacher) => navigate(`/admin/teachers/${teacher.id}`)}
      />
    </div>
  );
}
