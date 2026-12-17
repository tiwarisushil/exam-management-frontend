import { Clock3, FileCheck2, History } from 'lucide-react';
import { useLoginAction } from '../individual/useLoginAction.js';
import { ExamCameraPreview } from '../../features/attempts/ExamCameraPreview.jsx';
import { requestExamFullscreen } from '../../features/attempts/useExamLockdown.js';
import { RichText } from '../../components/RichText.jsx';
import { isIndividual } from '../../config/organisation.js';
import { useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { ApiError } from '../../api/client.js';
import { SquareClock } from '../../components/SquareIcons.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import {
  useMyExams,
  useStartAttempt,
  useStartMockAttempt,
} from '../../features/attempts/queries.js';
import { EXAM_CAMERA_PREVIEW_ENABLED, EXAM_LOCKDOWN_ENABLED } from '../../config/feature-flags.js';
import { useCountdownTo } from '../../features/attempts/useExamTimer.js';
import { formatDateTime, formatDuration } from '../../lib/format.js';
import { button, card, muted, page, pageTitle, strong } from '../../lib/ui.js';

const OPENING_COUNTDOWN_MS = 30 * 60_000;

export function ExamGatePage({ kind = 'exam', preview }) {
  const params = useParams();
  const paperId = kind === 'mock_exam' ? params.mockExamId : params.examId;
  const navigate = useNavigate();
  const toast = useToast();
  const [search] = useSearchParams();
  const bundleId = kind === 'mock_exam' ? search.get('bundle') || undefined : undefined;
  const { data, isPending, error, refetch } = useMyExams(bundleId);
  const startExam = useStartAttempt();
  const startMock = useStartMockAttempt(bundleId);
  const start = kind === 'mock_exam' ? startMock : startExam;

  const exam = useMemo(
    () => (data?.items ?? []).find((item) => item.id === paperId && (item.kind ?? 'exam') === kind),
    [data, paperId, kind],
  );

  useBreadcrumbTitle(exam?.title);
  // Returning learners who already enrolled are already on the instructions screen.
  useLoginAction(Boolean(preview && exam));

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
  const accessDeniedMessage = `You don’t have access to this ${label}.`;
  const finished = attempt?.status === 'submitted' || attempt?.status === 'graded';
  const canRetake = kind === 'mock_exam' && Boolean(exam?.canRetake ?? finished);

  function enterAttempt(attemptId) {
    navigate(`/exam/attempts/${attemptId}`, {
      replace: true,
    });
  }

  async function handleStart() {
    const enteredFullscreen = EXAM_LOCKDOWN_ENABLED && (await requestExamFullscreen());
    try {
      const result = await start.mutateAsync(paperId);
      const attemptId = result.id ?? result.attemptId;
      enterAttempt(attemptId);
    } catch (caught) {
      if (enteredFullscreen) await document.exitFullscreen?.().catch(() => {});
      if (caught instanceof ApiError && (caught.status === 404 || caught.code === 'NOT_ASSIGNED')) {
        toast.error('Access unavailable', accessDeniedMessage);
        void refetch();
        return;
      }
      const message =
        caught instanceof ApiError ? caught.message : `Could not start the ${label}. Try again.`;
      toast.error('Could not start', message);
    }
  }

  async function handleResume() {
    if (!attempt?.attemptId) return;
    if (EXAM_LOCKDOWN_ENABLED) await requestExamFullscreen();
    enterAttempt(attempt.attemptId);
  }

  if (isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={28} label={`Loading ${label}`} />
      </div>
    );
  }

  if (error) {
    const title = kind === 'mock_exam' ? "Couldn't Load This Mock Exam" : "Couldn't Load This Exam";
    return <ErrorNotice error={error} title={title} onRetry={refetch} />;
  }

  if (!exam && preview) return preview;
  if (!exam) {
    return (
      <div className={card}>
        <EmptyState
          icon={SquareClock}
          title="Access Unavailable"
          description={accessDeniedMessage}
          action={
            <Link to={isIndividual ? '/exam/bundles' : '/exam/catalog'} className={button('secondary')}>
              {isIndividual ? 'Explore bundles' : 'Practice & apply'}
            </Link>
          }
        />
      </div>
    );
  }

  const cameraPreview = EXAM_CAMERA_PREVIEW_ENABLED && (
    <div className={`${card} w-full max-w-sm`}>
      <ExamCameraPreview autoStart={false} />
    </div>
  );

  if (attempt?.status === 'in_progress') {
    return (
      <div className={`${page} gap-5`}>
        <div>
          <h1 className={pageTitle}>{exam.title}</h1>
          <p className="mt-2 max-w-2xl text-text-muted">
            You have an attempt in progress. Resume returns you to the paper.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button('primary', 'lg')} onClick={handleResume}>
            Resume exam
          </button>
        </div>
        {cameraPreview}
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

      {isIndividual && kind === 'mock_exam' ? (
        <section className="ls-card ls-instructions">
          <h2>Test instructions</h2>
          <div className="ls-summary">
            <div>
              <Clock3 size={20} />
              Duration<strong>{formatDuration(exam.durationMinutes)}</strong>
            </div>
            <div>
              <FileCheck2 size={20} />
              Total marks<strong>{exam.totalMarks}</strong>
            </div>
            <div>
              <History size={20} />
              Past attempts<strong>{exam.attemptCount ?? 0}</strong>
            </div>
          </div>
          <ul>
            <li>
              The timer starts when you select{' '}
              {finished && canRetake ? 'Retake mock' : 'Start mock exam'}.
            </li>
            <li>Your answers save automatically. The test submits when time runs out.</li>
            <li>
              Each free trial includes one attempt. A purchased bundle includes unlimited retakes.
            </li>
          </ul>
        </section>
      ) : (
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
            The timer starts when you begin. Your answers autosave. The paper submits automatically
            when the timer runs out.
          </p>
        </div>
      )}

      {exam.locked && (
        <p role="status" className="text-text-muted">
          {isIndividual
            ? 'Check your academic profile or purchase the bundle to start another attempt.'
            : 'This mock is available to students in the selected batches and classes.'}
        </p>
      )}

      {finished && canRetake && !exam.locked && (
        <p className="border border-info-border bg-info-soft px-3.5 py-3 text-info-ink">
          Last attempt scored{' '}
          {attempt.score != null
            ? `${attempt.score}${attempt.maxScore != null ? ` / ${attempt.maxScore}` : ''}`
            : '—'}
          . Start again for a fresh attempt, or review the previous one.
        </p>
      )}

      {kind !== 'mock_exam' && !windowOpen && msUntilOpen != null && msUntilOpen > 0 && (
        <div className="border border-info-border bg-info-soft px-3.5 py-3 text-info-ink">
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
        <p className="border border-warning-border bg-warning-soft px-3.5 py-3 text-warning-ink">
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
      {windowOpen && !exam.locked && cameraPreview}
    </div>
  );
}

export function MockExamGatePage({ preview }) {
  return <ExamGatePage kind="mock_exam" preview={preview} />;
}
