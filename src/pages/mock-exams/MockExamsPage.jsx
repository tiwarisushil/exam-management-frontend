import { examBoards } from '../../features/exams/exam-form.js';
import { usePaperPdfActions } from '../../features/exams/usePaperPdfActions.jsx';
import { readPageSize } from '../../lib/pagination.js';
import { GraduationCap, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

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
import { formatDuration } from '../../lib/format.js';
import {
  button,
  card,
  cardFlush,
  cn,
  codeChip,
  filterBar,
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

export function MockExamsPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const paperPdf = usePaperPdfActions('mock-exams');
  const canViewPaper = can(PERMISSIONS.MOCK_EXAM_MANAGE);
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
  const filtered = Boolean(status || subjectId || classId || boardId || params.get('q'));

  return (
    <div className={pageLayout}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Mock exams</h1>
          <p className={pageSubtitle}>
            {can(PERMISSIONS.MOCK_EXAM_PUBLISH)
              ? 'Create practice papers from the question bank and publish them for learners.'
              : 'Create draft practice papers using questions from your assigned subjects.'}
          </p>
        </div>
        {can(PERMISSIONS.MOCK_EXAM_MANAGE) && (
          <Link to="/mock-exams/new" className={button('primary')}>
            <Plus size={18} aria-hidden="true" />
            Create mock exam
          </Link>
        )}
      </header>

      <Tabs
        tabs={STATUS_TABS}
        value={status}
        onChange={(value) => update({ status: value })}
        label="Mock exam status"
      />

      <section
        className={cn(
          filterBar,
          'grid-cols-[minmax(220px,2fr)_repeat(2,minmax(0,1fr))] max-sm:grid-cols-1',
        )}
        aria-label="Filter mock exams"
      >
        <label className={cn(searchInput, 'max-[1100px]:col-span-full')}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <span className="sr-only">Search mock exams</span>
          <input
            className={searchField}
            type="search"
            placeholder="Search mock exam title"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          className={select}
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
          className={select}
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
          className={select}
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
      </section>

      <div className="flex min-h-5 items-center gap-3">
        <p className={cn(muted, small)}>
          {meta ? `${meta.total} mock exam${meta.total === 1 ? '' : 's'}` : 'Loading…'}
        </p>
        {mockExams.isFetching && <Spinner size={14} />}
      </div>

      <ErrorNotice
        error={mockExams.error}
        title="Couldn't load mock exams"
        onRetry={mockExams.refetch}
      />

      {mockExams.data && rows.length === 0 && (
        <div className={card}>
          <EmptyState
            icon={GraduationCap}
            title={filtered ? 'No mock exams match' : 'No mock exams yet'}
            description={
              filtered
                ? 'Try another status or search.'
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
        <section className={cardFlush}>
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  <th scope="col" className="w-[30%]">
                    Mock exam
                  </th>
                  <th scope="col">Duration</th>
                  <th scope="col" className={num}>
                    Questions
                  </th>
                  <th scope="col" className={num}>
                    Marks
                  </th>
                  <th scope="col">Status</th>
                  {canViewPaper && <th scope="col">Paper PDF</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((mockExam) => (
                  <tr
                    key={mockExam.id}
                    className={rowLink}
                    tabIndex={0}
                    onClick={() => navigate(`/mock-exams/${mockExam.id}`)}
                    onKeyDown={(event) => {
                      if (event.target === event.currentTarget && event.key === 'Enter') {
                        navigate(`/mock-exams/${mockExam.id}`);
                      }
                    }}
                  >
                    <td className="max-w-0">
                      <span className={personText}>
                        <span className={personName}>{mockExam.title}</span>
                        <span
                          className="block truncate [&>span]:mr-1"
                          title={[...mockExam.subjectIds, ...(mockExam.classIds ?? [])]
                            .map((tag) => tag.code)
                            .join(', ')}
                        >
                          {mockExam.subjectIds.map((subject) => (
                            <span key={subject.id} className={cn(codeChip, tone.blue)}>
                              {subject.code}
                            </span>
                          ))}
                          {examBoards(mockExam).map((board) => (
                            <span key={board.id} className="text-xs text-text-muted">
                              {board.name}
                            </span>
                          ))}
                          {(mockExam.classIds ?? []).map((item) => (
                            <span key={item.id} className={cn(codeChip, tone.violet)}>
                              {item.code}
                            </span>
                          ))}
                        </span>
                      </span>
                    </td>
                    <td className={small}>{formatDuration(mockExam.durationMinutes)}</td>
                    <td className={num}>{mockExam.questionCount}</td>
                    <td className={num}>{mockExam.totalMarks}</td>
                    <td>
                      <StatusBadge status={mockExam.status} />
                      {mockExam.listedOnLanding && (
                        <span className={cn(muted, small, 'block')}>On landing</span>
                      )}
                    </td>
                    {canViewPaper && <td>{paperPdf.buttons(mockExam)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Pagination
        page={page}
        totalPages={meta?.totalPages}
        pageSize={pageSize}
        onPageSizeChange={(limit) => update({ limit })}
        onChange={(next) => update({ page: next })}
      />
      {paperPdf.dialog}
    </div>
  );
}
