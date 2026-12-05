import { ArrowRight, ClipboardList, Clock3, PlayCircle } from 'lucide-react';
import { Link } from 'react-router';

import { useAuth } from '../../auth/AuthContext.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useMyExams } from '../../features/attempts/queries.js';
import { firstName, formatDateTime, formatDuration, greetingFor } from '../../lib/format.js';
import {
  badge,
  badgeMuted,
  button,
  card,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  strong,
} from '../../lib/ui.js';

export function StudentHomePage() {
  const { user } = useAuth();
  const { data, isPending, error, refetch } = useMyExams();
  const items = data?.items ?? [];
  const buckets = bucketExams(items);

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>
            {greetingFor()}, {firstName(user?.fullName)}
          </h1>
          <p className={pageSubtitle}>
            {user?.batch ? (
              <>
                Class <span className={strong}>{user.batch}</span> — start from Home, sit papers
                under My papers.
              </>
            ) : (
              'Your assigned papers and results live here.'
            )}
          </p>
        </div>
      </header>

      {error && <ErrorNotice error={error} title="Couldn't load your exams" onRetry={refetch} />}

      {isPending ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} label="Loading overview" />
        </div>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Open now" value={buckets.open.length} tone="green" />
            <Stat label="In progress" value={buckets.live.length} tone="blue" />
            <Stat label="Upcoming" value={buckets.upcoming.length} tone="amber" />
            <Stat label="Submitted" value={buckets.done.length} tone="violet" />
          </section>

          {buckets.live[0] && (
            <section className={`${card} gap-3 border-primary-soft-border bg-primary-soft/40`}>
              <p className="text-[12px] font-semibold tracking-wide text-primary-ink uppercase">
                Continue where you left off
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-[650]">{buckets.live[0].title}</h2>
                  <p className={`${muted} text-[13px]`}>
                    Ends {formatDateTime(buckets.live[0].attempt.serverEndAt)}
                  </p>
                </div>
                <Link
                  to={
                    (buckets.live[0].kind ?? 'exam') === 'mock_exam'
                      ? `/exam/mock/${buckets.live[0].id}`
                      : `/exam/${buckets.live[0].id}`
                  }
                  className={button('primary')}
                >
                  <PlayCircle size={16} aria-hidden="true" />
                  Resume exam
                </Link>
              </div>
            </section>
          )}

          {!buckets.live[0] && buckets.open[0] && (
            <section className={`${card} gap-3`}>
              <p className="text-[12px] font-semibold tracking-wide text-text-muted uppercase">
                Ready to start
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-[650]">{buckets.open[0].title}</h2>
                  <p className={`${muted} text-[13px]`}>
                    {buckets.open[0].kind === 'mock_exam'
                      ? 'Start any time'
                      : `Window open until ${formatDateTime(buckets.open[0].scheduleEnd)}`}{' '}
                    · {formatDuration(buckets.open[0].durationMinutes)}
                  </p>
                </div>
                <Link
                  to={
                    (buckets.open[0].kind ?? 'exam') === 'mock_exam'
                      ? `/exam/mock/${buckets.open[0].id}`
                      : `/exam/${buckets.open[0].id}`
                  }
                  className={button('primary')}
                >
                  Enter exam
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </section>
          )}

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[16px] font-[650]">Coming up</h2>
              <Link
                to="/exam/exams"
                className="text-[13px] font-semibold text-accent-text hover:underline"
              >
                View all papers
              </Link>
            </div>

            {items.length === 0 ? (
              <div className={card}>
                <EmptyState
                  icon={ClipboardList}
                  title="No exams yet"
                  description="Assigned exams and enrolled mocks appear here."
                  action={
                    <Link to="/exam/catalog" className={button('primary')}>
                      Practice &amp; apply
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {[...buckets.open, ...buckets.upcoming, ...buckets.live].slice(0, 5).map((exam) => (
                  <li key={exam.id}>
                    <Link
                      to={
                        (exam.kind ?? 'exam') === 'mock_exam'
                          ? `/exam/mock/${exam.id}`
                          : `/exam/${exam.id}`
                      }
                      className={`${card} flex-row items-center justify-between gap-3 py-3.5 transition-colors hover:border-border-hover`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{exam.title}</p>
                        <p className={`${muted} text-[12.5px]`}>
                          <Clock3 size={13} className="mr-1 inline -mt-0.5" aria-hidden="true" />
                          {exam.kind === 'mock_exam'
                            ? 'Start any time'
                            : formatDateTime(exam.scheduleStart)}
                        </p>
                      </div>
                      <PhaseChip exam={exam} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

const STAT_VALUE = {
  green: 'text-tone-green-fg',
  blue: 'text-tone-blue-fg',
  amber: 'text-tone-amber-fg',
  violet: 'text-tone-violet-fg',
};

function Stat({ label, value, tone: toneKey }) {
  return (
    <div className={`${card} gap-1 py-4`}>
      <p className="text-[12px] font-semibold tracking-wide text-text-muted uppercase">{label}</p>
      <p className={`text-2xl font-[650] tabular-nums ${STAT_VALUE[toneKey] ?? ''}`}>{value}</p>
    </div>
  );
}

function PhaseChip({ exam }) {
  const phase = phaseOf(exam);
  const labels = {
    upcoming: 'Upcoming',
    open: 'Open',
    live: 'In progress',
    done: 'Submitted',
    closed: 'Closed',
  };
  return <span className={`${badge} ${badgeMuted}`}>{labels[phase]}</span>;
}

function phaseOf(exam) {
  const now = Date.now();
  const start = new Date(exam.scheduleStart).getTime();
  const end = new Date(exam.scheduleEnd).getTime();
  const attempt = exam.attempt;
  const isMock = (exam.kind ?? 'exam') === 'mock_exam';
  if (attempt?.status === 'in_progress') return 'live';
  // Finished mocks stay open for retake; scheduled exams move to done.
  if (attempt?.status === 'graded' || attempt?.status === 'submitted') {
    return isMock && !exam.locked ? 'open' : 'done';
  }
  if (isMock) return 'open';
  if (now < start) return 'upcoming';
  if (now > end) return 'closed';
  return 'open';
}

function bucketExams(items) {
  const buckets = { open: [], live: [], upcoming: [], done: [], closed: [] };
  for (const exam of items) {
    buckets[phaseOf(exam)].push(exam);
  }
  return buckets;
}
