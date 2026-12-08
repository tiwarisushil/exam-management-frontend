import { useLocalPagination } from '../../lib/pagination.js';
import { Pagination } from '../../components/Pagination.jsx';
import { ClipboardList } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateTime } from '../../lib/format.js';
import { badge, card, cn, muted, num, sectionTitle, small, table, tone } from '../../lib/ui.js';
import { useStudentAttemptHistory } from './queries.js';
import {
  SubjectPerformanceDetails,
  SubjectPerformancePanel,
} from '../attempts/SubjectPerformance.jsx';

export function StudentAttemptHistory({ studentId }) {
  const history = useStudentAttemptHistory(studentId);
  const items = history.data?.items ?? [];
  const summary = history.data?.summary;

  const pagination = useLocalPagination(items, studentId);

  return (
    <section className="flex flex-col gap-3" aria-labelledby="attempt-history-heading">
      <div className={card}>
        <h2 id="attempt-history-heading" className={sectionTitle}>
          <ClipboardList size={18} aria-hidden="true" />
          Attempt history
        </h2>
        <p className={cn(muted, small, 'mt-1')}>
          Every scheduled exam and mock this student has started, with scores when graded.
        </p>

        {summary && summary.total > 0 && (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Attempts" value={summary.total} />
            <Stat label="Graded" value={summary.graded} />
            <Stat label="Average %" value={`${summary.averagePercent}%`} />
            <Stat label="Best %" value={`${summary.bestPercent}%`} />
          </dl>
        )}
      </div>

      <SubjectPerformancePanel
        subjects={summary?.subjectPerformance}
        title="Student subject performance"
      />

      <ErrorNotice
        error={history.error}
        title="Couldn't load attempt history"
        onRetry={history.refetch}
      />

      {history.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner size={24} label="Loading history" />
        </div>
      ) : items.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={ClipboardList}
            title="No attempts yet"
            description="When this student starts an exam or mock, it will appear here."
          />
        </div>
      ) : (
        <div className={card}>
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  <th scope="col">Paper</th>
                  <th scope="col">Type</th>
                  <th scope="col">Status</th>
                  <th scope="col" className={num}>
                    Score
                  </th>
                  <th scope="col" className={num}>
                    %
                  </th>
                  <th scope="col">Warnings</th>
                  <th scope="col">Started</th>
                </tr>
              </thead>
              <tbody>
                {pagination.rows.map((row) => (
                  <tr key={row.attemptId}>
                    <td>
                      <div className="font-medium">{row.title}</div>
                      <SubjectPerformanceDetails subjects={row.subjectPerformance} />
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
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-md border border-border px-3 py-2.5">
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
