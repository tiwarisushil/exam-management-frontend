import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { DATE_OPTIONS, readDateRange } from '../../lib/date-range.js';
import { examBoards } from '../../features/exams/exam-form.js';
import { usePaperPdfActions } from '../../features/exams/usePaperPdfActions.jsx';
import { readPageSize } from '../../lib/pagination.js';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { MobileTableLabel } from '../../features/admin/MobileTableLabel.jsx';
import {
  useBoardCatalog,
  useClassCatalog,
  useSubjectCatalog,
} from '../../features/admin/queries.js';
import { useExams } from '../../features/exams/queries.js';
import { formatDateTime, formatDuration } from '../../lib/format.js';
import {
  button,
  card,
  cardFlush,
  cn,
  codeChip,
  muted,
  num,
  page as pageLayout,
  pageHead,
  pageSubtitle,
  pageTitle,
  personName,
  personText,
  rowLink,
  searchField,
  searchIcon,
  searchInput,
  select,
  small,
  table,
  tone,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];
const examFilter = cn(
  select,
  'min-w-0 truncate max-sm:h-11 max-sm:bg-[position:right_6px_center] max-sm:pr-6 max-sm:pl-2',
);

export function ExamsPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const canViewPaper = can(PERMISSIONS.EXAM_MANAGE);
  const paperPdf = usePaperPdfActions('exams');
  const [params, setParams] = useSearchParams();
  const subjects = useSubjectCatalog();
  const classes = useClassCatalog();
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
      sort: status === 'published' ? 'scheduleStart' : '-updatedAt',
      status: status || undefined,
      subjectId: subjectId || undefined,
      classId: classId || undefined,
      boardId: boardId || undefined,
      search: params.get('q') || undefined,
    }),
    [page, pageSize, status, subjectId, classId, boardId, params],
  );

  const exams = useExams(query);
  const rows = exams.data?.data ?? [];
  const meta = exams.data?.meta;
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
          <h1 className={pageTitle}>Exams</h1>
          <p className={pageSubtitle}>Schedule exams, build their papers and assign students.</p>
        </div>
        {can(PERMISSIONS.EXAM_MANAGE) && (
          <Link to="/exams/new" className={cn(button('primary'), 'max-sm:h-11 max-sm:w-full')}>
            <Plus size={18} aria-hidden="true" />
            Create exam
          </Link>
        )}
      </header>

      <Tabs
        tabs={STATUS_TABS}
        value={status}
        onChange={(value) => update({ status: value })}
        label="Exam status"
        wrapOnMobile
      />

      <DateRangeFilter
        label="Filter exams"
        applied={readDateRange(params)}
        onChange={update}
        options={DATE_OPTIONS.exams}
      >
        <label className={searchInput}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <span className="sr-only">Search exams</span>
          <input
            className={cn(searchField, 'min-w-0 max-sm:h-11')}
            type="search"
            placeholder="Search exam title"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          className={examFilter}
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
          className={examFilter}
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
          className={examFilter}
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
          {meta ? `${meta.total} exam${meta.total === 1 ? '' : 's'}` : 'Loading…'}
        </p>
        {exams.isFetching && <Spinner size={14} />}
      </div>

      <ErrorNotice error={exams.error} title="Couldn't load exams" onRetry={exams.refetch} />

      {exams.data && rows.length === 0 && (
        <div className={card}>
          <EmptyState
            icon={ClipboardList}
            title={filtered ? 'No exams match' : 'No exams yet'}
            description={
              filtered
                ? 'Adjust the filters or try another search.'
                : 'Create an exam, pick its questions, assign students and publish it.'
            }
            action={
              !filtered && (
                <Link to="/exams/new" className={button('primary')}>
                  <Plus size={18} aria-hidden="true" />
                  Create exam
                </Link>
              )
            }
          />
        </div>
      )}

      {rows.length > 0 && (
        <section className={cardFlush}>
          <div className="min-w-0 md:overflow-x-auto">
            <table
              role="table"
              className={cn(
                table,
                'max-md:block max-md:min-w-0! max-md:[&_td]:border-0! max-md:[&_td]:p-0!',
              )}
            >
              <thead role="rowgroup" className="max-md:sr-only">
                <tr role="row">
                  <th scope="col" role="columnheader">
                    Exam
                  </th>
                  <th scope="col" role="columnheader">
                    Window
                  </th>
                  <th scope="col" role="columnheader">
                    Duration
                  </th>
                  <th scope="col" role="columnheader" className={num}>
                    Questions
                  </th>
                  <th scope="col" role="columnheader" className={num}>
                    Marks
                  </th>
                  <th scope="col" role="columnheader">
                    Status
                  </th>
                  {canViewPaper && (
                    <th scope="col" role="columnheader">
                      Paper PDF
                    </th>
                  )}
                </tr>
              </thead>
              <tbody role="rowgroup" className="max-md:block max-md:divide-y max-md:divide-border">
                {rows.map((exam) => (
                  <tr
                    key={exam.id}
                    role="row"
                    className={cn(
                      rowLink,
                      'max-md:grid max-md:grid-cols-3 max-md:gap-3 max-md:p-3',
                    )}
                    tabIndex={0}
                    onClick={() => navigate(`/exams/${exam.id}`)}
                    onKeyDown={(event) => {
                      if (event.target === event.currentTarget && event.key === 'Enter')
                        navigate(`/exams/${exam.id}`);
                    }}
                  >
                    <td role="cell" className="max-md:col-span-3">
                      <span className={personText}>
                        <span
                          className={cn(
                            personName,
                            'max-md:whitespace-normal max-md:wrap-anywhere',
                          )}
                        >
                          {exam.title}
                        </span>
                        <span className="flex flex-wrap gap-1">
                          {exam.subjectIds.map((subject) => (
                            <span
                              key={subject.id}
                              className={cn(codeChip, tone.blue, 'max-w-full wrap-anywhere')}
                            >
                              {subject.code}
                            </span>
                          ))}
                          {examBoards(exam).map((board) => (
                            <span
                              key={board.id}
                              className="max-w-full text-xs wrap-anywhere text-text-muted"
                            >
                              {board.name}
                            </span>
                          ))}
                          {(exam.classIds ?? []).map((item) => (
                            <span
                              key={item.id}
                              className={cn(codeChip, tone.violet, 'max-w-full wrap-anywhere')}
                            >
                              {item.code}
                            </span>
                          ))}
                        </span>
                      </span>
                    </td>
                    <td role="cell" className={cn(small, 'max-md:col-span-3')}>
                      <MobileTableLabel>Window</MobileTableLabel>
                      {formatDateTime(exam.scheduleStart)}
                      <span className={muted}> → {formatDateTime(exam.scheduleEnd)}</span>
                    </td>
                    <td role="cell" className={small}>
                      <MobileTableLabel>Duration</MobileTableLabel>
                      {formatDuration(exam.durationMinutes)}
                    </td>
                    <td role="cell" className={cn(num, 'max-md:text-left')}>
                      <MobileTableLabel>Questions</MobileTableLabel>
                      {exam.questionCount}
                    </td>
                    <td role="cell" className={cn(num, 'max-md:text-left')}>
                      <MobileTableLabel>Marks</MobileTableLabel>
                      {exam.totalMarks}
                    </td>
                    <td role="cell" className="max-md:col-span-3">
                      <MobileTableLabel>Status</MobileTableLabel>
                      <StatusBadge status={exam.status} />
                      {exam.status === 'draft' && exam.assignmentCount === 0 && (
                        <span className={cn(muted, small, 'block')}>No students yet</span>
                      )}
                    </td>
                    {canViewPaper && (
                      <td role="cell" className="max-md:col-span-3">
                        {paperPdf.buttons(exam, { fillOnMobile: true })}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {paperPdf.dialog}
      <Pagination
        page={page}
        totalPages={meta?.totalPages}
        pageSize={pageSize}
        onPageSizeChange={(limit) => update({ limit })}
        onChange={(next) => update({ page: next })}
      />
    </div>
  );
}
