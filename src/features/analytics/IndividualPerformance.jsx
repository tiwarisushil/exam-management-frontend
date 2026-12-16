import { Link } from 'react-router';

import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateTime, formatPercent } from '../../lib/format.js';
import { card } from '../../lib/ui.js';
import { SubjectPerformancePanel, TopicPerformancePanel } from '../attempts/SubjectPerformance.jsx';
import { BarChart, DefaultScoreBands, Metrics, Rows } from './AnalyticsCharts.jsx';

const chartDate = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export function IndividualPerformance({
  performance,
  pagination,
  attemptHref,
  retakeHref,
  showPaperType = false,
  showRetakes = true,
}) {
  const { summary, subjects, topics, trend, trendLimit, distribution, items, retakes, retakeLimit } =
    performance;
  const totalQuestions = summary.correct + summary.wrong + summary.unanswered;
  const trendBars = trend.map(({ _id, startAt, percentage }) => ({
    key: _id,
    label: chartDate.format(new Date(startAt)),
    detail: formatDateTime(startAt),
    values: [percentage],
  }));

  return (
    <>
      <Metrics
        values={[
          ['Attempts started', summary.started],
          ['Attempts completed', summary.completed],
          ['Published scores', summary.scored],
          ['Average score', formatPercent(summary.average)],
          ['Best score', formatPercent(summary.best)],
          [
            'Questions correct',
            totalQuestions ? formatPercent((100 * summary.correct) / totalQuestions) : '—',
          ],
          ['Incorrect answers', summary.wrong],
          ['Unanswered questions', summary.unanswered],
        ]}
      />
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <BarChart
          title="Score Trend"
          subtitle={`Last ${trendLimit} published scores in this date range`}
          buckets={trendBars}
          scores
        />
        <section className={card}>
          <h2 className="font-semibold">Score Distribution</h2>
          <DefaultScoreBands distribution={distribution} />
        </section>
      </div>
      {subjects.length ? (
        <>
          <SubjectPerformancePanel subjects={subjects} />
          <TopicPerformancePanel topics={topics} />
        </>
      ) : (
        <section className={card}>
          <h2 className="font-semibold">Subject Performance</h2>
          <p className="text-sm text-text-muted">No published subject marks in this date range.</p>
        </section>
      )}
      {showRetakes && (
        <Rows
          title={`Recent Scored Retakes (Up to ${retakeLimit} Mocks)`}
          columns={['Mock', 'Scored attempts', 'First', 'Latest', 'Best', 'Change']}
          rows={retakes.map((retake) => {
            const { _id, title, attempts, first, latest, best } = retake;
            const change = Number((latest - first).toFixed(1));
            return {
              key: _id,
              cells: [
                <Link className="text-primary-ink hover:underline" to={retakeHref(retake)}>
                  {title}
                </Link>,
                attempts,
                formatPercent(first),
                formatPercent(latest),
                formatPercent(best),
                `${change > 0 ? '+' : ''}${change} pts`,
              ],
            };
          })}
        />
      )}
      <Rows
        title="Attempt History"
        columns={[
          ...(showPaperType ? ['Paper', 'Type'] : ['Mock']),
          'Started',
          'Submitted',
          'Status',
          'Marks',
          'Score',
          'Warnings',
        ]}
        rows={items.map((row) => ({
          key: row.attemptId,
          cells: [
            <Link className="text-primary-ink hover:underline" to={attemptHref(row)}>
              {row.title}
            </Link>,
            ...(showPaperType ? [row.mockExamId ? 'Mock' : 'Exam'] : []),
            formatDateTime(row.startAt),
            row.submittedAt ? formatDateTime(row.submittedAt) : '—',
            <div className="grid justify-items-start gap-1">
              <StatusBadge status={row.status} />
              {row.status === 'graded' && !row.isPublished && (
                <span className="text-xs text-text-muted">Awaiting publication</span>
              )}
            </div>,
            row.score == null ? '—' : `${row.score} / ${row.maxScore}`,
            formatPercent(row.percent),
            row.integrityWarningCount,
          ],
        }))}
        pagination={summary.started > 0 && pagination}
      />
    </>
  );
}
