import { useLocalPagination } from '../../lib/pagination.js';
import { useSort } from '../../lib/sort.js';
import { SortHeader } from '../../components/SortHeader.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { ClipboardList } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import { EmptyState } from '../../components/EmptyState.jsx';
import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateTime } from '../../lib/format.js';
import { applyDateRange, DATE_OPTIONS, readDateRange } from '../../lib/date-range.js';
import { badge, card, cn, muted, num, sectionTitle, small, table, tone } from '../../lib/ui.js';
import { useStudentAttemptHistory } from './queries.js';
import {
  SubjectPerformanceDetails,
  SubjectPerformancePanel,
  TopicPerformanceDetails,
  TopicPerformancePanel,
} from '../attempts/SubjectPerformance.jsx';

export function StudentAttemptHistory({ studentId }) {
  const [params, setParams] = useSearchParams();
  const dates = readDateRange(params);
  const filtered = Boolean(dates.dateFrom || dates.dateTo);
  const history = useStudentAttemptHistory(studentId, { dateRange: dates });
  const items = history.data?.items ?? [];
  const summary = history.data?.summary;

  const sorting = useSort(items, HISTORY_COLUMNS);
  // Sorting covers every attempt, then the current page is cut from the sorted list.
  const pagination = useLocalPagination(
    sorting.rows,
    `${studentId}:${dates.dateFrom ?? ''}:${dates.dateTo ?? ''}:${sorting.sortKey}`,
  );
  const header = (label, column, first, className) => (
    <SortHeader
      label={label}
      column={column}
      first={first}
      sort={sorting.sort}
      onSort={sorting.toggle}
      className={className}
    />
  );

  return (
    <section className="flex flex-col gap-3" aria-labelledby="attempt-history-heading">
      <div className={card}>
        <DateRangeFilter
          label="Filter attempt history"
          className="border-0! p-0!"
          options={DATE_OPTIONS.attempts}
          applied={dates}
          onChange={(changes) => setParams(applyDateRange(params, changes))}
          heading={
            <h2 id="attempt-history-heading" className={sectionTitle}>
              <ClipboardList size={18} aria-hidden="true" />
              Attempt History
            </h2>
          }
        />
        <p className={cn(muted, small)}>
          Exams and mocks this student has started, with scores when graded.
        </p>

        {summary && summary.total > 0 && (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Attempts" value={summary.total} />
            <Stat label="Graded" value={summary.graded} />
            <Stat label="Average %" value={`${summary.averagePercent}%`} />
            <Stat label="Best %" value={`${summary.bestPercent}%`} />
          </dl>
        )}
        <ErrorNotice
          error={history.error}
          title="Couldn't Load Attempt History"
          onRetry={history.refetch}
        />

        {history.isError ? null : history.isPending ? (
          <div className="flex justify-center py-10">
            <Spinner size={24} label="Loading history" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={filtered ? 'No Attempts in This Date Range' : 'No Attempts Yet'}
            description={
              filtered
                ? 'Choose different dates or clear the filter.'
                : 'When this student starts an exam or mock, it will appear here.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  {header('Paper', 'title', 'asc')}
                  {header('Type', 'type', 'asc')}
                  {header('Status', 'status', 'asc')}
                  {header('Score', 'score', 'desc', num)}
                  {header('%', 'percent', 'desc', num)}
                  {header('Warnings', 'warnings', 'desc', num)}
                  {header('Started', 'startAt', 'desc')}
                </tr>
              </thead>
              <tbody>
                {pagination.rows.map((row) => (
                  <tr key={row.attemptId}>
                    <td>
                      <div className="font-medium">{row.title}</div>
                      <SubjectPerformanceDetails subjects={row.subjectPerformance} />
                      <TopicPerformanceDetails topics={row.topicPerformance} />
                      {row.sourceType === 'exam' && row.examId ? (
                        <Link
                          to={`/exams/${row.examId}?tab=results`}
                          className={cn(muted, small, 'hover:text-accent-text')}
                        >
                          Open exam results
                        </Link>
                      ) : null}
                      {row.integrityLogs?.length > 0 ? (
                        <ul className={cn(muted, small, 'mt-1 space-y-0.5')}>
                          {row.integrityLogs.map((log) => (
                            <li key={`${log.warningNumber}-${log.at}`}>
                              #{log.warningNumber} {formatIntegrityType(log.type)} ·{' '}
                              {formatDateTime(log.at)}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </td>
                    <td>
                      <span
                        className={cn(
                          badge,
                          row.sourceType === 'mock_exam' ? tone.green : tone.blue,
                        )}
                      >
                        {row.sourceType === 'mock_exam' ? 'Mock' : 'Exam'}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={row.status} />
                      {row.status === 'graded' && !row.isPublished ? (
                        <span className={cn(muted, small, 'block')}>Unpublished</span>
                      ) : null}
                    </td>
                    <td className={num}>
                      {row.score != null ? `${row.score}/${row.maxScore}` : '—'}
                    </td>
                    <td className={num}>{row.percent != null ? `${row.percent}%` : '—'}</td>
                    <td className={num}>
                      {(row.integrityWarningCount ?? 0) > 0 ? (
                        <span
                          className={cn(
                            badge,
                            'border-danger-border bg-danger-soft text-danger-ink',
                          )}
                        >
                          {row.integrityWarningCount}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={small}>{formatDateTime(row.startAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination {...pagination.controls} />
          </div>
        )}
      </div>

      <SubjectPerformancePanel
        subjects={summary?.subjectPerformance}
        title={filtered ? 'Lifetime Student Performance' : 'Student Performance'}
      />
      <TopicPerformancePanel
        topics={summary?.topicPerformance}
        title={filtered ? 'Lifetime Topic Performance' : 'Topic Performance'}
      />
    </section>
  );
}

const HISTORY_COLUMNS = {
  title: (row) => row.title,
  type: (row) => (row.sourceType === 'mock_exam' ? 'Mock' : 'Exam'),
  status: (row) => row.status,
  score: (row) => row.score,
  percent: (row) => row.percent,
  warnings: (row) => row.integrityWarningCount ?? 0,
  startAt: (row) => (row.startAt ? Date.parse(row.startAt) : null),
};

function Stat({ label, value }) {
  return (
    <div className="border border-border px-3 py-2.5">
      <dt className={cn(muted, small)}>{label}</dt>
      <dd className="mt-0.5 text-lg font-[650] tabular-nums">{value}</dd>
    </div>
  );
}

function formatIntegrityType(type) {
  if (type === 'fullscreen_exit') return 'left fullscreen';
  if (type === 'tab_switch') return 'switched tab';
  return type ?? 'warning';
}
