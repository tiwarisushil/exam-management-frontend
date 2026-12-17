import { ExamCameraPreview } from '../../features/attempts/ExamCameraPreview.jsx';
import { RichText } from '../../components/RichText.jsx';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Flag,
  Grid3X3,
  Info,
  PanelRightClose,
  PanelRightOpen,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useLocation, useNavigate, useParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { EXAM_CAMERA_PREVIEW_ENABLED, EXAM_LOCKDOWN_ENABLED } from '../../config/feature-flags.js';
import { isIndividual } from '../../config/organisation.js';
import { ApiError } from '../../api/client.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { ExamDialog } from './ExamDialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { AnswerWidget, QuestionMedia } from '../../features/attempts/AnswerWidgets.jsx';
import {
  useAttemptPaper,
  useRecordIntegrityWarning,
  useSubmitAttempt,
} from '../../features/attempts/queries.js';
import { useAttemptHeartbeat } from '../../features/attempts/useAttemptHeartbeat.js';
import { useAutosave } from '../../features/attempts/useAutosave.js';
import { useExamLockdown } from '../../features/attempts/useExamLockdown.js';
import { useExamTimer } from '../../features/attempts/useExamTimer.js';
import { badge, button, card, cn, muted } from '../../lib/ui.js';
import './exam-attempt.css';

const DEFAULT_WARNING_LIMIT = 3;

export function ExamAttemptPage() {
  const { attemptId } = useParams();
  const direct = useLocation().pathname.startsWith('/direct-attempts/');
  const directToken = direct ? sessionStorage.getItem(`ems.direct-attempt.${attemptId}`) : null;
  const navigate = useNavigate();
  const toast = useToast();
  const paperQuery = useAttemptPaper(attemptId, { directToken });
  const paper = paperQuery.data;
  useBreadcrumbTitle(paper?.title);

  const submit = useSubmitAttempt(attemptId, directToken);
  const recordWarning = useRecordIntegrityWarning(attemptId, directToken);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [autoSubmitting, setAutoSubmitting] = useState(false);
  const [allowNavigation, setAllowNavigation] = useState(false);
  const [lockedOut, setLockedOut] = useState(false);
  const [lockedOutReady, setLockedOutReady] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const [warningLimit, setWarningLimit] = useState(DEFAULT_WARNING_LIMIT);
  const [exitWarningOpen, setExitWarningOpen] = useState(false);
  const [lastWarningType, setLastWarningType] = useState('fullscreen_exit');
  const submittingRef = useRef(false);
  const autoSubmitStarted = useRef(false);
  const warningInFlightRef = useRef(false);
  const lockdownRef = useRef(null);

  const onStatus = useCallback(
    (status) => {
      if (lockedOut || allowNavigation) return;
      if (status?.status === 'submitted' || status?.status === 'graded') {
        setAllowNavigation(true);
        navigate(`${direct ? '/direct-attempts' : '/exam/attempts'}/${attemptId}/done`, {
          replace: true,
        });
      }
    },
    [allowNavigation, attemptId, direct, lockedOut, navigate],
  );

  const heartbeat = useAttemptHeartbeat(attemptId, {
    enabled: paper?.status === 'in_progress' && !lockedOut,
    onStatus,
    directToken,
  });

  const accessError = heartbeat.error?.code === 'PAPER_ACCESS_REVOKED' ? heartbeat.error : null;
  const inProgress = paper?.status === 'in_progress' && !accessError;

  const questions = paper?.questions ?? [];
  const sections = paper?.sections ?? [];
  const [index, setIndex] = useState(0);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showQuestions, setShowQuestions] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const previousIndex = useRef(index);
  function moveQuestion(step) {
    if (index + step < 0 || index + step >= questions.length) return;
    setIndex((currentIndex) => Math.max(0, Math.min(questions.length - 1, currentIndex + step)));
  }
  const swipes = useQuestionSwipes(() => setShowQuestions(true), moveQuestion);
  const layout = useRef(null);
  const questionPanel = useRef(null);
  const current = questions[index];

  useLayoutEffect(() => {
    const panel = questionPanel.current;
    if (panel) panel.scrollTop = 0;
    if (isIndividual && layout.current) layout.current.scrollTop = 0;
    const direction = isIndividual ? Math.sign(index - previousIndex.current) : 0;
    previousIndex.current = index;
    if (!direction || !panel || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;

    const slide = panel.animate(
      [{ transform: `translateX(${direction * 100}%)` }, { transform: 'translateX(0)' }],
      { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    return () => slide.cancel();
  }, [index]);

  useEffect(() => {
    if (!isIndividual) return;
    const compact = window.matchMedia(COMPACT_EXAM);
    const reset = () => setShowQuestions(false);
    compact.addEventListener('change', reset);
    return () => compact.removeEventListener('change', reset);
  }, []);

  const seedAnswers = useMemo(() => paper?.savedAnswers ?? [], [paper?.savedAnswers]);

  const {
    answers,
    setAnswer,
    flaggedIds,
    toggleFlag,
    saveState,
    lastSavedAt,
    flushNow,
    discardDraft,
  } = useAutosave(attemptId, {
    currentId: current?.questionId,
    initialAnswers: seedAnswers,
    enabled: inProgress,
    ready: Boolean(paper),
    directToken,
  });

  const finish = useCallback(
    async ({ auto = false, reason = 'manual' } = {}) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setAllowNavigation(true);

      const freezeForIntegrity = auto && reason === 'integrity_warnings';
      if (freezeForIntegrity) {
        setLockedOut(true);
        setExitWarningOpen(false);
      } else if (auto) {
        setAutoSubmitting(true);
      }

      try {
        // Best-effort flush — never block auto-submit if saves already timed out.
        try {
          await flushNow();
        } catch (error) {
          if (!auto) throw error;
        }
        await submit.mutateAsync({
          idempotencyKey: auto ? `auto-${reason}-${attemptId}` : `manual-${attemptId}`,
        });
        await discardDraft();

        if (freezeForIntegrity) {
          setLockedOutReady(true);
          return;
        }

        if (EXAM_LOCKDOWN_ENABLED) await lockdownRef.current?.exitFullscreen?.();
        navigate(`${direct ? '/direct-attempts' : '/exam/attempts'}/${attemptId}/done`, {
          replace: true,
        });
      } catch (caught) {
        submittingRef.current = false;
        autoSubmitStarted.current = false;
        setAllowNavigation(false);
        setAutoSubmitting(false);
        if (freezeForIntegrity) {
          setLockedOutReady(false);
        } else {
          setLockedOut(false);
        }
        const message = caught instanceof Error ? caught.message : 'Try submitting again.';
        toast.error(
          auto
            ? reason === 'integrity_warnings'
              ? 'Third warning — submit failed'
              : reason === 'fullscreen_exit'
                ? 'Left fullscreen — submit failed'
                : 'Time is up — submit failed'
            : 'Could not submit',
          message,
        );
      }
    },
    [attemptId, direct, discardDraft, flushNow, navigate, submit, toast],
  );

  const onExpire = useCallback(() => {
    if (autoSubmitStarted.current || !inProgress || lockedOut) return;
    autoSubmitStarted.current = true;
    finish({ auto: true, reason: 'timer' });
  }, [finish, inProgress, lockedOut]);

  const lockOutAfterThirdWarning = useCallback(
    async ({ alreadySubmitted = false } = {}) => {
      autoSubmitStarted.current = true;
      setAllowNavigation(true);
      setLockedOut(true);
      setExitWarningOpen(false);
      setAutoSubmitting(false);

      if (alreadySubmitted) {
        submittingRef.current = true;
        try {
          await discardDraft();
        } catch {
          // ignore
        }
        setLockedOutReady(true);
        return;
      }

      await finish({ auto: true, reason: 'integrity_warnings' });
    },
    [discardDraft, finish],
  );

  const onIntegrityViolation = useCallback(
    async (payload = {}) => {
      if (autoSubmitStarted.current || !inProgress || submittingRef.current || lockedOut) return;
      if (warningInFlightRef.current) return;
      warningInFlightRef.current = true;

      const type = payload.type === 'tab_switch' ? 'tab_switch' : 'fullscreen_exit';
      setLastWarningType(type);

      try {
        if (warningCount + 1 >= warningLimit) {
          // The last warning closes the paper on the server.
          await flushNow().catch(() => {});
        }
        const result = await recordWarning.mutateAsync({
          type,
          detail:
            type === 'tab_switch'
              ? 'Switched away from the exam tab'
              : 'Left browser fullscreen during attempt',
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
        });

        const count = result.warningCount ?? warningCount + 1;
        const limit = result.warningLimit ?? warningLimit;
        setWarningCount(count);
        setWarningLimit(limit);

        if (result.shouldSubmit || result.submitted || count >= limit) {
          await lockOutAfterThirdWarning({ alreadySubmitted: Boolean(result.submitted) });
          return;
        }

        setExitWarningOpen(true);
      } catch (caught) {
        const message =
          caught instanceof ApiError ? caught.message : 'Could not record the exit warning.';
        toast.error('Exit warning failed', message);
        setExitWarningOpen(true);
      } finally {
        warningInFlightRef.current = false;
      }
    },
    [
      flushNow,
      inProgress,
      lockOutAfterThirdWarning,
      lockedOut,
      recordWarning,
      toast,
      warningCount,
      warningLimit,
    ],
  );

  const lockdown = useExamLockdown({
    enabled: EXAM_LOCKDOWN_ENABLED && inProgress && !lockedOut && !autoSubmitting,
    onIntegrityViolation,
  });
  lockdownRef.current = lockdown;

  useEffect(() => {
    if (!paper) return;
    setWarningCount(paper.integrityWarningCount ?? 0);
    setWarningLimit(paper.integrityWarningLimit ?? DEFAULT_WARNING_LIMIT);
    if (lockedOut || allowNavigation) return;
    if (paper.status === 'submitted' || paper.status === 'graded') {
      setAllowNavigation(true);
      navigate(`${direct ? '/direct-attempts' : '/exam/attempts'}/${attemptId}/done`, {
        replace: true,
      });
    }
  }, [paper, attemptId, direct, navigate, lockedOut, allowNavigation]);

  // If the paper loads already past serverEndAt, finalize immediately.
  useEffect(() => {
    if (!inProgress || !paper?.serverEndAt || autoSubmitStarted.current || lockedOut) return;
    if (Date.now() > new Date(paper.serverEndAt).getTime()) {
      autoSubmitStarted.current = true;
      finish({ auto: true, reason: 'timer' });
    }
  }, [finish, inProgress, lockedOut, paper?.serverEndAt]);

  const timer = useExamTimer(paper?.serverEndAt, {
    onExpire,
    enabled: inProgress && !lockedOut,
  });

  const blocker = useBlocker(EXAM_LOCKDOWN_ENABLED && inProgress && !allowNavigation && !lockedOut);

  useEffect(() => {
    if (!EXAM_LOCKDOWN_ENABLED || !inProgress || lockedOut || allowNavigation) return undefined;
    function onBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [allowNavigation, inProgress, lockedOut]);

  if (paperQuery.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={28} label="Loading paper" />
      </div>
    );
  }

  if (accessError) {
    return <ErrorNotice error={accessError} title="Paper Access Revoked" />;
  }

  if (paperQuery.error) {
    return (
      <ErrorNotice
        error={paperQuery.error}
        title="Couldn't Load the Paper"
        onRetry={paperQuery.refetch}
      />
    );
  }

  if (!paper || !current) {
    return <p className={muted}>This paper has no questions.</p>;
  }

  const answeredCount = questions.filter((q) => isAnswered(answers[q.questionId])).length;
  const flaggedCount = flaggedIds.size;
  const unansweredCount = questions.length - answeredCount;
  const currentFlagged = flaggedIds.has(current.questionId);
  const sectionInstructions = sectionInstructionsFor(current, sections);
  const paperInstructions = String(paper.instructions ?? '').trim();

  const submitButton = (
    <button
      type="button"
      className={button('primary', 'sm')}
      onClick={() => setConfirmSubmit(true)}
      disabled={!inProgress || submit.isPending}
    >
      <span>Review and submit</span>
    </button>
  );
  const flagButton = (
    <button
      type="button"
      className={cn(
        button('secondary', 'sm'),
        currentFlagged && 'border-tone-amber-fg/40 text-tone-amber-fg',
      )}
      onClick={() => toggleFlag(current.questionId)}
      disabled={!inProgress || submit.isPending}
      aria-pressed={currentFlagged}
    >
      <Flag size={14} aria-hidden="true" />
      <span className="exam-flag-label">
        {currentFlagged ? 'Flagged' : isIndividual ? 'Mark for review' : 'Flag for review'}
      </span>
      {isIndividual && (
        <span className="exam-compact-label">{currentFlagged ? 'Unflag' : 'Flag'}</span>
      )}
    </button>
  );
  const currentAnswered = isAnswered(answers[current.questionId]);
  const clearButton = (
    <button
      type="button"
      className={button('secondary', 'sm')}
      onClick={() => setAnswer(current.questionId, null)}
      disabled={!currentAnswered || !inProgress || submit.isPending}
      title="Clear answer"
    >
      <X size={14} aria-hidden="true" />
      <span className="exam-clear-label">Clear answer</span>
      {isIndividual && <span className="exam-compact-label">Clear</span>}
    </button>
  );
  const navigation = (
    <div
      className={
        isIndividual
          ? 'live-exam__steps'
          : 'flex flex-wrap justify-between gap-2 border-t border-border pt-4'
      }
    >
      {isIndividual && flagButton}
      {isIndividual && clearButton}
      <button
        type="button"
        className={button('secondary')}
        disabled={index === 0}
        onClick={() => moveQuestion(-1)}
      >
        {isIndividual && <ChevronLeft className="exam-step-icon" size={18} aria-hidden="true" />}
        <span className="exam-step-label">Previous</span>
      </button>
      <button
        type="button"
        className={button('secondary')}
        disabled={index >= questions.length - 1}
        onClick={() => moveQuestion(1)}
      >
        {isIndividual && <ChevronRight className="exam-step-icon" size={18} aria-hidden="true" />}
        <span className="exam-step-label">Next</span>
      </button>
    </div>
  );

  const overlayActive =
    lockedOut ||
    lockdown.needsFullscreen ||
    (EXAM_LOCKDOWN_ENABLED && exitWarningOpen) ||
    autoSubmitting;

  return (
    <div
      className="live-exam flex w-full flex-col gap-4"
      data-fullscreen={lockdown.isFullscreen}
      {...(isIndividual && !showQuestions && !overlayActive && swipes)}
    >
      {overlayActive ? (
        <ExamLockdownOverlay
          needFullscreen={lockdown.needsFullscreen && !lockedOut}
          submitting={autoSubmitting && !lockedOut}
          lockedOut={lockedOut}
          lockedOutReady={lockedOutReady}
          warningCount={warningCount}
          warningLimit={warningLimit}
          warningType={lastWarningType}
          exitWarning={exitWarningOpen && !autoSubmitting && !lockedOut}
          onEnterFullscreen={async () => {
            const ok = await lockdown.enterFullscreen();
            if (ok) setExitWarningOpen(false);
            return ok;
          }}
          onDismissWarning={!lockdown.needsFullscreen ? () => setExitWarningOpen(false) : undefined}
          onViewSummary={() => {
            setAllowNavigation(true);
            navigate(`${direct ? '/direct-attempts' : '/exam/attempts'}/${attemptId}/done`, {
              replace: true,
            });
          }}
        />
      ) : null}

      <header className="live-exam__toolbar sticky top-14 z-30 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border bg-surface px-4 py-3 text-text sm:px-6">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight">{paper.title}</h1>
          <p className="mt-1 text-xs text-text-muted">
            <SaveLabel state={saveState} lastSavedAt={lastSavedAt} online={heartbeat.online} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {EXAM_LOCKDOWN_ENABLED && warningCount > 0 ? (
            <span
              className={cn(
                badge,
                'live-exam__warning inline-flex items-center gap-1 border-danger-border bg-danger text-[12px] font-semibold text-white',
              )}
              title={`Fullscreen exit warnings: ${warningCount} of ${warningLimit}`}
              aria-live="polite"
            >
              <AlertTriangle size={13} aria-hidden="true" />
              Warning {warningCount}/{warningLimit}
            </span>
          ) : null}
          <span
            className={cn(
              badge,
              'live-exam__timer lg:hidden font-mono text-[13px] tabular-nums',
              timer.urgent
                ? 'border-danger-border bg-danger-soft text-danger-ink'
                : 'border-border bg-surface-muted text-text',
            )}
            aria-live="polite"
          >
            <span className="live-exam__timer-label">Time left</span>
            {timer.label}
          </span>
          {isIndividual && (
            <button
              type="button"
              className={cn(button('secondary', 'sm'), 'live-exam__toggle')}
              aria-haspopup="dialog"
              onClick={() => setShowQuestions(true)}
            >
              <Grid3X3 size={17} aria-hidden />
              <span>Questions</span>
            </button>
          )}
          {(isIndividual || paperInstructions) && (
            <button
              type="button"
              className={button('secondary', 'sm')}
              aria-haspopup={isIndividual ? 'dialog' : undefined}
              title={isIndividual ? 'Instructions' : undefined}
              aria-expanded={isIndividual ? undefined : showInstructions}
              onClick={() => setShowInstructions((open) => !open)}
            >
              {isIndividual && <Info size={17} aria-hidden />}
              {isIndividual ? <span>Instructions</span> : 'Instructions'}
            </button>
          )}
          {isIndividual ? (
            <button
              type="button"
              className={cn(button('secondary', 'sm'), 'live-exam__sidebar-toggle')}
              aria-expanded={!sidebarCollapsed}
              aria-controls="exam-question-list exam-overview"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            >
              {sidebarCollapsed ? (
                <PanelRightOpen size={17} aria-hidden />
              ) : (
                <PanelRightClose size={17} aria-hidden />
              )}
              {sidebarCollapsed ? 'Show questions' : 'Hide questions'}
            </button>
          ) : (
            submitButton
          )}
        </div>
      </header>

      {isIndividual && showInstructions && !overlayActive && (
        <ExamDialog title="Test instructions" onClose={() => setShowInstructions(false)}>
          <div className="bg-primary-soft p-3 text-primary-ink">
            <p className="font-bold tabular-nums">Time left {timer.label}</p>
            <p>The timer continues while you read.</p>
          </div>
          {paperInstructions && (
            <RichText className="whitespace-pre-line" html={paperInstructions} />
          )}
          {sectionInstructions && (
            <section>
              <h3 className="font-semibold">Current section</h3>
              <p className="whitespace-pre-line">{sectionInstructions}</p>
            </section>
          )}
          <section>
            <h3 className="font-semibold">How to take the test</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Use Previous, Next or a question number to move between questions.</li>
              <li>Mark for review flags a question without changing your answer.</li>
              <li>Clear answer removes your response.</li>
              <li>Your answers save automatically.</li>
              <li>Choose Review and submit to finish early.</li>
              <li>The test submits when time runs out.</li>
              {EXAM_LOCKDOWN_ENABLED && (
                <li>Stay in fullscreen and keep this tab active to avoid warnings.</li>
              )}
            </ul>
          </section>
        </ExamDialog>
      )}

      {!isIndividual && paperInstructions && showInstructions ? (
        <section
          className={`${card} live-exam__instructions shrink-0 gap-2 border-info-border bg-info-soft/40`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold tracking-wide text-info-ink uppercase">
                Instructions
              </p>
              <RichText
                className="mt-1.5 whitespace-pre-line text-[13.5px] text-text"
                html={paperInstructions}
              />
            </div>
            <button
              type="button"
              className={button('secondary', 'sm')}
              onClick={() => setShowInstructions(false)}
            >
              Hide
            </button>
          </div>
        </section>
      ) : null}

      <div
        ref={layout}
        className="live-exam__layout grid grid-cols-[minmax(0,1fr)] gap-4"
        data-sidebar-collapsed={sidebarCollapsed || undefined}
      >
        <div className="live-exam__sidebar">
          <aside
            id="exam-overview"
            className={cn(
              'live-exam__overview order-last min-w-0 flex-col gap-5 overflow-y-auto bg-surface p-4 lg:order-none lg:flex',
              EXAM_CAMERA_PREVIEW_ENABLED && inProgress && !lockedOut && !autoSubmitting
                ? 'flex'
                : 'hidden',
            )}
            aria-label="Exam overview"
          >
            <div className="hidden border-b border-border pb-4 lg:block">
              <p className="text-xs font-medium text-text-muted">Time remaining</p>
              <p
                className={cn(
                  'mt-1 font-mono text-2xl font-semibold tabular-nums',
                  timer.urgent && 'text-danger-ink',
                )}
              >
                {timer.label}
              </p>
            </div>
            <dl className="hidden space-y-2.5 text-sm lg:block">
              {Object.entries({
                'Total questions': questions.length,
                Answered: answeredCount,
                Unanswered: unansweredCount,
                Flagged: flaggedCount,
              }).map(([label, count]) => (
                <div key={label} className="flex justify-between gap-2">
                  <dt className="text-text-muted">{label}</dt>
                  <dd className="font-medium tabular-nums">{count}</dd>
                </div>
              ))}
            </dl>
            {EXAM_CAMERA_PREVIEW_ENABLED && inProgress && !lockedOut && !autoSubmitting && (
              <ExamCameraPreview key={attemptId} />
            )}
          </aside>
          <QuestionNavigator
            questions={questions}
            sections={sections}
            index={index}
            answers={answers}
            answeredCount={answeredCount}
            flaggedIds={flaggedIds}
            key={attemptId}
            attemptId={attemptId}
            expanded={showQuestions && !overlayActive}
            timeLeft={timer.label}
            onDismiss={() => setShowQuestions(false)}
            onSelect={(position) => {
              setIndex(position);
              setShowQuestions(false);
            }}
          />
        </div>

        <article
          ref={questionPanel}
          className="live-exam__question flex min-w-0 flex-col gap-4 px-1 py-2 sm:px-2"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight sm:text-lg">
                Question {index + 1}
                <span className="ml-1.5 text-sm font-normal text-text-muted">
                  of {questions.length}
                </span>
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                {labelForType(current.type)} · {current.marks} mark{current.marks === 1 ? '' : 's'}
              </p>
            </div>
            {!isIndividual && flagButton}
          </div>

          {sectionInstructions ? (
            <p className="border border-border bg-surface-muted/50 px-3 py-2 text-[13px] text-text-muted">
              {sectionInstructions}
            </p>
          ) : null}

          <div
            className="prose-exam border border-border bg-surface px-4 py-4 text-base leading-relaxed text-text sm:px-5"
            dangerouslySetInnerHTML={{ __html: sanitizeStem(current.stem) }}
          />
          <div className="live-exam__response flex min-w-0 flex-col gap-4">
            <QuestionMedia media={current.media} optionsInImage={current.optionsInImage} />
            <AnswerWidget
              question={current}
              value={answers[current.questionId]}
              onChange={(value) => setAnswer(current.questionId, value)}
              disabled={!inProgress || submit.isPending}
            />
            {!isIndividual && currentAnswered && (
              <div className="flex justify-end">{clearButton}</div>
            )}
          </div>

          {!isIndividual && navigation}
        </article>
      </div>

      {isIndividual && (
        <footer className="live-exam__actions">
          {navigation}
          {submitButton}
        </footer>
      )}

      {isIndividual ? (
        confirmSubmit &&
        !overlayActive && (
          <ExamDialog
            title="Submit this exam?"
            busy={submit.isPending}
            onClose={() => setConfirmSubmit(false)}
            onSubmit={() => finish({ auto: false })}
          >
            <dl className="divide-y divide-border">
              <div className="flex justify-between gap-3 py-2">
                <dt>Answered</dt>
                <dd className="font-semibold tabular-nums">
                  {answeredCount} of {questions.length}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt>Unanswered</dt>
                <dd className="font-semibold tabular-nums">{unansweredCount}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt>Flagged for review</dt>
                <dd className="font-semibold tabular-nums">{flaggedCount}</dd>
              </div>
            </dl>
            <p className="flex items-start gap-2 bg-danger-soft p-3 text-danger-ink">
              <AlertTriangle className="mt-0.5 shrink-0" size={16} aria-hidden="true" />
              You cannot change answers after submitting.
            </p>
          </ExamDialog>
        )
      ) : (
        <ConfirmDialog
          open={confirmSubmit}
          title="Submit This Exam?"
          description={`You have answered ${answeredCount} of ${questions.length} questions${
            unansweredCount > 0 ? ` (${unansweredCount} unanswered)` : ''
          }${flaggedCount > 0 ? ` and flagged ${flaggedCount} for review` : ''}. You cannot change answers after submitting.`}
          confirmLabel="Submit exam"
          busy={submit.isPending}
          onCancel={() => !submit.isPending && setConfirmSubmit(false)}
          onConfirm={() => {
            setConfirmSubmit(false);
            finish({ auto: false });
          }}
        />
      )}

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave the Exam?"
        description="Your answers are autosaved, but you should stay on this page until you submit."
        confirmLabel="Leave"
        tone="danger"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </div>
  );
}

function ExamLockdownOverlay({
  needFullscreen,
  submitting = false,
  lockedOut = false,
  lockedOutReady = false,
  exitWarning = false,
  warningCount = 0,
  warningLimit = DEFAULT_WARNING_LIMIT,
  warningType = 'fullscreen_exit',
  onEnterFullscreen,
  onDismissWarning,
  onViewSummary,
}) {
  const actionRef = useRef(null);
  const remaining = Math.max(warningLimit - warningCount, 0);
  const canResumeFullscreen = needFullscreen && !submitting && !lockedOut;
  const tabSwitchWarning = exitWarning && warningType === 'tab_switch';
  const individualWarning = isIndividual && exitWarning && !submitting && !lockedOut;
  const canContinueAfterTabWarning =
    exitWarning && tabSwitchWarning && !needFullscreen && !submitting && !lockedOut;

  useEffect(() => {
    if (!canResumeFullscreen && !individualWarning) return undefined;
    actionRef.current?.focus?.();
    return undefined;
  }, [canResumeFullscreen, individualWarning, warningCount]);

  async function resumeFullscreen(event) {
    if (!canResumeFullscreen) return;
    event?.preventDefault?.();
    event?.stopPropagation?.();
    await onEnterFullscreen();
  }

  if (lockedOut) {
    return (
      <div
        className="fixed inset-0 z-100 flex items-center justify-center bg-[rgba(120,16,24,0.94)] px-5"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exam-lockout-title"
      >
        <div className="flex w-full max-w-md flex-col items-center gap-4 border border-white/20 bg-[rgba(20,8,10,0.88)] px-6 py-7 text-center text-white shadow-lg">
          <div
            className="flex size-16 items-center justify-center bg-danger text-white"
            aria-hidden="true"
          >
            <AlertTriangle size={34} />
          </div>
          <div className="space-y-2">
            <p className="text-[12px] font-semibold tracking-[0.14em] text-red-200 uppercase">
              Exam locked
            </p>
            <h2 id="exam-lockout-title" className="text-[22px] font-[650] tracking-tight">
              Warning {warningLimit}/{warningLimit}
            </h2>
            <p className="text-[14.5px] leading-relaxed text-red-50/90">
              You left the exam (fullscreen or tab switch) three times. Answers were saved and this
              attempt was submitted automatically.
            </p>
          </div>
          {lockedOutReady ? (
            <button type="button" className={button('danger')} onClick={onViewSummary}>
              View summary
            </button>
          ) : (
            <p className="text-[13px] text-red-100/80" aria-live="polite">
              Saving and submitting…
            </p>
          )}
        </div>
      </div>
    );
  }

  const title = submitting
    ? 'Submitting…'
    : exitWarning
      ? `Warning ${warningCount} of ${warningLimit}`
      : needFullscreen
        ? 'Fullscreen Required'
        : 'Close Developer Tools';

  const body = submitting
    ? 'The exam is being submitted.'
    : exitWarning
      ? tabSwitchWarning
        ? `You switched away from the exam tab. This is warning ${warningCount} of ${warningLimit}. ${remaining} warning${remaining === 1 ? '' : 's'} left before the exam is locked and submitted.${needFullscreen ? ' Click anywhere to return to fullscreen.' : ' Stay on this tab until you submit.'}`
        : `You left fullscreen. This is warning ${warningCount} of ${warningLimit}. ${remaining} warning${remaining === 1 ? '' : 's'} left before the exam is locked and submitted. Click anywhere to return to fullscreen.`
      : needFullscreen
        ? 'This exam only runs in browser fullscreen. Click anywhere (or press a key) to return — then stay in fullscreen until you submit.'
        : 'Developer tools appear to be open. Close them to continue the exam.';

  return (
    <div
      className="fixed inset-0 z-100 flex cursor-pointer items-center justify-center bg-[rgba(15,18,24,0.84)] px-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-lockdown-title"
      aria-describedby={individualWarning ? 'exam-warning-details' : undefined}
      tabIndex={-1}
      onPointerDown={canResumeFullscreen ? resumeFullscreen : undefined}
      onKeyDown={(event) => {
        if (!canResumeFullscreen) return;
        if (event.key === 'Escape' || event.key === 'Tab') return;
        resumeFullscreen(event);
      }}
    >
      <div
        className={cn(
          card,
          'w-full max-w-md cursor-default gap-3 bg-surface',
          individualWarning
            ? 'max-h-[calc(100dvh-2rem)] overflow-y-auto border-t-4 border-t-danger p-4 sm:p-6'
            : exitWarning && 'border-danger-border ring-2 ring-danger/40',
        )}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {individualWarning ? (
          <>
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <span className="grid size-10 shrink-0 place-items-center bg-danger-soft text-danger-ink">
                <AlertTriangle size={22} aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold text-danger-ink">{title}</p>
                <h2 id="exam-lockdown-title" className="text-lg font-bold">
                  {tabSwitchWarning ? 'You left the exam tab' : 'You exited fullscreen'}
                </h2>
              </div>
            </div>
            <div id="exam-warning-details" className="space-y-3 text-sm leading-relaxed">
              <p className="bg-danger-soft px-3 py-2 font-medium text-danger-ink">
                {remaining === 1 ? (
                  'The next warning will lock and submit your exam.'
                ) : (
                  <>Your exam will lock and submit after {remaining} more warnings.</>
                )}
              </p>
              <ul className="list-disc space-y-2 pl-5 marker:text-text-muted">
                {needFullscreen && <li>Select Continue exam to return to fullscreen.</li>}
                <li>Stay on the exam tab.</li>
                <li>Keep fullscreen enabled until you submit.</li>
              </ul>
            </div>
          </>
        ) : (
          <>
            {exitWarning || submitting ? (
              <div
                className="flex size-12 items-center justify-center bg-danger text-white"
                aria-hidden="true"
              >
                <AlertTriangle size={26} />
              </div>
            ) : null}
            <h2 id="exam-lockdown-title" className="text-[17px] font-[650]">
              {title}
            </h2>
            <p className={muted}>{body}</p>
          </>
        )}
        {canResumeFullscreen ? (
          <button
            ref={actionRef}
            type="button"
            className={button(exitWarning ? 'danger' : 'primary')}
            onClick={resumeFullscreen}
            onPointerDown={(event) => {
              // Keep the user gesture on the button for browsers that require it.
              event.stopPropagation();
            }}
          >
            {individualWarning ? 'Continue exam' : 'Return to fullscreen'}
          </button>
        ) : null}
        {canContinueAfterTabWarning ? (
          <button
            ref={individualWarning ? actionRef : undefined}
            type="button"
            className={button('danger')}
            onClick={() => onDismissWarning?.()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            {individualWarning ? 'Continue exam' : 'I understand — continue exam'}
          </button>
        ) : null}
      </div>
    </div>
  );
}

const COMPACT_EXAM = '(width < 768px), (height < 540px)';

function useQuestionSwipes(open, moveQuestion) {
  const start = useRef(null);

  function cancel() {
    start.current = null;
  }

  return {
    onTouchStart(event) {
      cancel();
      if (event.touches.length !== 1 || event.target.closest('dialog, input, textarea, select'))
        return;
      const { clientX, clientY, identifier } = event.touches[0];
      // Decide ownership at touch-down so an edge swipe can never turn the page.
      const edge = window.innerWidth - clientX <= 24 && window.matchMedia(COMPACT_EXAM).matches;
      if (!edge) {
        const question = event.target.closest('.live-exam__question');
        if (!question || event.target.closest('button, a, video, audio, [contenteditable]')) return;
        // Wide tables and diagrams need their own horizontal scrolling.
        for (let node = event.target; node !== question; node = node.parentElement) {
          if (
            node.scrollWidth > node.clientWidth &&
            /auto|scroll/.test(getComputedStyle(node).overflowX)
          ) {
            return;
          }
        }
      }
      start.current = { x: clientX, y: clientY, edge, identifier, time: event.timeStamp };
    },
    onTouchMove(event) {
      // Ignore delayed moves from a previous swipe during rapid navigation.
      if (
        !start.current ||
        event.timeStamp < start.current.time ||
        event.touches[0].identifier !== start.current.identifier
      )
        return;
      const { clientX, clientY } = event.touches[0];
      const left = start.current.x - clientX;
      const vertical = Math.abs(clientY - start.current.y);
      if ((start.current.edge && left < -10) || (vertical > 10 && vertical >= Math.abs(left)))
        cancel();
    },
    onTouchEnd(event) {
      if (!start.current) return;
      const { clientX, clientY } = event.changedTouches[0];
      const left = start.current.x - clientX;
      const vertical = Math.abs(clientY - start.current.y);
      const { edge } = start.current;
      cancel();
      if (Math.abs(left) < 48 || Math.abs(left) <= vertical * 1.5) return;
      if (edge) {
        if (left > 0) open();
      } else {
        moveQuestion(left > 0 ? 1 : -1);
      }
    },
    onTouchCancel: cancel,
  };
}

const navigatorColors = {
  answered: 'bg-tone-green-bg text-tone-green-fg',
  unanswered: 'text-text-muted',
  flagged: 'bg-tone-amber-bg text-tone-amber-fg',
};
const currentRing = 'ring-2 ring-primary ring-offset-1';
const navigatorKey = {
  Current: currentRing,
  Answered: navigatorColors.answered,
  Unanswered: 'ring-1 ring-inset ring-border',
  Flagged: navigatorColors.flagged,
};

const statusLabels = {
  answered: 'Answered',
  skipped: 'Not answered',
  unseen: 'Not visited',
  marked: 'Marked for review',
  reviewedAnswer: 'Answered & marked for review',
};

function QuestionNavigator({
  questions,
  sections,
  index,
  answers,
  answeredCount,
  flaggedIds,
  attemptId,
  expanded,
  timeLeft,
  onDismiss,
  onSelect,
}) {
  const visitKey = 'ems.visited.' + attemptId;
  const [visited, setVisited] = useState(() => {
    if (!isIndividual) return new Set();
    try {
      return new Set(JSON.parse(sessionStorage.getItem(visitKey) ?? '[]'));
    } catch {
      return new Set();
    }
  });
  const activeId = questions[index].questionId;
  if (isIndividual && !visited.has(activeId)) {
    setVisited(new Set(visited).add(activeId));
  }
  useEffect(() => {
    if (!isIndividual) return;
    try {
      sessionStorage.setItem(visitKey, JSON.stringify([...visited]));
    } catch {
      // Navigation still works with in-memory history when storage is unavailable.
    }
  }, [visitKey, visited]);
  const counts = Object.fromEntries(Object.keys(statusLabels).map((key) => [key, 0]));
  const drawer = useRef(null);
  const closing = useRef(null);
  useLayoutEffect(() => {
    if (!expanded) return;
    const dialog = drawer.current;
    dialog.showModal();
    return () => {
      closing.current?.cancel();
      closing.current = null;
      dialog.close();
    };
  }, [expanded]);

  function closeDrawer(done = onDismiss) {
    if (closing.current) return;
    const dialog = drawer.current;
    if (!dialog || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done();
      return;
    }
    const panel = dialog.firstElementChild;
    // Continue from the visible position, even mid-swipe or during entry.
    const offset = panel.getBoundingClientRect().left - (dialog.clientWidth - panel.offsetWidth);
    panel.style.translate = 'none';
    panel.inert = true;
    dialog.dataset.closing = 'true';
    const animation = panel.animate(
      [{ transform: `translateX(${offset}px)` }, { transform: 'translateX(100%)' }],
      { duration: 180, easing: 'ease-out', fill: 'forwards' },
    );
    closing.current = animation;
    animation.onfinish = () => {
      if (closing.current === animation) done();
    };
  }

  const scroller = useRef(null);
  useEffect(() => {
    const panel = scroller.current;
    const selected = panel?.querySelector('[aria-current="true"]');
    if (!selected) return;
    if (expanded) {
      selected.scrollIntoView({ block: 'nearest' });
      return;
    }
    const { top, bottom } = selected.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    if (top < bounds.top) panel.scrollTop += top - bounds.top - 4;
    else if (bottom > bounds.bottom) panel.scrollTop += bottom - bounds.bottom + 4;
  }, [index, expanded]);

  const groups = new Map(
    sections.map((section, position) => [
      String(section.sectionId ?? section._id ?? section.id),
      { title: section.title?.trim() || `Section ${position + 1}`, items: [] },
    ]),
  );
  const ungrouped = { title: 'Other Questions', items: [] };
  questions.forEach(({ questionId, sectionId }, position) => {
    const group = groups.get(String(sectionId)) ?? ungrouped;
    const answered = isAnswered(answers[questionId]);
    const flagged = flaggedIds.has(questionId);
    let status = visited.has(questionId) ? 'skipped' : 'unseen';
    if (answered) status = 'answered';
    if (flagged) status = answered ? 'reviewedAnswer' : 'marked';
    counts[status]++;
    group.items.push({ questionId, position, answered, flagged, status });
  });
  const visible = [...groups.values(), ungrouped].filter(({ items }) => items.length);
  const showSections = visible.length > 1;

  const navigator = (
    <nav
      id="exam-question-list"
      className="live-exam__navigator flex min-w-0 flex-col gap-3 bg-surface px-4 py-4"
      aria-label="Question navigator"
    >
      <div className="shrink-0 space-y-2 px-1">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">
            {isIndividual ? 'Choose a question' : 'Questions'}
          </h2>
          <span className="text-xs tabular-nums text-text-muted">
            {answeredCount}/{questions.length} answered
          </span>
        </div>
        <progress
          aria-label="Questions answered"
          className="live-exam__progress"
          value={answeredCount}
          max={questions.length}
        />
      </div>
      <div
        ref={scroller}
        className="live-exam__navigator-groups grid max-h-[min(36dvh,17rem)] content-start gap-4 overflow-y-auto p-1"
      >
        {visible.map(({ title, items }) => {
          const active = items.some(({ position }) => position === index);
          return (
            <section
              key={items[0].questionId}
              aria-label={showSections ? title : undefined}
              className={showSections ? 'min-w-0 border-t border-border pt-3' : 'min-w-0'}
            >
              {showSections && (
                <div className="mb-2 flex items-start justify-between gap-2">
                  <h3
                    className={cn(
                      'min-w-0 wrap-break-word text-xs font-semibold',
                      active ? 'text-primary-ink' : 'text-text',
                    )}
                  >
                    {title}
                  </h3>
                  <span className="shrink-0 text-[11px] tabular-nums text-text-muted">
                    {items.filter(({ answered }) => answered).length}/{items.length}
                    <span className="sr-only"> answered</span>
                  </span>
                </div>
              )}
              <div className="live-exam__question-numbers grid grid-cols-[repeat(auto-fill,2.75rem)] gap-1.5 sm:grid-cols-[repeat(auto-fill,2.25rem)] lg:grid-cols-[repeat(auto-fill,2rem)]">
                {items.map(({ questionId, position, answered, flagged, status }) => (
                  <NavDot
                    key={questionId}
                    status={status}
                    index={position}
                    current={position === index}
                    answered={answered}
                    flagged={flagged}
                    onClick={() => closeDrawer(() => onSelect(position))}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <ul
        className="flex shrink-0 flex-wrap gap-x-3 gap-y-1.5 border-t border-border px-1 pt-2 text-[11px] text-text-muted"
        aria-label="Question status key"
      >
        {isIndividual
          ? Object.entries(statusLabels).map(([status, label]) => (
              <li key={status}>
                <span className="exam-status" data-status={status}>
                  {counts[status]}
                </span>
                {label}
              </li>
            ))
          : Object.entries(navigatorKey).map(([status, color]) => (
              <li key={status} className="flex items-center gap-1.5">
                <span className={cn('size-3 shrink-0', color)} aria-hidden="true" />
                {status}
              </li>
            ))}
      </ul>
    </nav>
  );

  if (!expanded) return navigator;
  return (
    <dialog
      ref={drawer}
      className="exam-drawer"
      aria-label="Questions"
      onCancel={(event) => {
        event.preventDefault();
        closeDrawer();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDrawer();
      }}
    >
      <QuestionDrawerPanel onDismiss={closeDrawer}>
        <header>
          <strong>Questions</strong>
          <span className="text-xs tabular-nums">Time left {timeLeft}</span>
          <button type="button" onClick={() => closeDrawer()} aria-label="Close questions">
            <X size={20} aria-hidden />
          </button>
        </header>
        {navigator}
      </QuestionDrawerPanel>
    </dialog>
  );
}

function QuestionDrawerPanel({ children, onDismiss }) {
  const gesture = useRef(null);
  const suppressClick = useRef(false);

  function start(event) {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    suppressClick.current = false;
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      distance: 0,
    };
  }

  function move(event) {
    const swipe = gesture.current;
    if (!swipe || swipe.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = Math.abs(event.clientY - swipe.y);
    if (!suppressClick.current) {
      if (Math.max(Math.abs(dx), dy) < 10) return;
      if (dx <= dy) {
        gesture.current = null;
        return;
      }
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    swipe.distance = Math.max(0, dx);
    event.currentTarget.style.translate = swipe.distance + 'px';
  }

  function settle(event) {
    const swipe = gesture.current;
    if (!swipe || swipe.id !== event.pointerId) return;
    gesture.current = null;
    if (!suppressClick.current) return;
    const panel = event.currentTarget;
    const close = event.type === 'pointerup' && swipe.distance >= panel.offsetWidth * 0.25;
    if (close) return onDismiss();
    panel.style.translate = '0px';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    panel.animate([{ translate: swipe.distance + 'px' }, { translate: '0px' }], {
      duration: 180,
      easing: 'ease-out',
    });
  }

  return (
    <div
      className="exam-drawer__panel"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={settle}
      onPointerCancel={settle}
      onClickCapture={(event) => {
        if (suppressClick.current && event.detail) event.stopPropagation();
        suppressClick.current = false;
      }}
    >
      {children}
    </div>
  );
}

function NavDot({ status, index, current, answered, flagged, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center text-xs font-semibold tabular-nums hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:size-9 lg:size-8',
        !isIndividual &&
          navigatorColors[flagged ? 'flagged' : answered ? 'answered' : 'unanswered'],
        !isIndividual && current && currentRing,
      )}
      aria-current={current ? 'true' : undefined}
      aria-label={
        isIndividual
          ? 'Question ' + (index + 1) + ', ' + statusLabels[status]
          : 'Question ' +
            (index + 1) +
            ', ' +
            (answered ? 'answered' : 'unanswered') +
            (flagged ? ', flagged for review' : '')
      }
    >
      {isIndividual ? (
        <span className="exam-status" data-status={status}>
          {index + 1}
        </span>
      ) : (
        index + 1
      )}
    </button>
  );
}

function SaveLabel({ state, lastSavedAt, online }) {
  if (!online || state === 'offline') return <span>Offline — draft on this device</span>;
  if (state === 'saving') return <span>Saving…</span>;
  if (state === 'error') return <span>Save failed — retrying</span>;
  if (state === 'saved' && lastSavedAt) return <span>Saved</span>;
  return <span>Ready</span>;
}

function isAnswered(value) {
  if (value === null || value === undefined || value === '') return false;
  if (Array.isArray(value) && value.length === 0) return false;
  return true;
}

function sectionInstructionsFor(question, sections) {
  if (!question?.sectionId || !sections?.length) return '';
  const section = sections.find(
    (entry) => String(entry.sectionId ?? entry._id ?? entry.id) === String(question.sectionId),
  );
  return String(section?.instructions ?? '').trim();
}

function labelForType(type) {
  return (
    {
      true_false: 'True / false',
      mcq_single: 'Single choice',
      mcq_multi: 'Multi correct',
      fill_blank: 'Fill blank',
    }[type] ?? type
  );
}

/** Strip script tags from teacher HTML stems; backend should also sanitize on write. */
function sanitizeStem(html = '') {
  return String(html)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '');
}
