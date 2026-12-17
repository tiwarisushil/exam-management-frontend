import { ChartNoAxesCombined } from 'lucide-react';
import { Link } from 'react-router';

import { useAuth } from '../../auth/useAuth.js';
import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { IndividualPerformance } from './IndividualPerformance.jsx';
import { useIndividualAnalyticsFilters } from './useIndividualAnalyticsFilters.js';
import { useMyAnalytics } from '../attempts/queries.js';
import { DATE_OPTIONS } from '../../lib/date-range.js';
import { button, card, cn, select } from '../../lib/ui.js';

export function StudentHomeAnalytics() {
  const { user } = useAuth();
  const isIndividual = user?.role === 'individual';
  const {
    dates,
    sourceType,
    onSourceTypeChange,
    page: currentPage,
    limit,
    onDatesChange,
    pagination,
  } = useIndividualAnalyticsFilters();
  const analytics = useMyAnalytics(user?.id, isIndividual, {
    ...dates,
    page: currentPage,
    limit,
    ...(!isIndividual && sourceType && { sourceType }),
  });
  const performance = analytics.data;
  const filtered = Boolean(dates.dateFrom || dates.dateTo || (!isIndividual && sourceType));

  return (
    <section
      id="analytics"
      aria-labelledby="home-analytics-heading"
      className="grid min-w-0 scroll-mt-16 gap-4"
    >
      <DateRangeFilter
        label={isIndividual ? 'Filter your mock attempts' : 'Filter your attempts'}
        className="border-0! bg-transparent! p-0!"
        options={DATE_OPTIONS.attempts}
        applied={dates}
        onChange={onDatesChange}
        heading={
          <h2 id="home-analytics-heading" className="text-lg font-semibold">
            My Analytics
          </h2>
        }
        actions={
          <Link to="/exam/results" className={cn(button('secondary'), 'h-10')}>
            My results
          </Link>
        }
      >
        {!isIndividual && (
          <select
            aria-label="Paper type"
            className={cn(select, 'h-10 w-full sm:w-auto')}
            value={sourceType}
            onChange={(event) => onSourceTypeChange(event.target.value)}
          >
            <option value="">All papers</option>
            <option value="exam">Scheduled exams</option>
            <option value="mock_exam">Mock exams</option>
          </select>
        )}
      </DateRangeFilter>

      <ErrorNotice
        error={analytics.error}
        title="Could Not Load Your Analytics"
        onRetry={analytics.refetch}
      />

      {analytics.isPending ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} label="Loading your analytics" />
        </div>
      ) : performance && !performance.summary.started ? (
        <div className={card}>
          <EmptyState
            icon={ChartNoAxesCombined}
            title={
              filtered
                ? 'No Attempts Match Your Filters'
                : isIndividual
                  ? 'No Mock Attempts Yet'
                  : 'No Attempts Yet'
            }
            description={
              filtered
                ? 'Choose different filters to see more attempts.'
                : isIndividual
                  ? 'Start a mock to see your scores and subject progress here.'
                  : 'Start an exam or mock to see your scores and subject progress here.'
            }
            action={
              !filtered && (
                <Link
                  to={isIndividual ? '/exam/bundles' : '/exam/exams'}
                  className={button('primary')}
                >
                  {isIndividual ? 'Explore bundles' : 'My papers'}
                </Link>
              )
            }
          />
        </div>
      ) : performance ? (
        <div className="grid min-w-0 gap-4" aria-busy={analytics.isFetching}>
          <IndividualPerformance
            performance={performance}
            pagination={pagination(performance.summary.started)}
            showPaperType={!isIndividual}
            showRetakes={isIndividual || sourceType !== 'exam'}
            attemptHref={(row) => {
              if (row.status !== 'in_progress') return `/exam/attempts/${row.attemptId}/done`;
              return row.mockExamId ? `/exam/mock/${row.mockExamId}` : `/exam/${row.examId}`;
            }}
            retakeHref={(row) => `/exam/attempts/${row.latestAttemptId}/done`}
          />
        </div>
      ) : null}
    </section>
  );
}
