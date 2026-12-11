import { useQuery } from '@tanstack/react-query';
import { BookCopy, Building2, CalendarDays, GraduationCap, Library, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api, platformApi } from '../../api/client.js';
import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { ScoreDistribution } from '../../features/admin/ScoreDistribution.jsx';
import { PaperCard } from '../../features/exams/PaperCard.jsx';
import { BarChart, Metrics, Rows } from '../../features/analytics/AnalyticsCharts.jsx';
import { IndividualPerformance } from '../../features/analytics/IndividualPerformance.jsx';
import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { DashboardLogo } from '../../layout/DashboardLogo.jsx';
import { CoverageChart, ParticipationCharts } from './PublishingCharts.jsx';
import { formatDate, formatPercent, pluralize } from '../../lib/format.js';
import { AttemptResultView } from '../exam/ExamDonePage.jsx';
import { useLocalPagination } from '../../lib/pagination.js';
import { button, card, page, pageTitle, paperGrid, select, tone } from '../../lib/ui.js';
import { DATE_OPTIONS } from '../../lib/date-range.js';
import { useIndividualAnalyticsFilters } from '../../features/analytics/useIndividualAnalyticsFilters.js';
import { OverviewPeople } from './OverviewPeople.jsx';
import { OverviewUpdates } from './OverviewUpdates.jsx';

const views = {
  overview: 'Overview',
  students: 'Students',
  exams: 'Exams and mocks',
  teachers: 'Teachers',
  curriculum: 'Curriculum',
};
const rangeOptions = [7, 30, 90];

const chartDate = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const chartDay = 86_400_000;

function chartBuckets(start, length, step, datasets) {
  const datasetsByDate = datasets.map(
    (points) => new Map(points.map(({ _id, count }) => [_id, count])),
  );
  return Array.from({ length }, (_, index) => {
    const date = new Date(+new Date(start) + index * step * chartDay);
    const key = date.toISOString().slice(0, 10);
    return {
      key,
      label: chartDate.format(date),
      values: datasetsByDate.map((rows) => rows.get(key)),
    };
  });
}

function Chart({ title, points, days, scores = false }) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(+today - (days - 1) * chartDay);
  return (
    <BarChart
      title={title}
      subtitle="Daily · UTC"
      buckets={chartBuckets(start, days, 1, [points])}
      scores={scores}
    />
  );
}

function TopicBreakdown({ rows }) {
  const { rows: visible, controls } = useLocalPagination(rows, 'topics');
  return (
    <Rows
      title="Topics"
      columns={['Category', 'Questions']}
      rows={visible}
      pagination={rows.length > 5 ? controls : undefined}
    />
  );
}

function Breakdown({ breakdown, labels = {} }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {Object.entries(breakdown).map(([key, counts]) => {
        const rows = counts.map(({ _id, count }) => ({
          key: String(_id),
          cells: [labels[_id] ?? _id ?? 'Unassigned', count],
        }));
        if (key === 'topics') return <TopicBreakdown key={key} rows={rows} />;
        return (
          <Rows
            key={key}
            title={
              {
                types: 'Question types',
                difficulty: 'Difficulty',
                subjects: 'Subjects',
                boards: 'Boards',
                classes: 'Classes',
              }[key]
            }
            columns={['Category', 'Questions']}
            rows={rows}
          />
        );
      })}
    </div>
  );
}

function Activity({ attempts, results }) {
  return (
    <Metrics
      values={[
        ['Attempts started', attempts.status.reduce((n, r) => n + r.attempts, 0)],
        ['Completed attempts', attempts.status.reduce((n, r) => n + r.completed, 0)],
        ['Unique learners', attempts.uniqueLearners],
        ['Integrity warnings', attempts.status.reduce((n, r) => n + r.warnings, 0)],
        ['Results graded', results.graded ?? 0],
        ['Results published', results.published ?? 0],
        ['Average graded score', formatPercent(results.average)],
      ]}
    />
  );
}

function SubjectResults({ subjects, items, mock, pagination }) {
  return (
    <section className={card + ' min-w-0'}>
      <div>
        <h2 className="font-semibold">Student results by subject</h2>
        <p className="mt-1 text-xs text-text-muted">
          R = right · W = wrong · T = total questions. Unanswered questions count toward T.
          {mock && ' Showing each student’s latest attempt in the selected period.'}
        </p>
      </div>
      {!items.length ? (
        <p className="text-sm text-text-muted">No attempts in the selected period.</p>
      ) : (
        <div
          className="relative overflow-auto border border-border"
          tabIndex={0}
          role="region"
          aria-label="Student subject results"
        >
          <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
            <thead className="bg-surface-muted">
              <tr>
                <th
                  scope="col"
                  rowSpan={2}
                  className="sticky left-0 z-10 min-w-40 border-r border-b border-border bg-surface-muted px-3 py-3 text-left"
                >
                  Student
                </th>
                {subjects.map((subject) => (
                  <th
                    key={subject.id}
                    scope="colgroup"
                    colSpan={3}
                    className="min-w-40 border-r border-b border-border px-3 py-2 text-center last:border-r-0"
                  >
                    {subject.name}
                  </th>
                ))}
              </tr>
              <tr>
                {subjects.flatMap((subject) =>
                  [
                    ['R', 'Right'],
                    ['W', 'Wrong'],
                    ['T', 'Total questions'],
                  ].map(([short, label]) => (
                    <th
                      key={subject.id + short}
                      scope="col"
                      className={
                        short === 'T'
                          ? 'border-r border-b border-border px-3 py-2 last:border-r-0'
                          : 'border-b border-border px-3 py-2'
                      }
                    >
                      <span aria-hidden="true">{short}</span>
                      <span className="sr-only">{label}</span>
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.studentId} className="odd:bg-surface even:bg-surface-muted">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-b border-border bg-inherit px-3 py-2.5 text-left font-medium"
                  >
                    {row.name}
                    <span className="block text-xs font-normal text-text-muted">
                      {row.status === 'graded'
                        ? row.startAt?.slice(0, 10)
                        : row.status.replaceAll('_', ' ')}
                    </span>
                  </th>
                  {subjects.flatMap(({ id }) => {
                    const cells = row.bySubject[id];
                    return [cells?.right, cells?.wrong, cells?.total].map((value, index) => (
                      <td
                        key={id + index}
                        className={
                          index === 2
                            ? 'border-r border-b border-border px-3 py-2 text-center font-medium last:border-r-0'
                            : 'border-b border-border px-3 py-2 text-center'
                        }
                      >
                        {value ?? '—'}
                      </td>
                    ));
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pagination}
    </section>
  );
}

function PaperTypeFilter({ value, onChange, includeAll = false }) {
  return (
    <label className="grid min-w-32 gap-1 text-xs font-medium text-text-muted">
      Paper type
      <select
        className={select + ' min-w-0'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {includeAll && <option value="">All papers</option>}
        <option value="exam">Scheduled exams</option>
        <option value="mock_exam">Mocks</option>
      </select>
    </label>
  );
}

function PaperDirectory({ source, pageNumber, limit, onSourceChange, onPageChange }) {
  const query = useQuery({
    queryKey: ['analytics', 'paper-directory', source, pageNumber, limit],
    queryFn: async () =>
      (
        await api.get('/admin/analytics', {
          query: { view: 'exams', source, page: pageNumber, limit },
        })
      ).data,
  });
  const papers = query.data?.items;
  const pagination = {
    page: pageNumber,
    totalPages: Math.ceil((query.data?.total ?? 0) / limit),
    onChange: onPageChange,
  };
  return (
    <section className="grid min-w-0 gap-3" aria-labelledby="overview-papers">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="overview-papers" className="text-lg font-semibold">
          Exams and mocks
        </h2>
        <PaperTypeFilter value={source} onChange={onSourceChange} />
      </div>
      {query.isPending && <FullPageState loading title="Loading papers" />}
      {query.isError && (
        <ErrorNotice error={query.error} title="Could not load papers" onRetry={query.refetch} />
      )}
      {papers && source === 'mock_exam' && (
        <>
          {papers.length ? (
            <ul className={paperGrid} aria-label="Mock papers">
              {papers.map((paper) => (
                <li key={paper._id} className="min-w-0">
                  <PaperCard
                    title={paper.title}
                    thumbnailUrl={paper.thumbnailUrl}
                    to={'/admin/overview/exams/' + paper._id + '?source=mock_exam'}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={paper.status} />
                      <p className="text-xs text-text-muted">Created {formatDate(paper.createdAt)}</p>
                    </div>
                  </PaperCard>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-text-muted">No mock papers found.</p>
          )}
          <Pagination {...pagination} />
        </>
      )}
      {papers && source !== 'mock_exam' && (
        <Rows
          columns={['Paper', 'Status', 'Created']}
          rows={papers.map((paper) => ({
            key: paper._id,
            cells: [
              <Link
                className="font-medium wrap-anywhere text-primary-ink hover:underline"
                to={'/admin/overview/exams/' + paper._id + '?source=' + source}
              >
                {paper.title}
              </Link>,
              paper.status,
              formatDate(paper.createdAt),
            ],
          }))}
          pagination={pagination}
        />
      )}
    </section>
  );
}

function StudentDistribution({ data }) {
  const [group, setGroup] = useState('classes');
  const unassigned = {
    classes: data.unassignedClasses,
    batches: Math.max(0, data.learners - data.batches.reduce((sum, row) => sum + row.studentCount, 0)),
    boards: data.unassignedBoards,
  }[group];
  const rows = data[group];
  const groups = [...rows, ...(unassigned ? [{ name: 'Unassigned', studentCount: unassigned }] : [])];
  const max = groups.reduce((highest, row) => Math.max(highest, row.studentCount), 1);
  return (
    <section className={card + ' min-w-0 max-sm:p-3!'} aria-labelledby="student-distribution">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="student-distribution" className="text-lg font-semibold">Student distribution</h2>
        <div className="flex flex-wrap gap-2 max-sm:w-full" role="group" aria-label="Group students by">
          {Object.entries({ classes: 'Class/Course', batches: 'Batch', boards: 'Board' }).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={group === key}
              className={button(group === key ? 'primary' : 'secondary', 'sm') + ' max-sm:min-h-10 max-sm:grow max-sm:px-2!'} onClick={() => setGroup(key)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {group === 'classes' && <p className="text-sm text-text-muted">Students in multiple classes count in each class.</p>}
      {groups.length ? (
        <ul className="grid min-w-0 gap-3 sm:flex sm:overflow-x-auto sm:pb-2">
          {groups.map((row) => (
            <li
              key={row._id ?? row.name}
              className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 text-sm sm:w-28 sm:shrink-0 sm:grid-cols-1 sm:grid-rows-[11rem_auto] sm:text-center"
              style={{ '--distribution-share': row.studentCount / max }}
            >
              <span className="wrap-anywhere sm:row-start-2 sm:mt-2">{row.name}</span>
              <span className="font-semibold tabular-nums sm:absolute sm:inset-x-0 sm:top-[calc(11rem_-_9.35rem*var(--distribution-share))] sm:-translate-y-full">
                {row.studentCount.toLocaleString()}
              </span>
              <div aria-hidden="true" className="relative col-span-2 h-1.5 bg-surface-muted sm:col-span-1 sm:col-start-1 sm:row-start-1 sm:h-full sm:border-b sm:border-border sm:bg-transparent">
                <div className="h-full w-[calc(100%*var(--distribution-share))] bg-primary-lip sm:absolute sm:bottom-0 sm:left-1/2 sm:h-[calc(85%*var(--distribution-share))] sm:w-10 sm:-translate-x-1/2" />
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-text-muted">No groups to display.</p>}
    </section>
  );
}

function OrganisationActivity({ data, days, scoreDistribution }) {
  const { attempts, results, enrolment, periodStart } = data;
  const started = attempts.status.reduce((sum, row) => sum + row.attempts, 0);
  const submitted = attempts.status.reduce((sum, row) => sum + row.completed, 0);
  const joined = enrolment.reduce((sum, row) => sum + row.count, 0);
  const series = [attempts.trend, enrolment];
  const buckets =
    days === 7
      ? chartBuckets(periodStart, days, 1, series).map((bucket) => ({
          ...bucket,
          detail: bucket.label,
        }))
      : weeklyBuckets(periodStart, days, series);

  return (
    <>
      <Metrics
        values={[
          ['Students who started a paper', attempts.uniqueLearners],
          ['Attempts started', started],
          ['Of those, submitted', submitted],
          ['New students', joined],
        ]}
      />
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <BarChart
          title="Student participation"
          subtitle={days === 7 ? 'Daily · UTC' : 'Weekly · UTC · * Partial week'}
          buckets={started || joined ? buckets : []}
          labels={['Attempt starts', 'Students joined']}
          className="max-sm:p-3!"
        >
          <Link
            to="/admin/students"
            className="text-sm font-medium text-primary-ink hover:underline"
          >
            View students
          </Link>
        </BarChart>
        <ScoreDistribution results={results} {...scoreDistribution} className="max-sm:p-3!">
          <p className="text-sm text-text-muted">
            {pluralize(results.graded ?? 0, 'result')} graded in this period ·{' '}
            {results.published ?? 0} published
            {results.average != null && (
              <>
                {' '}
                · Average score <strong className="text-text">{formatPercent(results.average)}</strong>
              </>
            )}
          </p>
        </ScoreDistribution>
      </div>
    </>
  );
}

function OrganisationContent({ data, view, id, source, days, pagination, scoreDistribution }) {
  if (view === 'curriculum') return <Breakdown {...data} />;
  if (view === 'teachers')
    return (
      <>
        <h2 className="text-lg font-semibold">{data.teacher.fullName}</h2>
        <Chart title="Questions authored by day" points={data.trend} days={days} />
        <Breakdown {...data} />
      </>
    );
  if (view === 'students')
    return (
      <>
        <h2 className="text-lg font-semibold">{data.student.fullName}</h2>
        <Link className="text-primary-ink underline" to={'/admin/students/' + id}>
          Open student and full history
        </Link>
        <Chart title="Average graded score by day" points={data.scoreTrend} scores days={days} />
        <Rows
          title="Lifetime subject proficiency"
          columns={['Subject', 'Attempts', 'Proficiency']}
          rows={data.summary.subjectPerformance.map((row) => ({
            key: row.subjectId,
            cells: [row.name, row.attempts, formatPercent(row.proficiencyPercent)],
          }))}
        />
        <Rows
          title="Attempt history"
          columns={['Paper', 'Started (UTC)', 'Status', 'Score', 'Warnings']}
          rows={data.items.map((row) => ({
            key: row.attemptId,
            cells: [
              row.title,
              row.startAt?.slice(0, 10),
              row.status,
              formatPercent(row.percent),
              row.integrityWarningCount,
            ],
          }))}
        />
      </>
    );
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{data.exam.title}</h2>
        <Link
          className="text-sm text-primary-ink underline"
          to={(source === 'mock_exam' ? '/mock-exams/' : '/exams/') + id}
        >
          Open paper
        </Link>
      </div>
      <nav
        aria-label="Jump to exam analytics"
        className="sticky top-0 z-20 flex flex-wrap gap-x-5 gap-y-2 border-y border-border bg-surface px-4 py-3 text-sm font-medium"
      >
        <a className="text-primary-ink hover:underline" href="#student-results">
          Student results ({data.total})
        </a>
        <a className="text-primary-ink hover:underline" href="#exam-summary">
          Score summary
        </a>
      </nav>
      <div id="student-results" className="min-w-0 scroll-mt-24" tabIndex={-1}>
        <SubjectResults
          subjects={data.subjects}
          items={data.items}
          mock={source === 'mock_exam'}
          pagination={pagination}
        />
      </div>
      <section
        id="exam-summary"
        className="grid min-w-0 scroll-mt-24 gap-4"
        tabIndex={-1}
        aria-labelledby="exam-summary-title"
      >
        <h2 id="exam-summary-title" className="text-lg font-semibold">
          Score summary
        </h2>
        <Activity {...data} />
        <ScoreDistribution results={data.results} {...scoreDistribution} />
      </section>
    </>
  );
}

const growthMetrics = {
  individuals: 'Individuals joined',
  organisations: 'Organisations added',
  mocks: 'Platform mocks created',
  questions: 'Global questions added',
};

function weeklyBuckets(periodStart, days, datasets) {
  const series = datasets.map((rows) => new Map(rows.map(({ _id, count }) => [_id, count])));
  const weeks = [];
  const start = Date.parse(periodStart);
  const fullDate = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', dateStyle: 'medium' });
  for (let i = 0; i < days;) {
    const first = new Date(start + i * chartDay);
    const length = Math.min(7 - ((first.getUTCDay() + 6) % 7), days - i);
    const last = new Date(+first + (length - 1) * chartDay);
    const values = series.map(() => 0);
    for (let offset = 0; offset < length; offset++) {
      const date = new Date(+first + offset * chartDay).toISOString().slice(0, 10);
      series.forEach((dates, index) => {
        values[index] += dates.get(date) ?? 0;
      });
    }
    weeks.push({
      key: first.toISOString(),
      label: chartDate.format(first) + (length < 7 ? '*' : ''),
      detail:
        fullDate.format(first) +
        ' – ' +
        fullDate.format(last) +
        (length < 7 ? ' (partial week)' : ''),
      values,
    });
    i += length;
  }
  return weeks;
}

function TotalsPanel({ title, values }) {
  return (
    <section className="border border-border bg-surface-muted p-5 text-text sm:p-7">
      <h2 className="text-lg font-semibold">{title}</h2>
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {values.map(([label, value, Icon, colors, to]) => (
          <div key={label} className="relative">
            <dt className="flex flex-wrap items-center gap-2 text-xs font-medium text-text-muted">
              <span className={'inline-grid size-7 place-items-center ' + colors}>
                <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
              </span>
              {to ? (
                <Link
                  className="underline underline-offset-2 after:absolute after:inset-0 hover:text-text focus-visible:after:shadow-focus"
                  to={to}
                >
                  {label}
                </Link>
              ) : (
                label
              )}
            </dt>
            <dd className="mt-2 text-3xl font-semibold tabular-nums">{value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function PlatformOverviewContent({ totals, growth, participation, coverage }) {
  const [metric, setMetric] = useState('individuals');
  return (
    <section className="grid min-w-0 gap-4">
      <TotalsPanel
        title="Platform totals"
        values={[
          ['Platform mocks created', totals.mocks, BookCopy, tone.blue],
          ['Global bank questions', totals.questions, Library, tone.amber],
          ['Organisations added', totals.organisations, Building2, tone.green],
          ['Individuals joined', totals.individuals, GraduationCap, tone.violet],
        ]}
      />
      <dl
        aria-label="Curriculum totals"
        className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-muted"
      >
        {[
          ['Subjects', totals.subjects],
          ['Topics', totals.topics],
          ['Boards', totals.boards],
          ['Classes and courses', totals.classes],
        ].map(([label, count]) => (
          <div key={label} className="flex gap-1.5">
            <dt>{label}</dt>
            <dd className="font-semibold tabular-nums text-text">{count.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <ParticipationCharts participation={participation} />
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <CoverageChart subjects={coverage} />
        <BarChart
          title="Platform growth"
          subtitle={`Last ${growth.days} days · Weekly · UTC · * Partial week`}
          buckets={weeklyBuckets(growth.start, growth.days, [growth[metric]])}
        >
          <label className="grid gap-1 text-xs font-medium text-text-muted">
            Metric
            <select
              className={select}
              value={metric}
              onChange={(event) => setMetric(event.target.value)}
            >
              {Object.entries(growthMetrics).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </BarChart>
      </div>
    </section>
  );
}

export function AnalyticsPage() {
  const { view: routeView = 'overview', id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = Object.hasOwn(views, routeView) ? routeView : 'overview';
  const [days, setDays] = useState(30);
  const [batch, setBatch] = useState('');
  const [scoreRange, setScoreRange] = useState(null);
  const sourceParam = params.get('source');
  const source = ['exam', 'mock_exam'].includes(sourceParam) ? sourceParam : '';
  const requestedPage = Number(params.get('page'));
  const pageNumber = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit = view === 'overview' ? 5 : 10;
  const viewPath = (key, type = source, rowId) => ({
    pathname: key === 'overview' ? '/admin' : '/admin/overview/' + key + (rowId ? '/' + rowId : ''),
    search: type ? new URLSearchParams({ source: type }).toString() : '',
  });
  const setPageNumber = (number) =>
    setParams({ ...(source && { source }), ...(number > 1 && { page: String(number) }) });
  const sourceValue = view === 'exams' ? source || 'exam' : source;
  const examDetail = view === 'exams' && Boolean(id);
  const scoreDistribution = {
    scope: { days, ...(examDetail && { id, source: sourceValue, batch }) },
    range: scoreRange,
    onRangeChange: setScoreRange,
  };
  const useAttemptFilters = view === 'students' || examDetail;
  const showPeriod = view !== 'overview' && Boolean(id);
  const showBatch = view === 'students' || examDetail;
  const queryView = view;
  const analyticsPage = queryView === 'overview' ? 1 : pageNumber;
  const query = useQuery({
    queryKey: [
      'analytics',
      queryView,
      id,
      days,
      useAttemptFilters ? batch : '',
      useAttemptFilters ? sourceValue : '',
      analyticsPage,
    ],
    queryFn: async () =>
      (
        await api.get('/admin/analytics', {
          query: {
            days,
            page: analyticsPage,
            limit,
            view: queryView,
            ...(id && { id }),
            ...(useAttemptFilters && batch && { batch }),
            ...(useAttemptFilters && sourceValue && { source: sourceValue }),
          },
        })
      ).data,
  });
  const batches = useQuery({
    queryKey: ['analytics-batches'],
    enabled: showBatch,
    queryFn: async () => (await api.get('/admin/analytics')).data.batches,
  });
  const data = query.data;
  useBreadcrumbTitle(data?.exam?.title ?? data?.student?.fullName ?? data?.teacher?.fullName);
  const paperDirectory = (
    <PaperDirectory
      source={source || 'exam'}
      pageNumber={pageNumber}
      limit={limit}
      onSourceChange={(next) => setParams({ source: next })}
      onPageChange={setPageNumber}
    />
  );
  if (view === 'overview') {
    return (
      <div className={page + ' min-w-0'}>
        <header className="flex flex-wrap items-center gap-3">
          <DashboardLogo />
          <h1 className={pageTitle}>Overview</h1>
        </header>
        {query.isPending && <FullPageState loading title="Loading totals" />}
        {query.isError && (
          <ErrorNotice error={query.error} title="Could not load totals" onRetry={query.refetch} />
        )}
        {data && (
          <TotalsPanel
            title="Organisation totals"
            values={[
              ['Students', data.learners, Users, tone.green, '/admin/students'],
              ['Scheduled exams', data.exams, CalendarDays, tone.peach, '/exams'],
              ['Mocks', data.mocks, BookCopy, tone.blue, '/mock-exams'],
              ['Questions', data.questions, Library, tone.amber, '/question-bank'],
            ]}
          />
        )}
        <OverviewUpdates compact />
        {data && <StudentDistribution data={data} />}
        <OverviewPeople batches={data?.batches} />
        {paperDirectory}
        <details className={card + ' min-w-0 max-sm:p-3!'}>
          <summary className="cursor-pointer font-semibold max-sm:py-1">Learning activity and scores</summary>
          <div className="mt-3 grid min-w-0 gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <label className="grid gap-1 text-xs font-medium text-text-muted max-sm:w-full">
                Activity period
                <select
                  className={select + ' max-sm:h-11 max-sm:text-base'}
                  value={days}
                  onChange={(event) => setDays(Number(event.target.value))}
                >
                  {rangeOptions.map((n) => (
                    <option key={n} value={n}>
                      Last {n} days
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {data && <OrganisationActivity data={data} days={days} scoreDistribution={scoreDistribution} />}
          </div>
        </details>
        <details className={card + ' min-w-0 max-sm:p-3!'}>
          <summary className="cursor-pointer font-semibold max-sm:py-1">
            Exam schedule and subject coverage
          </summary>
          <div className="mt-3">
            <OverviewUpdates />
          </div>
        </details>
      </div>
    );
  }
  const pagination = data?.total > limit && (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className={button('secondary', 'sm')}
        disabled={pageNumber === 1}
        onClick={() => setPageNumber(pageNumber - 1)}
      >
        Previous
      </button>
      <span className="text-sm">
        Page {pageNumber} of {Math.ceil(data.total / limit)}
      </span>
      <button
        type="button"
        className={button('secondary', 'sm')}
        disabled={pageNumber * limit >= data.total}
        onClick={() => setPageNumber(pageNumber + 1)}
      >
        Next
      </button>
    </div>
  );
  return (
    <div className={page + ' min-w-0'}>
      <h1 className={pageTitle}>{views[view]}</h1>
      {(showPeriod || useAttemptFilters) && (
        <div className="flex flex-wrap items-end gap-3 border border-border bg-surface px-4 py-3">
          {showPeriod && (
            <label className="grid min-w-32 gap-1 text-xs font-medium text-text-muted">
              Activity period
              <select
                className={select + ' min-w-0'}
                value={days}
                onChange={(event) => {
                  setDays(Number(event.target.value));
                  setPageNumber(1);
                }}
              >
                {rangeOptions.map((n) => (
                  <option key={n} value={n}>
                    Last {n} days
                  </option>
                ))}
              </select>
            </label>
          )}
          {useAttemptFilters && (
            <>
              <PaperTypeFilter
                value={sourceValue}
                onChange={(next) => navigate(viewPath(view, next))}
                includeAll={view === 'students'}
              />
              {showBatch && (
                <label className="grid min-w-32 gap-1 text-xs font-medium text-text-muted">
                  Batch
                  <select
                    className={select + ' min-w-0'}
                    value={batch}
                    onChange={(event) => {
                      setBatch(event.target.value);
                      setPageNumber(1);
                    }}
                  >
                    <option value="">All batches</option>
                    {(batches.data ?? []).map((row) => (
                      <option key={row.name} value={row.name}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
        </div>
      )}
      {query.isPending && <FullPageState loading title="Loading analytics" />}
      {query.isError && (
        <ErrorNotice error={query.error} title="Could not load analytics" onRetry={query.refetch} />
      )}
      {data && (
        <OrganisationContent
          {...{ data, view, id, source: sourceValue, days, pagination, scoreDistribution }}
        />
      )}
      {!examDetail && pagination}
    </div>
  );
}

function PlatformOrganisationDetail({ organisation, totals, examActivity }) {
  return (
    <section className="grid gap-3">
      <h1 className={pageTitle}>{organisation.name}</h1>
      <Metrics
        values={[
          ['Mocks created', totals.mocks],
          ['Scheduled exams created', totals.exams],
          ['Exams held', totals.examsHeld],
          ['Students enrolled', totals.students],
          ['Teachers onboarded', totals.teachers],
          ['Moderators onboarded', totals.moderators],
          ['Questions added', totals.questions],
          ['Subjects added', totals.subjects],
        ]}
      />
      <p className="text-sm text-text-muted">
        Exams held counts published exams whose scheduled window has ended.
      </p>
      <BarChart
        title="Exams created and held by week"
        subtitle={`Last ${examActivity.weeks} weeks · Weeks begin Monday · UTC`}
        buckets={chartBuckets(examActivity.start, examActivity.weeks, 7, [
          examActivity.created,
          examActivity.held,
        ])}
        labels={['Created', 'Held']}
      />
    </section>
  );
}

function PlatformIndividualDetail({
  individual,
  totals,
  activity,
  performance,
  pagination,
  dates,
  onDatesChange,
}) {
  const mockHref = (mockId) => '/individuals/' + individual._id + '/mocks/' + mockId;

  return (
    <section className="grid gap-4">
      <h1 className={pageTitle}>{individual.fullName}</h1>
      <DateRangeFilter
        label="Filter individual attempt dates"
        options={DATE_OPTIONS.attempts}
        applied={dates}
        onChange={onDatesChange}
        heading={<h2 className="font-semibold">Mock performance</h2>}
      />
      <IndividualPerformance
        performance={performance}
        pagination={pagination}
        attemptHref={(row) => mockHref(row.mockExamId)}
        retakeHref={(row) => mockHref(row._id)}
      />
      <Metrics
        values={[
          ['Lifetime mocks enrolled', totals.mocksEnrolled],
          ['Lifetime mocks attempted', totals.mocksAttempted],
        ]}
      />
      <section className={card}>
        <h3 className="font-semibold">Profile</h3>
        <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          {[
            ['Email', individual.email],
            ['Board', individual.board],
            ['Class / course', individual.course],
            ['Account status', individual.status],
            ['Joined', formatDate(individual.createdAt)],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-medium text-text-muted">{label}</dt>
              <dd className="mt-1 wrap-anywhere text-sm">{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className={card}>
        <h3 className="font-semibold">Recent enrolments and first attempts</h3>
        {activity.length ? (
          <ol className={paperGrid}>
            {activity.map(({ mockExamId, type, title, thumbnailUrl, at }) => (
              <li key={mockExamId + ':' + type} className="min-w-0">
                <PaperCard
                  title={title}
                  thumbnailUrl={thumbnailUrl}
                  to={'/individuals/' + individual._id + '/mocks/' + mockExamId}
                  heading="h4"
                >
                  <p className="text-xs text-text-muted">
                    {type === 'enrolled' ? 'Enrolled' : 'First attempt'} ·{' '}
                    <time dateTime={at}>{formatDate(at)}</time>
                  </p>
                </PaperCard>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-text-muted">No mock enrolments or attempts yet.</p>
        )}
      </section>
    </section>
  );
}

function usePlatformAnalytics(view, id) {
  return useQuery({
    queryKey: ['platform-analytics', view, id],
    queryFn: async () =>
      (
        await platformApi.get('/analytics/dashboard', {
          query: { view, id },
        })
      ).data,
  });
}

export function IndividualMockDetail({ id, mockExamId }) {
  const [currentPage, setCurrentPage] = useState(1);
  const query = useQuery({
    queryKey: ['platform-analytics', 'individuals', id, mockExamId, currentPage],
    queryFn: async () =>
      (
        await platformApi.get('/analytics/dashboard', {
          query: { view: 'individuals', id, mockExamId, page: currentPage },
        })
      ).data,
    refetchInterval: ({ state }) => (state.data?.attempt?.status === 'submitted' ? 4000 : false),
  });
  useBreadcrumbTitle(query.data?.title, query.data?.learnerName);
  return (
    <PlatformAnalyticsResult query={query}>
      {({ learnerName, title, enrolledAt, attempt, result, total }) =>
        attempt ? (
          <AttemptResultView
            status={attempt}
            resultQuery={{ data: result }}
            learnerName={learnerName}
          >
            {total > 1 && (
              <nav
                aria-label="Mock attempts"
                className="flex flex-wrap items-center justify-center gap-3"
              >
                <button
                  className={button('secondary', 'sm')}
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                >
                  Previous attempt
                </button>
                <span>
                  Attempt {currentPage} of {total}
                </span>
                <button
                  className={button('secondary', 'sm')}
                  disabled={currentPage >= total}
                  onClick={() => setCurrentPage(currentPage + 1)}
                >
                  Next attempt
                </button>
              </nav>
            )}
          </AttemptResultView>
        ) : (
          <div className={page + ' mx-auto max-w-3xl'}>
            <h1 className={pageTitle}>{title}</h1>
            <section className={card}>
              <h2 className="font-semibold">{learnerName}</h2>
              {enrolledAt && <p>Enrolled {formatDate(enrolledAt)}</p>}
              <p>This learner has not started this mock yet.</p>
            </section>
          </div>
        )
      }
    </PlatformAnalyticsResult>
  );
}

function PlatformAnalyticsResult({ query, children }) {
  if (query.isPending) return <FullPageState loading title="Loading analytics" />;
  if (query.isError) {
    return (
      <ErrorNotice error={query.error} title="Could not load analytics" onRetry={query.refetch} />
    );
  }
  return children(query.data);
}

export function PlatformOverview() {
  const query = usePlatformAnalytics('overview');
  return (
    <PlatformAnalyticsResult query={query}>
      {(data) => <PlatformOverviewContent {...data} />}
    </PlatformAnalyticsResult>
  );
}

export function PlatformMockResults({ id, days }) {
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const query = useQuery({
    queryKey: ['platform-analytics', 'mock-results', id, days, currentPage, limit],
    queryFn: async () =>
      (
        await platformApi.get('/analytics/dashboard', {
          query: { view: 'mock-results', id, days, page: currentPage, limit },
        })
      ).data,
  });
  useBreadcrumbTitle(query.data?.exam.title);
  return (
    <PlatformAnalyticsResult query={query}>
      {({ exam, items, subjects, total }) => (
        <div className={page}>
          <header>
            <h1 className={pageTitle}>{exam.title}</h1>
            <p className="mt-1 text-sm text-text-muted">
              Latest attempt per learner enrolled in the last {days} days.
            </p>
          </header>
          <SubjectResults
            subjects={subjects}
            items={items}
            pagination={
              total > 0 && (
                <Pagination
                  page={currentPage}
                  totalPages={Math.ceil(total / limit)}
                  pageSize={limit}
                  onChange={setCurrentPage}
                  onPageSizeChange={(size) => {
                    setLimit(size);
                    setCurrentPage(1);
                  }}
                />
              )
            }
          />
        </div>
      )}
    </PlatformAnalyticsResult>
  );
}

function PlatformIndividualAnalytics({ id }) {
  const { dates, page: currentPage, limit, onDatesChange, pagination } =
    useIndividualAnalyticsFilters();
  const query = useQuery({
    queryKey: ['platform-analytics', 'individuals', id, dates, currentPage, limit],
    queryFn: async () =>
      (
        await platformApi.get('/analytics/dashboard', {
          query: { view: 'individuals', id, ...dates, page: currentPage, limit },
        })
      ).data,
    placeholderData: (previous) => (previous?.individual?._id === id ? previous : undefined),
  });
  useBreadcrumbTitle(query.data?.individual.fullName);

  if (!query.data) {
    return <PlatformAnalyticsResult query={query}>{() => null}</PlatformAnalyticsResult>;
  }

  return (
    <div className="grid gap-4" aria-busy={query.isFetching}>
      <ErrorNotice error={query.error} title="Could not load analytics" onRetry={query.refetch} />
      <PlatformIndividualDetail
        {...query.data}
        dates={dates}
        onDatesChange={onDatesChange}
        pagination={pagination(query.data.performance.summary.started)}
      />
    </div>
  );
}

function PlatformOrganisationAnalytics({ id }) {
  const query = usePlatformAnalytics('organisations', id);
  useBreadcrumbTitle(query.data?.organisation.name);
  return (
    <PlatformAnalyticsResult query={query}>
      {(data) => <PlatformOrganisationDetail {...data} />}
    </PlatformAnalyticsResult>
  );
}

export function PlatformEntityAnalytics({ view, id }) {
  return view === 'organisations' ? (
    <PlatformOrganisationAnalytics id={id} />
  ) : (
    <PlatformIndividualAnalytics key={id} id={id} />
  );
}
