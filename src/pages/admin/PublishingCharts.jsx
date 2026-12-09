import { Link, useSearchParams } from 'react-router';
import { card, select } from '../../lib/ui.js';

const stages = [
  { label: 'Enrolled', color: 'bg-slate-400' },
  { label: 'Started', color: 'bg-teal-600' },
  { label: 'Submitted', color: 'bg-primary-lip' },
];
const number = (value) => value.toLocaleString();
const percent = (count, total) => Math.round((count / total) * 100);

export function ParticipationCharts({ participation }) {
  const [params, setParams] = useSearchParams();
  const days = params.get('days') === '30' ? 30 : 90;
  const { enrolled, started, submitted, papers } = participation[days];
  return (
    <section className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Mock engagement</h2>
        <label className="flex items-center gap-2 text-sm text-text-muted">
          Enrolment period
          <select
            className={select + ' w-auto!'}
            value={days}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              next.set('days', e.target.value);
              setParams(next, { replace: true });
            }}
          >
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <section className={card}>
          <h3 className="font-semibold">Platform mock participation</h3>
          {enrolled ? (
            <>
              <p className="text-sm text-text-muted">
                <strong className="text-text">
                  {number(submitted)} of {number(enrolled)}
                </strong>{' '}
                enrolments reached submission.
              </p>
              <ul className="grid gap-4">
                {stages.map(({ label, color }, i) => {
                  const count = [enrolled, started, submitted][i];
                  return (
                    <li key={label}>
                      <div className="mb-1 flex justify-between gap-2 text-sm">
                        <span>{label}</span>
                        <span className="tabular-nums">
                          {number(count)} · {percent(count, enrolled)}%
                        </span>
                      </div>
                      <div
                        className="h-2.5 overflow-hidden rounded-full bg-surface-muted"
                        aria-hidden="true"
                      >
                        <div
                          className={'h-full rounded-full ' + color}
                          style={{ width: (100 * count) / enrolled + '%' }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="text-sm text-text-muted">No platform mock enrolments in this period.</p>
          )}
        </section>
        <section className={card}>
          <h3 className="font-semibold">Participation by mock</h3>
          {papers.length ? (
            <>
              <p className="text-xs text-text-muted">Top five papers by enrolment</p>
              <ol className="grid gap-4">
                {papers.map((paper) => {
                  const counts = [
                    paper.enrolled - paper.started,
                    paper.started - paper.submitted,
                    paper.submitted,
                  ];
                  return (
                    <li key={paper.href}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <Link
                          className="min-w-0 font-medium wrap-anywhere text-primary-ink hover:underline"
                          to={paper.href}
                        >
                          {paper.title}
                        </Link>
                        <span className="shrink-0 text-xs text-text-muted">
                          {number(paper.enrolled)} enrolled
                        </span>
                      </div>
                      <div
                        className="my-1.5 flex h-2 overflow-hidden rounded-full"
                        aria-hidden="true"
                      >
                        {counts.map((count, i) => (
                          <span
                            key={stages[i].label}
                            className={stages[i].color}
                            style={{ width: (100 * count) / paper.enrolled + '%' }}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-muted">
                        {counts.map((count, i) => (
                          <span key={stages[i].label} className="inline-flex items-center gap-1">
                            <span
                              aria-hidden="true"
                              className={'size-2 rounded-full ' + stages[i].color}
                            />
                            {['Enrolled only', 'Started only', 'Submitted'][i]} {number(count)} (
                            {percent(count, paper.enrolled)}%)
                          </span>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <p className="text-sm text-text-muted">No enrolled papers to compare.</p>
          )}
        </section>
      </div>
    </section>
  );
}

export function CoverageChart({ subjects }) {
  return (
    <section className={card + ' min-w-0'}>
      <h2 className="font-semibold">Question bank coverage</h2>
      <p className="text-xs text-text-muted">
        Active topics with at least one active global question, largest gaps first.
      </p>
      {subjects.length ? (
        <ul className="grid max-h-80 gap-4 overflow-y-auto px-1 py-1">
          {subjects.map((subject) => (
            <li key={subject.href}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                <Link
                  to={subject.href}
                  className="font-medium wrap-anywhere text-primary-ink hover:underline"
                >
                  {subject.name}
                </Link>
                <span className="text-xs text-text-muted">
                  {subject.topics
                    ? `${number(subject.covered)} of ${number(subject.topics)} topics covered`
                    : 'No topics configured'}
                </span>
              </div>
              {subject.topics > 0 && (
                <div
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: (100 * subject.covered) / subject.topics + '%' }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-text-muted">No active subjects.</p>
      )}
    </section>
  );
}
