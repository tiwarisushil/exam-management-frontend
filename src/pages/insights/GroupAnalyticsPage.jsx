import { useState } from 'react';
import { useParams } from 'react-router';

import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { CompareBars, SERIES } from '../../features/insights/charts.jsx';
import { useGroupInsights } from '../../features/insights/queries.js';
import { TopicStudentPerformance } from '../../features/insights/TopicStudentPerformance.jsx';
import {
  BAND_HELP,
  BANDS,
  Badge,
  BarList,
  Change,
  DataTable,
  DifficultyList,
  Empty,
  Insights,
  KindToggle,
  LoadingBlock,
  NameLink,
  PageHeader,
  PeriodSelect,
  Section,
  Segmented,
  Stat,
  StatGrid,
  TONES,
  num,
  pct,
  shortDay,
} from '../../features/insights/ui.jsx';
import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { cn, page } from '../../lib/ui.js';

const STATUS = {
  needs_help: { label: 'Needs help', tone: 'bad' },
  watch: { label: 'Keep an eye on', tone: 'watch' },
  on_track: { label: 'On track', tone: 'good' },
  no_data: { label: 'No papers', tone: 'muted' },
};
const PRIORITY = {
  high: { label: 'High', tone: 'bad' },
  medium: { label: 'Medium', tone: 'watch' },
  low: { label: 'Low', tone: 'good' },
  limited: { label: 'Not enough data', tone: 'muted' },
};

export const BatchAnalyticsPage = () => <GroupAnalyticsPage key={useParams().id} type="batch" />;
export const ClassAnalyticsPage = () => <GroupAnalyticsPage key={useParams().id} type="class" />;

function GroupAnalyticsPage({ type }) {
  const { id } = useParams();
  const [kind, setKind] = useState('all');
  const [days, setDays] = useState(90);
  const query = useGroupInsights(type, id, { kind, days });
  const data = query.data;
  useBreadcrumbTitle(data?.group.name);
  return (
    <div className={page + ' min-w-0'} aria-busy={query.isFetching}>
      <PageHeader
        eyebrow={type === 'batch' ? 'Batch' : 'Class / course'}
        title={data?.group.name ?? 'Group analytics'}
        subtitle={data && `${num(data.summary.members)} students · ${num(data.summary.papers)} papers in this period`}
      >
        <KindToggle value={kind} onChange={setKind} />
        <PeriodSelect value={days} onChange={setDays} />
      </PageHeader>
      <ErrorNotice error={query.error} title="Could not load analytics" onRetry={query.refetch} />
      {query.isPending && <LoadingBlock />}
      {data && <GroupReport data={data} />}
    </div>
  );
}

function GroupReport({ data }) {
  const { summary } = data;
  const gap = summary.average != null && summary.organisationAverage != null ? summary.average - summary.organisationAverage : null;
  return (
    <>
      <StatGrid>
        <Stat
          label="Average score"
          value={pct(summary.average)}
          hint={gap != null ? <>vs all students <Change value={gap} /></> : undefined}
          info="Average of each student's first attempt on every paper in this period. The comparison uses all students who sat the same papers."
        />
        <Stat
          label="Participation"
          value={pct(summary.participation)}
          hint={`${num(summary.activeStudents)} of ${num(summary.members)} students took at least one paper`}
          info="On average, the share of current students who attempted each paper."
        />
        <Stat
          label="Pass rate"
          value={pct(summary.passRate)}
          tone={summary.passRate == null ? undefined : summary.passRate >= 70 ? 'good' : summary.passRate >= 40 ? 'watch' : 'bad'}
          info="Share of attempts that reached the paper's pass mark."
        />
        <Stat
          label="Need attention"
          value={num(summary.needingHelp)}
          tone={summary.needingHelp ? 'bad' : 'good'}
          hint={`${num(summary.watch)} more to keep an eye on`}
          info="Needs help: average below the pass mark or 3+ missed exams. Keep an eye on: score fell 10+ points, missed an exam, or average below 70%."
        />
      </StatGrid>

      <Insights items={data.insights} />

      <Section title="Average score per paper" description="This group compared with all students who took the same paper.">
        <CompareBars
          data={data.trend.map((t) => ({ label: shortDay(t.date), title: `${t.title} · ${t.participants} students (${pct(t.participation)})`, average: t.average, organisationAverage: t.organisationAverage }))}
          bars={[
            { key: 'average', name: data.group.name, color: SERIES.primary },
            { key: 'organisationAverage', name: 'All students', color: SERIES.compare },
          ]}
        />
      </Section>

      {data.hasQuestionData ? (
        <Section
          title="Topics to revise"
          description={`Topics ranked by the share of students scoring below ${summary.helpThreshold}%. Only students with at least 3 questions on a topic are counted.`}
        >
          <DataTable
            label="Topics to revise"
            rows={data.topics}
            rowKey={(r) => r.topicId}
            pageSize={10}
            empty="No topic data yet."
            columns={[
              { key: 'name', label: 'Topic', sort: (r) => r.name, render: (r) => <span className="grid"><strong className="font-medium">{r.name}</strong><span className="text-xs text-text-muted">{r.subjectName}</span></span> },
              { key: 'correctPercent', label: 'Correct', align: 'right', sort: (r) => r.correctPercent, info: BAND_HELP, render: (r) => <span className="inline-flex items-center gap-2">{pct(r.correctPercent)} <Badge tone={BANDS[r.band].tone}>{BANDS[r.band].label}</Badge></span> },
              { key: 'needingHelp', label: 'Students struggling', align: 'right', sort: (r) => r.needingHelpPercent, render: (r) => (r.studentsAssessed ? `${r.needingHelp} of ${r.studentsAssessed}` : '—') },
              { key: 'priority', label: 'Priority', sort: (r) => r.needingHelpPercent, info: 'High: 40% or more of students are struggling. Medium: 20–39%. Low: under 20%.', render: (r) => <Badge tone={PRIORITY[r.priority].tone}>{PRIORITY[r.priority].label}</Badge> },
            ]}
          />
        </Section>
      ) : (
        summary.papers > 0 && <Empty>Topic details appear for papers graded after learning analytics was switched on.</Empty>
      )}

      {data.hasQuestionData && (
        <TopicStudentPerformance
          data={data.topicPerformance}
          description="Choose a topic or subtopic to see which students are strong on it and which need help. Weakest students are listed first."
        />
      )}

      <StudentsSection students={data.students} />

      {(data.topPerformers.length > 0 || data.mostImproved.length > 0) && (
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <Section title="Top performers" description="Highest average score in this period.">
            <PeopleList rows={data.topPerformers} value={(s) => pct(s.average)} />
          </Section>
          <Section title="Most improved" description="Biggest rise from the previous paper to the latest one.">
            <PeopleList rows={data.mostImproved} value={(s) => <Change value={s.change} />} />
          </Section>
        </div>
      )}

      {data.heatmap.rows.length > 0 && data.heatmap.topics.length > 0 && <Heatmap heatmap={data.heatmap} />}

      {data.hasQuestionData && (
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <Section title="Subjects" description="Share of questions answered correctly." info={BAND_HELP}>
            <BarList items={data.subjects.map((s) => ({ key: s.subjectId, label: s.name, value: s.correctPercent, band: s.band, detail: `${num(s.correct)} of ${num(s.questions)} right` }))} />
          </Section>
          <Section title="By difficulty" description="How the group handled easy, medium and hard questions.">
            <DifficultyList rows={data.difficulty} />
          </Section>
        </div>
      )}
    </>
  );
}

function PeopleList({ rows, value }) {
  if (!rows.length) return <Empty>Not enough data yet.</Empty>;
  return (
    <ol className="grid gap-2 text-sm">
      {rows.map((s, i) => (
        <li key={s.studentId} className="flex items-center justify-between gap-3 border-t border-border pt-2 first:border-t-0 first:pt-0">
          <span className="flex items-center gap-2">
            <span className="w-5 text-text-muted tabular-nums">{i + 1}.</span>
            <NameLink to={'/analytics/students/' + s.studentId}>{s.name}</NameLink>
          </span>
          <span className="font-semibold tabular-nums">{value(s)}</span>
        </li>
      ))}
    </ol>
  );
}

function StudentsSection({ students }) {
  const [filter, setFilter] = useState('all');
  const counts = Object.fromEntries(Object.keys(STATUS).map((k) => [k, students.filter((s) => s.status === k).length]));
  const rows = filter === 'all' ? students : students.filter((s) => s.status === filter);
  return (
    <Section title="Students" description="Click a column to sort. Open a student for their full report.">
      <Segmented
        label="Filter students"
        value={filter}
        onChange={setFilter}
        options={[['all', `All (${students.length})`], ...Object.entries(STATUS).map(([k, v]) => [k, `${v.label} (${counts[k]})`])]}
      />
      <DataTable
        label="Students"
        rows={rows}
        rowKey={(r) => r.studentId}
        initialSort={{ key: 'average', dir: 'desc' }}
        empty="No students in this view."
        columns={[
          { key: 'name', label: 'Student', sort: (r) => r.name, render: (r) => <span className="grid"><NameLink to={'/analytics/students/' + r.studentId}>{r.name}</NameLink>{!r.current && <span className="text-xs text-text-muted">Former member</span>}</span> },
          { key: 'papers', label: 'Papers', align: 'right', sort: (r) => r.papers },
          { key: 'average', label: 'Average', align: 'right', sort: (r) => r.average, render: (r) => pct(r.average) },
          { key: 'change', label: 'Last change', align: 'right', sort: (r) => r.change, info: 'Latest paper score minus the previous one.', render: (r) => <Change value={r.change} /> },
          { key: 'missed', label: 'Missed exams', align: 'right', sort: (r) => r.missed, render: (r) => (r.missed ? <span className="font-semibold text-danger">{r.missed}</span> : '0') },
          { key: 'weakest', label: 'Weakest topic', sort: (r) => r.weakestTopic?.correctPercent, render: (r) => (r.weakestTopic ? `${r.weakestTopic.name} (${pct(r.weakestTopic.correctPercent)})` : '—') },
          { key: 'status', label: 'Status', sort: (r) => ['needs_help', 'watch', 'on_track', 'no_data'].indexOf(r.status), render: (r) => <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge> },
        ]}
      />
    </Section>
  );
}

function Heatmap({ heatmap }) {
  return (
    <Section title="Student × topic map" description="Share of questions each student answered correctly on the most tested topics. Grey means no questions yet." info={BAND_HELP}>
      <div className="overflow-x-auto border border-border" role="region" aria-label="Student topic map" tabIndex={0}>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-40 border-b border-border bg-surface-muted px-3 py-2 text-left font-semibold text-text-muted">
                Student
              </th>
              {heatmap.topics.map((t) => (
                <th key={t.topicId} scope="col" className="min-w-24 border-b border-border bg-surface-muted px-2 py-2 text-center font-semibold text-text-muted" title={t.subjectName}>
                  {t.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {heatmap.rows.map((row) => (
              <tr key={row.studentId}>
                <th scope="row" className="sticky left-0 z-10 border-b border-border bg-surface px-3 py-1.5 text-left font-medium">
                  <NameLink to={'/analytics/students/' + row.studentId}>{row.name}</NameLink>
                </th>
                {heatmap.topics.map((t) => {
                  const cell = row.cells[t.topicId];
                  const tone = cell ? BANDS[cell.band].tone : 'muted';
                  return (
                    <td key={t.topicId} className="border-b border-border p-1 text-center">
                      <span className={cn('block border px-1 py-1.5 font-semibold tabular-nums', TONES[tone].soft)} title={cell ? `${cell.questions} questions` : 'No questions yet'}>
                        {cell ? pct(cell.correctPercent) : '—'}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
