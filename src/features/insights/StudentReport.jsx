import { TopicPerformancePanel } from '../attempts/SubjectPerformance.jsx';
import { cn } from '../../lib/ui.js';
import { SERIES, TrendChart } from './charts.jsx';
import {
  BAND_HELP,
  Badge,
  BarList,
  Change,
  DataTable,
  DifficultyList,
  Empty,
  Insights,
  NameLink,
  Section,
  Stat,
  StatGrid,
  OutcomeBar,
  day,
  num,
  pct,
  shortDay,
} from './ui.jsx';

function Fact({ label, value, info }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2 text-sm first:border-t-0 first:pt-0">
      <dt className="text-text-muted">
        {label}
        {info && <span className="sr-only"> ({info})</span>}
      </dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function SubjectBreakdown({ subjects }) {
  return (
    <Section
      title="Subject strengths and weaknesses"
      description="Lowest correct response rate first."
      info={BAND_HELP}
    >
      <BarList
        empty="No graded subject results for the selected filters."
        items={[...subjects]
          .sort((a, b) => a.correctPercent - b.correctPercent)
          .map((subject) => ({
            key: subject.subjectId,
            label: subject.name,
            value: subject.correctPercent,
            band: subject.band,
            detail: `${subject.correct} of ${subject.questions} right · ${pct(subject.correctPercent)}`,
          }))}
      />
    </Section>
  );
}

export function StudentReport({ data, self = false }) {
  const { summary, answering, time } = data;
  const you = self ? 'your' : "the student's";
  const trend = data.trend.map((t) => ({
    label: shortDay(t.date),
    title: t.title,
    percent: t.percent,
    paperAverage: t.paperAverage,
  }));
  return (
    <>
      <StatGrid>
        <Stat
          label="Average score"
          value={pct(summary.average)}
          hint={
            summary.attempts
              ? `${summary.attempts} graded attempt${summary.attempts === 1 ? '' : 's'} · ${summary.papers} paper${summary.papers === 1 ? '' : 's'}`
              : 'No graded papers yet'
          }
          info="Average percentage score across every graded attempt in the selected period."
        />
        <Stat
          label="Latest score"
          value={pct(summary.latest)}
          hint={
            summary.change != null ? (
              <>
                Compared with previous paper <Change value={summary.change} />
              </>
            ) : (
              'Needs two papers to compare'
            )
          }
        />
        <Stat
          label="Latest rank"
          value={
            summary.latestRank ? `${summary.latestRank.rank} of ${summary.latestRank.of}` : '—'
          }
          hint={
            summary.latestRank
              ? `Ahead of ${pct(summary.latestRank.percentile)} · ${summary.latestRank.title}`
              : 'No ranked paper yet'
          }
          info="Rank on the first attempt of the most recent paper, compared with every other student's first attempt on the same paper."
        />
        <Stat
          label="Papers passed"
          value={summary.attempts ? `${summary.passed} of ${summary.attempts}` : '—'}
          hint={summary.passRate != null ? `${pct(summary.passRate)} pass rate` : undefined}
          tone={
            summary.passRate == null
              ? undefined
              : summary.passRate >= 70
                ? 'good'
                : summary.passRate >= 40
                  ? 'watch'
                  : 'bad'
          }
          info="A paper is passed when the score reaches that paper's pass mark. Administrators set the pass mark per paper or for the whole organisation."
        />
      </StatGrid>

      {!self && (
        <div className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <SubjectBreakdown subjects={data.subjects} />
          <TopicPerformancePanel
            key={data.student.id}
            topics={data.topicPerformance}
            title="Topics from weakest to strongest"
            description="Initially ordered by marks earned as a percentage of available marks. Expand a topic to see its subtopics."
            empty="No graded topic results for the selected filters."
          />
        </div>
      )}

      <Insights items={data.insights} />

      <Section
        title="Score over time"
        description={`Each point is one graded attempt. The dashed line is the average of all students on the same paper.`}
      >
        <TrendChart
          data={trend}
          ariaLabel="Score over time compared with paper average"
          labelFormatter={(_, payload) => payload[0]?.payload.title}
          lines={[
            { key: 'percent', name: self ? 'Your score' : 'Score', color: SERIES.primary },
            { key: 'paperAverage', name: 'Paper average', color: SERIES.compare, dashed: true },
          ]}
        />
      </Section>

      {data.summary.attempts > 0 && !data.hasQuestionData && (
        <Empty>Question-level grades are unavailable for the selected papers.</Empty>
      )}

      {data.hasQuestionData && (
        <>
          <div className={cn('grid min-w-0 gap-4', self && 'lg:grid-cols-2')}>
            {self && <SubjectBreakdown subjects={data.subjects} />}
            <Section
              title="How the answers went"
              description={`Every question across ${you} graded papers.`}
            >
              <OutcomeBar
                correct={answering.correct}
                wrong={answering.wrong}
                skipped={answering.skipped}
              />
              <dl className="grid gap-2">
                <Fact
                  label="Correct when answered"
                  value={pct(answering.accuracy)}
                  info="Correct answers divided by questions attempted, ignoring skipped ones."
                />
                <Fact label="Marks lost to negative marking" value={num(answering.penalties)} />
                <Fact
                  label="Average time per question"
                  value={
                    time.averageSecondsPerQuestion == null
                      ? '—'
                      : `${Math.round(time.averageSecondsPerQuestion)} s`
                  }
                />
                <Fact label="Share of paper time used" value={pct(time.averageTimeUsedPercent)} />
                <Fact label="Papers where time ran out" value={num(time.ranOutOfTime)} />
              </dl>
            </Section>
          </div>

          {self && (data.strengths.length > 0 || data.weaknesses.length > 0) && (
            <div className="grid gap-3 sm:grid-cols-2">
              <TopicChips title="Strongest topics" tone="good" topics={data.strengths} />
              <TopicChips title="Needs most practice" tone="bad" topics={data.weaknesses} />
            </div>
          )}
          {self && (
            <TopicPerformancePanel
              topics={data.topicPerformance}
              title="Topic and subtopic performance"
            />
          )}

          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <Section
              title="By difficulty"
              description="Questions are tagged easy, medium or hard by their author."
            >
              <DifficultyList rows={data.difficulty} />
            </Section>
            {!self && data.retakes.length > 0 && <Retakes rows={data.retakes} />}
          </div>
          {self && data.retakes.length > 0 && <Retakes rows={data.retakes} />}
        </>
      )}

      {data.missed.length > 0 && (
        <Section
          title="Missed exams"
          description="Assigned exams whose window closed without an attempt."
        >
          <ul className="grid gap-1.5 text-sm">
            {data.missed.map((m) => (
              <li
                key={m.examId}
                className="flex justify-between gap-3 border-t border-border pt-1.5 first:border-t-0 first:pt-0"
              >
                <span className="font-medium">{m.title}</span>
                <span className="text-text-muted">{day(m.date)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section
        title="Paper history"
        description="Most recent first. Rank uses the first attempt of each paper."
      >
        <PaperHistory rows={data.papers} self={self} />
      </Section>
    </>
  );
}

function TopicChips({ title, tone, topics }) {
  return (
    <div className="grid gap-2 border border-border bg-surface-muted p-3">
      <p className="text-xs font-semibold text-text-muted">{title}</p>
      {topics.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {topics.map((t) => (
            <li key={t.topicId}>
              <Badge tone={tone}>
                {t.name} · {pct(t.proficiencyPercent)}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-text-muted">Not enough data yet.</p>
      )}
    </div>
  );
}

function Retakes({ rows }) {
  return (
    <Section title="Mock retakes" description="Score on the first try compared with the best try.">
      <ul className="grid gap-2 text-sm">
        {rows.map((r) => (
          <li
            key={r.paperId}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 first:border-t-0 first:pt-0"
          >
            <span className="font-medium">{r.title}</span>
            <span className="flex items-center gap-2 text-text-muted">
              {r.attempts} tries · {pct(r.first)} → {pct(r.best)}{' '}
              <Change value={r.best - r.first} />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function PaperHistory({ rows, self }) {
  const paperLink = (row) =>
    self
      ? row.status === 'graded'
        ? '/exam/attempts/' + row.attemptId + '/done'
        : null
      : row.practice
        ? null
        : `/analytics/${row.kind}/${row.paperId}`;
  return (
    <DataTable
      label="Paper history"
      rows={rows}
      rowKey={(r) => r.attemptId}
      empty="No papers in this period."
      columns={[
        {
          key: 'title',
          label: 'Paper',
          sort: (r) => r.title,
          render: (r) => {
            const to = paperLink(r);
            return (
              <span className="grid gap-0.5">
                {to ? (
                  <NameLink to={to}>{r.title}</NameLink>
                ) : (
                  <span className="font-medium">{r.title}</span>
                )}
                <span className="text-xs text-text-muted">
                  {r.kind === 'exam' ? 'Exam' : r.practice ? 'Practice' : 'Mock'}
                  {r.attemptNumber > 1 && ` · Attempt ${r.attemptNumber}`}
                </span>
              </span>
            );
          },
        },
        { key: 'date', label: 'Date', sort: (r) => +new Date(r.date), render: (r) => day(r.date) },
        {
          key: 'percent',
          label: 'Score',
          align: 'right',
          sort: (r) => r.percent,
          render: (r) =>
            r.status === 'graded' ? (
              <span className="grid">
                <strong>{pct(r.percent)}</strong>
                <span className="text-xs text-text-muted">
                  {num(r.score)} / {num(r.maxScore)}
                </span>
              </span>
            ) : (
              <Badge>{r.status === 'in_progress' ? 'In progress' : 'Result pending'}</Badge>
            ),
        },
        {
          key: 'passed',
          label: 'Result',
          sort: (r) => (r.passed == null ? null : Number(r.passed)),
          info: 'Pass or fail against the pass mark of that paper.',
          render: (r) =>
            r.passed == null ? (
              '—'
            ) : (
              <Badge tone={r.passed ? 'good' : 'bad'}>{r.passed ? 'Pass' : 'Below pass'}</Badge>
            ),
        },
        {
          key: 'rank',
          label: 'Rank',
          align: 'right',
          sort: (r) => r.percentile,
          render: (r) => (r.rank ? `${r.rank} / ${r.of}` : '—'),
        },
        {
          key: 'vs',
          label: 'vs average',
          align: 'right',
          info: 'Difference between this score and the average of all students on the same paper.',
          sort: (r) =>
            r.paperAverage == null || r.percent == null ? null : r.percent - r.paperAverage,
          render: (r) =>
            r.paperAverage == null || r.percent == null ? (
              '—'
            ) : (
              <Change value={r.percent - r.paperAverage} />
            ),
        },
        {
          key: 'minutes',
          label: 'Time',
          align: 'right',
          sort: (r) => r.minutes,
          render: (r) =>
            r.minutes == null ? (
              '—'
            ) : (
              <span className={cn(r.finish === 'time_up' && 'text-warning')}>
                {Math.round(r.minutes)} / {r.durationMinutes ?? '—'} min
              </span>
            ),
        },
        ...(self
          ? []
          : [
              {
                key: 'warnings',
                label: 'Warnings',
                align: 'right',
                sort: (r) => r.warnings,
                info: 'Times the student left fullscreen or switched tabs.',
                render: (r) => (r.warnings ? <Badge tone="watch">{r.warnings}</Badge> : '0'),
              },
            ]),
      ]}
    />
  );
}
