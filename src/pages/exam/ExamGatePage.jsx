import { RichText } from '../../components/RichText.jsx';
import { isIndividual } from '../../config/organisation.js';
import { Clock3 } from 'lucide-react';
import { useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { ApiError } from '../../api/client.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/Toast.jsx';
import {
  useMyExams,
  useStartAttempt,
  useStartMockAttempt,
} from '../../features/attempts/queries.js';
import { requestExamFullscreen } from '../../features/attempts/useExamLockdown.js';
import { useCountdownTo } from '../../features/attempts/useExamTimer.js';
import { formatDateTime, formatDuration } from '../../lib/format.js';
import { button, card, muted, page, pageTitle, strong } from '../../lib/ui.js';

const OPENING_COUNTDOWN_MS = 30 * 60_000;

export function ExamGatePage({ kind = 'exam' }) {
  const params = useParams();
  const paperId = kind === 'mock_exam' ? params.mockExamId : params.examId;
  const navigate = useNavigate();
  const toast = useToast();
  const { data, isPending, error, refetch } = useMyExams();
  const startExam = useStartAttempt();
  const startMock = useStartMockAttempt();
  const start = kind === 'mock_exam' ? startMock : startExam;

  const exam = useMemo(
    () => (data?.items ?? []).find((item) => item.id === paperId && (item.kind ?? 'exam') === kind),
    [data, paperId, kind],
  );

  useBreadcrumbTitle(exam?.title);

  const scheduleStartMs = exam?.scheduleStart ? new Date(exam.scheduleStart).getTime() : null;
  const scheduleEndMs = exam?.scheduleEnd ? new Date(exam.scheduleEnd).getTime() : null;

  // Keep ticking before open so the Start button enables as soon as the window begins.
  const opening = useCountdownTo(exam?.scheduleStart, {
    enabled: kind !== 'mock_exam' && Boolean(exam?.scheduleStart),
  });

  const now = opening.now ?? Date.now();
  const windowOpen =
    Boolean(exam) &&
    (kind === 'mock_exam' ||
      (scheduleStartMs != null &&
        scheduleEndMs != null &&
        now >= scheduleStartMs &&
        now <= scheduleEndMs));

  const msUntilOpen = scheduleStartMs != null ? Math.max(0, scheduleStartMs - now) : null;
  const showOpeningCountdown =
    kind !== 'mock_exam' &&
    !windowOpen &&
    msUntilOpen != null &&
    msUntilOpen > 0 &&
    msUntilOpen <= OPENING_COUNTDOWN_MS;

  const attempt = exam?.attempt;
  const label = kind === 'mock_exam' ? 'mock exam' : 'exam';
  const finished = attempt?.status === 'submitted' || attempt?.status === 'graded';
  const canRetake = kind === 'mock_exam' && Boolean(exam?.canRetake ?? finished);

  async function enterAttempt(attemptId) {
    // Must run under this click — browsers block fullscreen without a user gesture.
    const fullscreenOk = await requestExamFullscreen();
    if (!fullscreenOk) {
      toast.error('Fullscreen required', 'Allow fullscreen when the browser asks, then try again.');
      return false;
    }
    navigate(`/exam/attempts/${attemptId}`, {
      replace: true,
      state: { examFullscreen: true },
    });
    return true;
  }

  async function handleStart() {
    try {
      // Fullscreen first so the click gesture is still valid, then start + navigate.
      const fullscreenOk = await requestExamFullscreen();
      if (!fullscreenOk) {
        toast.error(
          'Fullscreen required',
          'Allow fullscreen when the browser asks, then try Start again.',
        );
        return;
      }
      const result = await start.mutateAsync(paperId);
      const attemptId = result.id ?? result.attemptId;
      // Re-assert in case anything dropped it during the network call.
      await requestExamFullscreen();
      navigate(`/exam/attempts/${attemptId}`, {
        replace: true,
        state: { examFullscreen: true },
      });
    } catch (caught) {
      const message =
        caught instanceof ApiError ? caught.message : `Could not start the ${label}. Try again.`;
      toast.error('Could not start', message);
    }
  }

  async function handleResume() {
    if (!attempt?.attemptId) return;
    await enterAttempt(attempt.attemptId);
  }

  if (isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={28} label={`Loading ${label}`} />
      </div>
    );
  }

  if (error) {
    return <ErrorNotice error={error} title={`Couldn't load this ${label}`} onRetry={refetch} />;
  }

  if (!exam) {
    return (
      <div className={card}>
        <EmptyState
          icon={Clock3}
          title={kind === 'mock_exam' ? 'Mock exam not found' : 'Exam not found'}
          description={
            kind === 'mock_exam'
              ? 'Enrol in this mock exam from Browse & apply first.'
              : 'This exam is not assigned to you, or it is no longer published.'
          }
          action={
            <Link to="/exam/catalog" className={button('secondary')}>
              Practice &amp; apply
            </Link>
          }
        />
      </div>
    );
  }

  if (attempt?.status === 'in_progress') {
    return (
      <div className={`${page} gap-5`}>
        <div>
          <h1 className={pageTitle}>{exam.title}</h1>
          <p className="mt-2 max-w-2xl text-text-muted">
            You have an attempt in progress. Resume opens the paper in fullscreen.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button('primary', 'lg')} onClick={handleResume}>
            Resume exam
          </button>
        </div>
      </div>
    );
  }

  // Scheduled exams stay one-shot; mocks can retake from this gate.
  if (finished && kind !== 'mock_exam') {
    return <Navigate to={`/exam/attempts/${attempt.attemptId}/done`} replace />;
  }

  return (
    <div className={`${page} gap-5`}>
      <div>
        <h1 className={pageTitle}>{exam.title}</h1>
        {exam.description && (
          <RichText
            className="mt-2 max-w-2xl whitespace-pre-line text-text-muted"
            html={exam.description}
          />
        )}
      </div>

      <div className={`${card} gap-3`}>
        {kind === 'mock_exam' ? (
          <p className={muted}>
            Practice paper — start whenever you are ready. The timer runs for{' '}
            <span className={strong}>{formatDuration(exam.durationMinutes)}</span>. You can retake
            this mock as many times as you like.
          </p>
        ) : (
          <p className={muted}>
            Window: {formatDateTime(exam.scheduleStart)} – {formatDateTime(exam.scheduleEnd)}
          </p>
        )}
        <p className={muted}>
          Duration: <span className={strong}>{formatDuration(exam.durationMinutes)}</span>
          <span className="mx-1.5">·</span>
          Total: <span className={strong}>{exam.totalMarks}</span> marks
          {kind === 'mock_exam' && exam.attemptCount > 0 ? (
            <>
              <span className="mx-1.5">·</span>
              Attempts so far: <span className={strong}>{exam.attemptCount}</span>
            </>
          ) : null}
        </p>
        <p className="text-[13.5px] text-text-muted">
          The timer starts when you begin. The exam runs in fullscreen. Leaving fullscreen or
          switching tabs earns a warning (3 warnings auto-submit). Letting the timer hit zero also
          submits. Answers autosave; inspect shortcuts and paste are blocked.
        </p>
      </div>

      {exam.locked && (
        <p role="status" className="text-text-muted">
          {isIndividual
            ? 'Your current academic profile or plan does not give access to a new attempt.'
            : 'This mock is available to students in the selected batches and classes.'}
        </p>
      )}

      {finished && canRetake && !exam.locked && (
        <p className="rounded-md border border-info-border bg-info-soft px-3.5 py-3 text-info-ink">
          Last attempt scored{' '}
          {attempt.score != null
            ? `${attempt.score}${attempt.maxScore != null ? ` / ${attempt.maxScore}` : ''}`
            : '—'}
          . Start again for a fresh attempt, or review the previous one.
        </p>
      )}

      {kind !== 'mock_exam' && !windowOpen && msUntilOpen != null && msUntilOpen > 0 && (
        <div className="rounded-md border border-info-border bg-info-soft px-3.5 py-3 text-info-ink">
          {showOpeningCountdown ? (
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span>Opens in</span>
              <span
                className="font-mono text-[22px] font-[650] tabular-nums tracking-tight"
                aria-live="polite"
              >
                {opening.label}
              </span>
              <span className="text-[13px] opacity-80">({formatDateTime(exam.scheduleStart)})</span>
            </p>
          ) : (
            <p>This exam has not opened yet. Come back at {formatDateTime(exam.scheduleStart)}.</p>
          )}
        </div>
      )}

      {kind !== 'mock_exam' && !windowOpen && scheduleEndMs != null && now > scheduleEndMs && (
        <p className="rounded-md border border-warning-border bg-warning-soft px-3.5 py-3 text-warning-ink">
          The exam window has closed.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={button('primary', 'lg')}
          disabled={!windowOpen || exam.locked || start.isPending}
          onClick={handleStart}
        >
          {start.isPending
            ? 'Starting…'
            : finished && canRetake
              ? 'Retake mock'
              : kind === 'mock_exam'
                ? 'Start mock exam'
                : 'Start exam'}
        </button>
        {finished && attempt?.attemptId ? (
          <Link
            to={`/exam/attempts/${attempt.attemptId}/done`}
            className={button('secondary', 'lg')}
          >
            Review last attempt
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export function MockExamGatePage() {
  return <ExamGatePage kind="mock_exam" />;
}
