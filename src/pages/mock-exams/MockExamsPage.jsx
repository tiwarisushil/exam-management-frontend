import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { DATE_OPTIONS, readDateRange } from '../../lib/date-range.js';
import { examBoards } from '../../features/exams/exam-form.js';
import { PaperCard } from '../../features/exams/PaperCard.jsx';
import { usePaperPdfActions } from '../../features/exams/usePaperPdfActions.jsx';
import { readPageSize } from '../../lib/pagination.js';
import { ChartColumn, GraduationCap, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import {
  useBoardCatalog,
  useClassCatalog,
  useSubjectCatalog,
} from '../../features/admin/queries.js';
import { useMockExams } from '../../features/mock-exams/queries.js';
import { formatDuration, pluralize } from '../../lib/format.js';
import {
  badge,
  badgeMuted,
  button,
  card,
  cn,
  codeChip,
  muted,
  page as pageLayout,
  pageHead,
  pageSubtitle,
  pageTitle,
  paperGrid,
  searchField,
  searchIcon,
  searchInput,
  select,
  small,
  tone,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];
const mockFilter = cn(
  select,
  'min-w-0 truncate max-sm:h-11 max-sm:bg-[position:right_6px_center] max-sm:pr-6 max-sm:pl-2',
);

export function MockExamsPage() {
  const { can, user } = useAuth();
  const teacher = user.role === 'teacher';
  const paperPdf = usePaperPdfActions('mock-exams');
  const canViewPaper = can(PERMISSIONS.MOCK_EXAM_MANAGE);
  const [params, setParams] = useSearchParams();
  const subjects = useSubjectCatalog({ assignedOnly: teacher });
  const classes = useClassCatalog({ assignedOnly: teacher });
  const boards = useBoardCatalog({ includeArchived: true });

  const pageSize = readPageSize(params.get('limit'));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const status = params.get('status') ?? '';
  const subjectId = params.get('subjectId') ?? '';
  const classId = params.get('classId') ?? '';
  const boardId = params.get('boardId') ?? '';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebouncedValue(search.trim(), 300);

  function update(changes) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value === '' || value === undefined) next.delete(key);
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
      sort: status === 'published' ? '-publishedAt' : '-updatedAt',
      status: status || undefined,
      subjectId: subjectId || undefined,
      classId: classId || undefined,
      boardId: boardId || undefined,
      search: params.get('q') || undefined,
    }),
    [page, pageSize, status, subjectId, classId, boardId, params],
  );

  const mockExams = useMockExams(query);
  const rows = mockExams.data?.data ?? [];
  const meta = mockExams.data?.meta;
  const filtered = Boolean(
    status ||
    subjectId ||
    classId ||
    boardId ||
    params.get('q') ||
    params.get('dateFrom') ||
    params.get('dateTo'),
  );

  return (
    <div className={cn(pageLayout, 'min-w-0 max-sm:gap-4')}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Mock Exams</h1>
          <p className={pageSubtitle}>
            {can(PERMISSIONS.MOCK_EXAM_PUBLISH)
              ? 'Create practice papers from the question bank and publish them for learners.'
              : 'Create practice papers for your subjects and publish them to your assigned batches.'}
          </p>
        </div>
        {can(PERMISSIONS.MOCK_EXAM_MANAGE) && (
          <Link to="/mock-exams/new" className={cn(button('primary'), 'max-sm:h-11 max-sm:w-full')}>
            <Plus size={18} aria-hidden="true" />
            Create mock exam
          </Link>
        )}
      </header>

      <Tabs
        tabs={STATUS_TABS}
        value={status}
        onChange={(value) => update({ status: value })}
        label="Mock Exam Status"
        wrapOnMobile
      />

      <DateRangeFilter
        label="Filter mock exams"
        applied={readDateRange(params)}
        onChange={update}
        options={DATE_OPTIONS.mocks}
      >
        <label className={searchInput}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <span className="sr-only">Search mock exams</span>
          <input
            className={cn(searchField, 'min-w-0 max-sm:h-11')}
            type="search"
            placeholder="Search mock exam title"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          className={mockFilter}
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
          className={mockFilter}
          value={boardId}
          onChange={(event) => update({ boardId: event.target.value })}
          aria-label="Filter by board"
        >
          <option value="">All boards</option>
          {(boards.data ?? []).map((board) => (
            <option key={board.id} value={board.id}>
              {board.name}
            </option>
          ))}
        </select>
        <select
          className={mockFilter}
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
      </DateRangeFilter>

      <div className="flex min-h-5 items-center gap-3">
        <p className={cn(muted, small)}>
          {meta ? `${meta.total} mock exam${meta.total === 1 ? '' : 's'}` : 'Loading…'}
        </p>
        {mockExams.isFetching && <Spinner size={14} />}
      </div>

      <ErrorNotice
        error={mockExams.error}
        title="Couldn't Load Mock Exams"
        onRetry={mockExams.refetch}
      />

      {mockExams.data && rows.length === 0 && (
        <div className={card}>
          <EmptyState
            icon={GraduationCap}
            title={filtered ? 'No Mock Exams Match' : 'No Mock Exams Yet'}
            description={
              filtered
                ? 'Adjust the filters or try another search.'
                : 'Create a mock exam, build its paper from the question bank, then publish it.'
            }
            action={
              !filtered && (
                <Link to="/mock-exams/new" className={button('primary')}>
                  <Plus size={18} aria-hidden="true" />
                  Create mock exam
                </Link>
              )
            }
          />
        </div>
      )}

      {rows.length > 0 && (
        <ul className={paperGrid} aria-label="Mock exams">
          {rows.map((mockExam) => (
            <li key={mockExam.id} className="min-w-0">
              <PaperCard
                title={mockExam.title}
                thumbnailUrl={mockExam.thumbnailUrl}
                to={`/mock-exams/${mockExam.id}`}
                heading="h2"
                actions={
                  <>
                    {teacher &&
                      can(PERMISSIONS.MOCK_EXAM_RESULTS_OWN) &&
                      mockExam.status !== 'draft' && (
                        <Link
                          to={`/mock-exams/${mockExam.id}?tab=results`}
                          className={cn(button('secondary', 'sm'), 'mb-2 w-full max-sm:h-11')}
                        >
                          <ChartColumn size={16} aria-hidden="true" />
                          View results
                        </Link>
                      )}
                    {canViewPaper && paperPdf.buttons(mockExam, { fillOnMobile: true })}
                  </>
                }
                compactOnMobile
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={mockExam.status} />
                  {mockExam.listedOnLanding && (
                    <span className={cn(badge, badgeMuted)}>On landing</span>
                  )}
                </div>
                <p className={cn(muted, small)}>
                  {formatDuration(mockExam.durationMinutes)} ·{' '}
                  {pluralize(mockExam.questionCount, 'question')} ·{' '}
                  {pluralize(mockExam.totalMarks, 'mark')}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {mockExam.subjectIds.map((subject) => (
                    <span
                      key={subject.id}
                      className={cn(codeChip, tone.blue, 'max-w-full wrap-anywhere')}
                    >
                      {subject.code}
                    </span>
                  ))}
                  {teacher &&
                    mockExam.organisationAudience?.batches?.map((name) => (
                      <span
                        key={name}
                        className={cn(codeChip, tone.green, 'max-w-full wrap-anywhere')}
                      >
                        {name}
                      </span>
                    ))}
                  {examBoards(mockExam).map((board) => (
                    <span
                      key={board.id}
                      className="max-w-full text-xs wrap-anywhere text-text-muted"
                    >
                      {board.name}
                    </span>
                  ))}
                  {(mockExam.classIds ?? []).map((item) => (
                    <span
                      key={item.id}
                      className={cn(codeChip, tone.violet, 'max-w-full wrap-anywhere')}
                    >
                      {item.code}
                    </span>
                  ))}
                </div>
              </PaperCard>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        totalPages={meta?.totalPages}
        pageSize={pageSize}
        pageSizeLabel="Papers per page"
        onPageSizeChange={(limit) => update({ limit })}
        onChange={(next) => update({ page: next })}
      />
      {paperPdf.dialog}
    </div>
  );
}
