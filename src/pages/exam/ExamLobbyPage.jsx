import { ClipboardList } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { SquareClock } from '../../components/SquareIcons.jsx';
import { useMyExams } from '../../features/attempts/queries.js';
import { PaperThumbnail } from '../../features/exams/PaperThumbnail.jsx';
import { ExamCardCountdown } from '../../features/exams/ExamCardCountdown.jsx';
import { formatDateTime, formatDuration } from '../../lib/format.js';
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
  paperGrid,
  strong,
} from '../../lib/ui.js';

export function ExamLobbyPage() {
  const { data, isPending, error, refetch } = useMyExams();
  const items = data?.items ?? [];

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>My papers</h1>
          <p className={pageSubtitle}>
            Papers assigned to you and mocks you enrolled in. Start when ready — answers autosave.
          </p>
        </div>
      </header>

      {error && <ErrorNotice error={error} title="Couldn't load exams" onRetry={refetch} />}

      {isPending ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} label="Loading exams" />
        </div>
      ) : items.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={ClipboardList}
            title="No exams yet"
            description="Assigned exams and enrolled mocks appear here. Browse mock practice papers in the Mock catalog."
            action={
              <Link to="/exam/catalog" className={button('primary')}>
                Mock catalog
              </Link>
            }
          />
        </div>
      ) : (
        <ul className={paperGrid}>
          {items.map((exam) => (
            <li key={exam.id} className="min-w-0">
              <ExamCard exam={exam} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ExamCard({ exam }) {
  const now = Date.now();
  const start = new Date(exam.scheduleStart).getTime();
  const end = new Date(exam.scheduleEnd).getTime();
  const attempt = exam.attempt;
  const isMock = (exam.kind ?? 'exam') === 'mock_exam';
  const finished = attempt?.status === 'graded' || attempt?.status === 'submitted';
  const phase =
    attempt?.status === 'in_progress'
      ? 'live'
      : finished && isMock && !exam.locked
        ? 'retake'
        : finished
          ? 'done'
          : isMock
            ? 'open'
            : now < start
              ? 'upcoming'
              : now > end
                ? 'closed'
                : 'open';

  const gatePath =
    (exam.kind ?? 'exam') === 'mock_exam' ? `/exam/mock/${exam.id}` : `/exam/${exam.id}`;
  const href =
    phase === 'live'
      ? gatePath
      : phase === 'done'
        ? `/exam/attempts/${attempt.attemptId}/done`
        : gatePath;

  const cta =
    phase === 'live'
      ? 'Continue'
      : phase === 'retake'
        ? 'Retake'
        : phase === 'done'
          ? 'View status'
          : phase === 'open'
            ? 'Enter'
            : phase === 'upcoming'
              ? 'Details'
              : 'View';

  return (
    <article className={`${card} h-full gap-3`}>
      <PaperThumbnail url={exam.thumbnailUrl} />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <h2 className="text-[17px] font-[650] tracking-[-0.01em] wrap-anywhere">{exam.title}</h2>
          {(exam.kind ?? 'exam') === 'mock_exam' && (
            <span className={`${badge} ${badgeMuted}`}>Mock</span>
          )}
          <PhaseBadge phase={phase} />
        </div>
        <p className={`${muted} text-[13.5px]`}>
          <SquareClock size={14} className="mr-1 inline -mt-0.5" aria-hidden="true" />
          {isMock ? (
            <>
              Available any time
              {exam.attemptCount > 0
                ? ` · ${exam.attemptCount} attempt${exam.attemptCount === 1 ? '' : 's'}`
                : ''}
            </>
          ) : (
            <>
              {formatDateTime(exam.scheduleStart)} – {formatDateTime(exam.scheduleEnd)}
            </>
          )}
          <span className="mx-1.5 text-border-strong">·</span>
          {formatDuration(exam.durationMinutes)}
          <span className="mx-1.5 text-border-strong">·</span>
          <span className={strong}>{exam.totalMarks}</span> marks
          {phase === 'retake' && attempt?.score != null ? (
            <>
              <span className="mx-1.5 text-border-strong">·</span>
              Last score {attempt.score}
              {attempt.maxScore != null ? ` / ${attempt.maxScore}` : ''}
            </>
          ) : null}
        </p>
        {!isMock && <ExamCardCountdown scheduleStart={exam.scheduleStart} scheduleEnd={exam.scheduleEnd} completed={finished} />}
      </div>
      <div className="flex flex-wrap gap-2">
        {exam.canPreview && (
          <Link to={`/exam/practice/${exam.id}/paper`} className={button('secondary')}>
            View paper
          </Link>
        )}
        <Link
          to={href}
          className={button(
            phase === 'open' || phase === 'live' || phase === 'retake' ? 'primary' : 'secondary',
          )}
        >
          {cta}
        </Link>
      </div>
    </article>
  );
}

function PhaseBadge({ phase }) {
  const labels = {
    upcoming: 'Upcoming',
    open: 'Open now',
    live: 'In progress',
    retake: 'Retake available',
    done: 'Submitted',
    closed: 'Closed',
  };
  return <span className={`${badge} ${badgeMuted}`}>{labels[phase] ?? phase}</span>;
}
