import { SubjectResults } from '../../features/analytics/SubjectResults.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { useLocalPagination } from '../../lib/pagination.js';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { DistributionChart } from '../../features/insights/charts.jsx';
import { usePaperInsights, useUpdatePassMark } from '../../features/insights/queries.js';
import { TopicStudentPerformance } from '../../features/insights/TopicStudentPerformance.jsx';
import {
  BAND_HELP,
  Badge,
  Bar,
  BarList,
  Change,
  DataTable,
  DifficultyList,
  Empty,
  Insights,
  LoadingBlock,
  NameLink,
  PageHeader,
  Section,
  Segmented,
  Stat,
  StatGrid,
  TopicList,
  day,
  num,
  pct,
} from '../../features/insights/ui.jsx';
import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { button, inputNarrow, page, select } from '../../lib/ui.js';

const ATTEMPTS = {
  first: ['First attempt', 'Each student’s first graded attempt.'],
  latest: ['Latest attempt', 'Each student’s most recent graded attempt.'],
  best: ['Best attempt', 'Each student’s highest percentage. Ties use the earlier attempt.'],
  all: ['All attempts', 'Each graded attempt counts separately.'],
};

const FLAGS = {
  very_hard: { label: 'Very hard', tone: 'bad', help: 'Fewer than 20% answered correctly.' },
  very_easy: { label: 'Very easy', tone: 'info', help: 'More than 90% answered correctly.' },
  check_key: { label: 'Check answer key', tone: 'bad', help: 'Students who did well on the rest of the paper got this wrong more often than weaker students. The key or wording may be wrong.' },
  often_skipped: { label: 'Often skipped', tone: 'watch', help: '40% or more of students left it blank.' },
  difficulty_mismatch: { label: 'Tag mismatch', tone: 'watch', help: 'Tagged easy but behaved hard, or the other way round.' },
};
const FINISH = {
  submitted: { label: 'Submitted', tone: 'muted' },
  time_up: { label: 'Time ran out', tone: 'watch' },
  integrity: { label: 'Stopped (warnings)', tone: 'bad' },
};
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '—');

export const ExamAnalyticsPage = () => <PaperAnalyticsPage key={useParams().id} kind="exam" />;
export const MockAnalyticsPage = () => <PaperAnalyticsPage key={useParams().id} kind="mock" />;

function PaperAnalyticsPage({ kind }) {
  const { id } = useParams();
  const { can } = useAuth();
  const [batchId, setBatchId] = useState('');
  const [attempt, setAttempt] = useState('first');
  const query = usePaperInsights(kind, id, {
    ...(batchId && { batchId }),
    ...(kind === 'mock' && { attempt }),
  });
  const data = query.data;
  useBreadcrumbTitle(data?.paper.title);
  const canOpen = kind === 'exam' ? can(PERMISSIONS.EXAM_MANAGE) : can(PERMISSIONS.MOCK_EXAM_MANAGE);
  const p = data?.paper;
  const subtitle =
    p &&
    [
      p.scheduleStart ? day(p.scheduleStart) : p.publishedAt && 'Published ' + day(p.publishedAt),
      `${p.durationMinutes} min`,
      `${num(p.totalMarks)} marks`,
      `${num(p.questionCount)} questions`,
    ]
      .filter(Boolean)
      .join(' · ');
  return (
    <div className={page + ' min-w-0'} aria-busy={query.isFetching}>
      <PageHeader eyebrow={kind === 'exam' ? 'Exam' : 'Mock'} title={p?.title ?? 'Paper analytics'} subtitle={subtitle}>
        {kind === 'mock' && (
          <label className="flex items-center gap-2 text-sm text-text-muted">
            Attempts
            <select className={select + ' h-[38px] w-auto'} value={attempt} onChange={(e) => setAttempt(e.target.value)}>
              {Object.entries(ATTEMPTS).map(([value, [label]]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        )}
        {data?.batchOptions.length > 1 && (
          <label className="flex items-center gap-2 text-sm text-text-muted">
            <span className="sr-only">Batch</span>
            <select className={select + ' h-[38px] w-auto'} value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">All batches</option>
              {data.batchOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {canOpen && p && !p.private && (
          <Link className={button('secondary')} to={(kind === 'exam' ? '/exams/' : '/mock-exams/') + id}>
            Open paper
          </Link>
        )}
      </PageHeader>
      <ErrorNotice error={query.error} title="Could not load paper analytics" onRetry={query.refetch} />
      {(query.isPending || query.isPlaceholderData) && <LoadingBlock />}
      {data && !query.isPlaceholderData && <PaperReport data={data} kind={kind} id={id} />}
    </div>
  );
}

function PaperSubjectResults({ data }) {
  const { rows, controls } = useLocalPagination(data.students, data);
  return (
    <SubjectResults
      mock={data.paper.kind === 'mock'}
      attemptDescription={ATTEMPTS[data.attemptMode][1]}
      subjects={data.subjects.map(({ subjectId, name }) => ({ id: subjectId, name }))}
      items={rows}
      pagination={data.students.length > 5 && <Pagination {...controls} />}
    />
  );
}

function PaperReport({ data, kind, id }) {
  const all = data.attemptMode === 'all';
  const { paper, summary, funnel, time, integrity } = data;
  const single = kind === 'mock' && data.students.length === 1 ? data.students[0] : null;
  return (
    <>
      <StatGrid>
        <Stat
          label="Took the paper"
          value={num(summary.students)}
          hint={single ? single.name : all ? `${num(summary.attempts)} graded attempts` : funnel.eligible != null ? `of ${num(funnel.eligible)} expected students` : 'graded students'}
          info="Distinct students with a graded attempt."
        />
        {single ? (
          <>
            <Stat
              label={'Attempt ' + single.attemptNumber + ' of ' + single.attempts}
              value={pct(single.percent)}
              hint={num(single.score) + ' / ' + num(single.maxScore) + ' marks'}
            />
            <Stat
              label="Correct answers"
              value={num(single.correct)}
              hint={num(single.wrong) + ' wrong · ' + num(single.skipped) + ' skipped'}
            />
          </>
        ) : (
          <>
            <Stat label="Average score" value={pct(summary.average)} hint={`Median ${pct(summary.median)}`} info="Median is the middle score: half the scores fall above it and half below." />
            <Stat label="Highest / lowest" value={summary.students ? `${pct(summary.highest)} / ${pct(summary.lowest)}` : '—'} hint={summary.spread != null ? `Typical spread ±${Math.round(summary.spread)} pts` : undefined} info="Spread is the standard deviation: most scores fall within this many points of the average." />
          </>
        )}
        <Stat
          label="Pass rate"
          value={pct(summary.passRate)}
          hint={`${num(summary.passed)} passed · pass mark ${paper.passPercent}%`}
          tone={summary.passRate == null ? undefined : summary.passRate >= 70 ? 'good' : summary.passRate >= 40 ? 'watch' : 'bad'}
        />
      </StatGrid>

      {data.canEditPassMark && <PassMarkEditor kind={kind} id={id} paper={paper} />}

      <Insights items={data.insights} />

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title="Score distribution" description={`Number of ${all ? 'attempts' : 'students'} in each score band. Red bands are below the pass mark.`}>
          <DistributionChart unit={all ? 'attempt' : 'student'} bands={data.distribution} passPercent={paper.passPercent} />
          {summary.students > 0 && (
            <dl className="grid grid-cols-4 gap-2 text-center text-xs">
              {[
                ['Bottom 25% below', summary.percentiles.p25],
                ['Median', summary.percentiles.p50],
                ['Top 25% above', summary.percentiles.p75],
                ['Top 10% above', summary.percentiles.p90],
              ].map(([label, value]) => (
                <div key={label} className="border border-border bg-surface-muted p-2">
                  <dt className="text-text-muted">{label}</dt>
                  <dd className="text-sm font-semibold">{pct(value)}</dd>
                </div>
              ))}
            </dl>
          )}
        </Section>
        <Participation funnel={funnel} absentees={data.absentees} mock={kind === 'mock'} />
      </div>

      {data.subjects.length > 0 && <PaperSubjectResults data={data} />}

      {data.hasQuestionData ? (
        <>
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <Section title="Subjects" description="Share of answers that were correct." info={BAND_HELP}>
              <BarList items={data.subjects.map((s) => ({ key: s.subjectId, label: s.name, value: s.correctPercent, band: s.band, detail: `${pct(s.correctPercent)} correct · ${pct(s.marksPercent)} of marks` }))} />
            </Section>
            <Section title="By difficulty" description="Easy questions should score higher than hard ones.">
              <DifficultyList rows={data.difficulty} />
            </Section>
          </div>
          <Section title="Topics" description="Weakest topics first. Expand a topic for its subtopics." info={BAND_HELP}>
            <TopicList topics={data.topics} />
          </Section>
          <TopicStudentPerformance
            data={data.topicPerformance}
            description={all ? "Each student’s scores combine all their graded attempts for the selected topic." : "Choose a topic or subtopic to see how each student scored on it in this paper. Weakest students are listed first."}
          />
          <Questions rows={data.questions} />
        </>
      ) : (
        summary.students > 0 && <Empty>Subject, topic and question details appear for attempts graded after learning analytics was switched on.</Empty>
      )}

      <Ranking attemptMode={data.attemptMode} rows={data.students} mock={kind === 'mock'} />

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Section title="Time and conduct" description={`Paper duration ${paper.durationMinutes} minutes.`}>
          <dl className="grid gap-2 text-sm">
            {[
              ['Average time taken', time.averageMinutes == null ? '—' : `${Math.round(time.averageMinutes)} min`],
              ['Median time taken', time.medianMinutes == null ? '—' : `${Math.round(time.medianMinutes)} min`],
              ['Average time per question', time.averageSecondsPerQuestion == null ? '—' : `${Math.round(time.averageSecondsPerQuestion)} s`],
              ['Submitted before time ran out', num(time.submittedEarly)],
              ['Time ran out', num(time.ranOutOfTime)],
              ['Stopped after integrity warnings', num(time.stoppedForIntegrity)],
              ['Students who left fullscreen or switched tabs', num(integrity.studentsWithWarnings)],
              ['Fullscreen exits / tab switches', `${num(integrity.fullscreenExits)} / ${num(integrity.tabSwitches)}`],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 border-t border-border pt-2 first:border-t-0 first:pt-0">
                <dt className="text-text-muted">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
        {data.batches.length > 1 ? (
          <Section title="Batches" description="Average score of each batch on this paper.">
            <BarList items={data.batches.map((b) => ({ key: b.batchId, label: b.name, value: b.average, tone: 'info', detail: `${b.students} students · ${pct(b.average)} avg · ${pct(b.passRate)} passed` }))} />
          </Section>
        ) : (
          data.retakes && (
            <Section title="Retakes" description="Retake history includes all graded attempts in the selected group.">
              <p className="text-sm">
                {num(data.retakes.students)} students retook this mock ({num(data.retakes.totalAttempts)} graded attempts in total). Average gain from first to best try:{' '}
                <Change value={data.retakes.averageImprovement} />
              </p>
            </Section>
          )
        )}
      </div>
    </>
  );
}

function PassMarkEditor({ kind, id, paper }) {
  const update = useUpdatePassMark(kind, id);
  const own = paper.passPercentSource === 'paper';
  const [value, setValue] = useState(String(paper.passPercent));
  useEffect(() => setValue(String(paper.passPercent)), [paper.passPercent]);
  const number = Number(value);
  const valid = value !== '' && number >= 0 && number <= 100;
  return (
    <form
      className="flex flex-wrap items-center gap-2 border border-border bg-surface-muted px-4 py-2.5 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) update.mutate(number);
      }}
    >
      <label className="flex items-center gap-2">
        Pass mark for this paper
        <input className={inputNarrow + ' h-8'} type="number" min={0} max={100} value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!valid} />%
      </label>
      <button type="submit" className={button('secondary', 'sm')} disabled={!valid || update.isPending || (own && number === paper.passPercent)}>
        Save
      </button>
      {own ? (
        <button type="button" className="text-sm font-medium text-primary-ink hover:underline" onClick={() => update.mutate(null)}>
          Use organisation default
        </button>
      ) : (
        <span className="text-text-muted">Currently using the organisation default.</span>
      )}
      {update.error && <span className="text-danger" role="alert">{update.error.message}</span>}
    </form>
  );
}

function Participation({ funnel, absentees, mock }) {
  const base = funnel.eligible ?? funnel.started;
  const steps = [
    funnel.eligible != null && ['Expected to take it', funnel.eligible],
    mock && funnel.enrolled != null && ['Enrolled', funnel.enrolled],
    ['Started', funnel.started],
    ['Submitted', funnel.submitted],
    ['Graded', funnel.graded],
    ['Result published', funnel.published],
  ].filter(Boolean);
  return (
    <Section title="Participation" description="How many students reached each step.">
      <ul className="grid gap-2.5">
        {steps.map(([label, value]) => (
          <li key={label} className="grid gap-1">
            <div className="flex justify-between text-sm">
              <span>{label}</span>
              <span className="font-semibold tabular-nums">{num(value)}</span>
            </div>
            <Bar value={base ? (100 * value) / base : 0} tone="info" label={`${label}: ${value}`} />
          </li>
        ))}
      </ul>
      {funnel.inProgress > 0 && <p className="text-xs text-text-muted">{funnel.inProgress} still in progress.</p>}
      {absentees.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-danger">
            {absentees.length} {absentees.length === 1 ? 'student has' : 'students have'} not attempted it
          </summary>
          <ul className="mt-2 grid max-h-64 gap-1 overflow-y-auto">
            {absentees.map((s) => (
              <li key={s.studentId} className="flex justify-between gap-2">
                <NameLink to={'/analytics/students/' + s.studentId}>{s.name}</NameLink>
                <span className="text-text-muted">{s.batch ?? ''}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}

function Questions({ rows }) {
  const [filter, setFilter] = useState('all');
  const flagged = rows.filter((q) => q.flags.length);
  const visible = filter === 'flagged' ? flagged : rows;
  return (
    <Section
      title="Question analysis"
      description="How students answered each question. Flags point to questions worth reviewing."
      actions={<Segmented label="Filter questions" value={filter} onChange={setFilter} options={[['all', `All (${rows.length})`], ['flagged', `Flagged (${flagged.length})`]]} />}
    >
      <DataTable
        label="Question analysis"
        rows={visible}
        rowKey={(q) => q.questionId}
        empty="No flagged questions."
        initialSort={{ key: 'number', dir: 'asc' }}
        columns={[
          { key: 'number', label: 'Q', align: 'right', sort: (q) => q.number },
          {
            key: 'preview',
            label: 'Question',
            render: (q) => (
              <span className="grid max-w-md gap-0.5">
                <span className="line-clamp-2">{q.preview || 'Question ' + q.number}</span>
                <span className="text-xs text-text-muted">{[q.subjectName, q.topicName].filter(Boolean).join(' · ')}</span>
              </span>
            ),
          },
          {
            key: 'difficulty',
            label: 'Difficulty',
            sort: (q) => ['easy', 'medium', 'hard'].indexOf(q.difficulty),
            render: (q) => cap(q.difficulty),
          },
          { key: 'correctPercent', label: 'Correct', align: 'right', sort: (q) => q.correctPercent, render: (q) => pct(q.correctPercent) },
          { key: 'skippedPercent', label: 'Skipped', align: 'right', sort: (q) => q.skippedPercent, render: (q) => pct(q.skippedPercent) },
          { key: 'averageSeconds', label: 'Avg time', align: 'right', sort: (q) => q.averageSeconds, render: (q) => (q.averageSeconds == null ? '—' : Math.round(q.averageSeconds) + ' s') },
          {
            key: 'wrong',
            label: 'Common wrong answer',
            info: 'The option most often picked by students who got it wrong.',
            render: (q) => (q.commonWrongAnswer ? `${q.commonWrongAnswer.option} (${pct(q.commonWrongAnswer.percent)})` : '—'),
          },
          {
            key: 'flags',
            label: 'Flags',
            sort: (q) => q.flags.length,
            render: (q) =>
              q.flags.length ? (
                <span className="flex flex-wrap gap-1">
                  {q.flags.map((f) => (
                    <span key={f} title={FLAGS[f].help}>
                      <Badge tone={FLAGS[f].tone}>{FLAGS[f].label}</Badge>
                    </span>
                  ))}
                </span>
              ) : (
                '—'
              ),
          },
        ]}
      />
    </Section>
  );
}

function Ranking({ rows, mock, attemptMode }) {
  return (
    <Section title="Student ranking" description={mock ? ATTEMPTS[attemptMode][1] : 'Ranked by score. Equal scores share a rank.'}>
      <DataTable
        label="Student ranking"
        rows={rows}
        rowKey={(r) => r.attemptId}
        initialSort={{ key: 'rank', dir: 'asc' }}
        empty="No graded attempts yet."
        columns={[
          { key: 'rank', label: 'Rank', align: 'right', sort: (r) => r.rank },
          { key: 'name', label: 'Student', sort: (r) => r.name, render: (r) => <span className="grid"><NameLink to={'/analytics/students/' + r.studentId}>{r.name}</NameLink><span className="text-xs text-text-muted">{[r.registrationNumber, r.batch, mock && `Attempt ${r.attemptNumber}`].filter(Boolean).join(' · ')}</span></span> },
          { key: 'percent', label: 'Score', align: 'right', sort: (r) => r.percent, render: (r) => <span className="grid"><strong>{pct(r.percent)}</strong><span className="text-xs text-text-muted">{num(r.score)} / {num(r.maxScore)}</span></span> },
          { key: 'percentile', label: 'Percentile', align: 'right', sort: (r) => r.percentile, info: 'Share of other scores below this one, with half credit for ties.', render: (r) => pct(r.percentile) },
          { key: 'passed', label: 'Result', sort: (r) => Number(r.passed), render: (r) => <Badge tone={r.passed ? 'good' : 'bad'}>{r.passed ? 'Pass' : 'Below pass'}</Badge> },
          { key: 'answers', label: 'Right / wrong / skipped', align: 'right', render: (r) => `${r.correct} / ${r.wrong} / ${r.skipped}` },
          { key: 'minutes', label: 'Time', align: 'right', sort: (r) => r.minutes, render: (r) => (r.minutes == null ? '—' : Math.round(r.minutes) + ' min') },
          { key: 'finish', label: 'Finished', sort: (r) => r.finish, render: (r) => <Badge tone={FINISH[r.finish].tone}>{FINISH[r.finish].label}</Badge> },
          { key: 'warnings', label: 'Warnings', align: 'right', sort: (r) => r.warnings, render: (r) => (r.warnings ? <Badge tone="watch">{r.warnings}</Badge> : '0') },
          ...(mock
            ? [{ key: 'attempts', label: 'Tries / best', align: 'right', sort: (r) => r.attempts, render: (r) => `${r.attempts} / ${pct(r.best)}` }]
            : []),
        ]}
      />
    </Section>
  );
}
