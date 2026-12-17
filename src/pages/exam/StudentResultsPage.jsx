import { isIndividual } from '../../config/organisation.js';
import { useLocalPagination } from '../../lib/pagination.js';
import { Pagination } from '../../components/Pagination.jsx';
import { BarChart3 } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useMyResults } from '../../features/attempts/queries.js';
import {
  SubjectPerformancePanel,
  TopicPerformancePanel,
} from '../../features/attempts/SubjectPerformance.jsx';
import { formatDateTime } from '../../lib/format.js';
import {
  badge,
  button,
  card,
  cardFlush,
  cn,
  muted,
  num,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  small,
  table,
  tone,
} from '../../lib/ui.js';

export function StudentResultsPage() {
  const results = useMyResults();
  const items = results.data?.items ?? [];
  const summary = results.data?.summary;

  const pagination = useLocalPagination(items, undefined);

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>My Results</h1>
          <p className={pageSubtitle}>
            Every exam and mock you have started. Scores appear when results are published (mocks
            publish automatically).
          </p>
        </div>
        {isIndividual && (
          <Link className="ls-action" to="/exam/analytics">
            My analytics
          </Link>
        )}
      </header>

      <ErrorNotice
        error={results.error}
        title="Couldn't Load Your Results"
        onRetry={results.refetch}
      />

      {results.isPending ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} label="Loading results" />
        </div>
      ) : !results.data ? null : items.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={BarChart3}
            title="No Attempts Yet"
            description="When you start a scheduled exam or mock paper, your history and scores show up here."
            action={
              <Link to={isIndividual ? '/exam/bundles' : '/exam/catalog'} className={button('primary')}>
                {isIndividual ? 'Explore bundles' : 'Browse exams'}
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {summary && (
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Attempts" value={summary.total} />
              <Stat label="Average %" value={`${summary.averagePercent}%`} />
              <Stat label="Best %" value={`${summary.bestPercent}%`} />
              <Stat label="Exams / mocks" value={`${summary.exams} / ${summary.mocks}`} />
            </section>
          )}

          <SubjectPerformancePanel
            subjects={summary?.subjectPerformance}
            title="Subject Progress"
          />

          <TopicPerformancePanel topics={summary?.topicPerformance} title="Topic Progress" />

          <section className={cardFlush}>
            <div className="overflow-x-auto">
              <table className={cn(table, isIndividual && 'ls-results')}>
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
                    <th scope="col">Started</th>
                    <th scope="col" />
                  </tr>
                </thead>
                <tbody>
                  {pagination.rows.map((row) => {
                    const showScore = row.isPublished && row.score != null;
                    const canOpen =
                      row.status === 'submitted' ||
                      row.status === 'graded' ||
                      row.status === 'in_progress';

                    return (
                      <tr key={row.attemptId ?? row.id}>
                        <td>
                          <span className="font-medium">{row.title}</span>
                          {row.submitReason ? (
                            <p className="mt-1 text-[12.5px] font-medium text-danger">
                              {row.submitReason}
                            </p>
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
                            <span className={cn(muted, small, 'block')}>Awaiting publish</span>
                          ) : null}
                        </td>
                        <td data-label="Score" className={num}>
                          {showScore ? `${row.score} / ${row.maxScore}` : '—'}
                        </td>
                        <td data-label="Percentage" className={num}>
                          {showScore ? `${row.percent}%` : '—'}
                        </td>
                        <td data-label="Started" className={small}>
                          {row.startAt ? formatDateTime(row.startAt) : '—'}
                        </td>
                        <td>
                          {canOpen ? (
                            <Link
                              to={
                                row.status === 'in_progress'
                                  ? row.sourceType === 'mock_exam' && row.mockExamId
                                    ? `/exam/mock/${row.mockExamId}`
                                    : row.examId
                                      ? `/exam/${row.examId}`
                                      : `/exam/attempts/${row.attemptId}`
                                  : `/exam/attempts/${row.attemptId}/done`
                              }
                              className={button('secondary', 'sm')}
                            >
                              {row.status === 'in_progress'
                                ? 'Resume'
                                : isIndividual
                                  ? 'View result'
                                  : 'View'}
                            </Link>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Pagination {...pagination.controls} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className={cn(card, 'gap-1 py-4')}>
      <p className={cn(muted, small)}>{label}</p>
      <p className="text-[22px] font-[650] tracking-[-0.03em]">{value}</p>
    </div>
  );
}
