import { RichText } from '../../components/RichText.jsx';
import { AlertTriangle, Flag } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { ApiError } from '../../api/client.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/Toast.jsx';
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
import { badge, badgeMuted, button, card, cn, muted, page, strong } from '../../lib/ui.js';
import './exam-attempt.css';

const DEFAULT_WARNING_LIMIT = 3;

export function ExamAttemptPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const paperQuery = useAttemptPaper(attemptId);
  const paper = paperQuery.data;
  useBreadcrumbTitle(paper?.title);

  const inProgress = paper?.status === 'in_progress';
  const submit = useSubmitAttempt(attemptId);
  const recordWarning = useRecordIntegrityWarning(attemptId);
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

  const questions = paper?.questions ?? [];
  const sections = paper?.sections ?? [];
  const [index, setIndex] = useState(0);
  const [showInstructions, setShowInstructions] = useState(true);
  const current = questions[index];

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
    initialAnswers: seedAnswers,
    enabled: inProgress,
    ready: Boolean(paper),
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

        await lockdownRef.current?.exitFullscreen?.();
        navigate(`/exam/attempts/${attemptId}/done`, { replace: true });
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
    [attemptId, discardDraft, flushNow, navigate, submit, toast],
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
    enabled: inProgress && !lockedOut && !autoSubmitting,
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
      navigate(`/exam/attempts/${attemptId}/done`, { replace: true });
    }
  }, [paper, attemptId, navigate, lockedOut, allowNavigation]);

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

  const onStatus = useCallback(
    (status) => {
      if (lockedOut || allowNavigation) return;
      if (status?.status === 'submitted' || status?.status === 'graded') {
        setAllowNavigation(true);
        navigate(`/exam/attempts/${attemptId}/done`, { replace: true });
      }
    },
    [allowNavigation, attemptId, lockedOut, navigate],
  );

  const heartbeat = useAttemptHeartbeat(attemptId, {
    enabled: inProgress && !lockedOut,
    onStatus,
  });

  const blocker = useBlocker(inProgress && !allowNavigation && !lockedOut);

  useEffect(() => {
    if (!inProgress || lockedOut || allowNavigation) return undefined;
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

  if (paperQuery.error) {
    return (
      <ErrorNotice
        error={paperQuery.error}
        title="Couldn't load the paper"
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

  return (
    <div className={cn(page, 'live-exam gap-4')}>
      {lockedOut ||
      exitWarningOpen ||
      (inProgress && (lockdown.needsFullscreen || lockdown.devtoolsSuspected || autoSubmitting)) ? (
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
            navigate(`/exam/attempts/${attemptId}/done`, { replace: true });
          }}
        />
      ) : null}

      <header
        className={`${card} live-exam__toolbar sticky top-14 z-30 gap-3 py-3 sm:flex-row sm:items-center sm:justify-between`}
      >
        <div className="min-w-0">
          <h1 className="truncate text-[16px] font-[650]">{paper.title}</h1>
          <p className={`${muted} text-[12.5px]`}>
            Question {index + 1} of {questions.length}
            <span className="mx-1.5">·</span>
            {answeredCount} answered
            {flaggedCount > 0 ? (
              <>
                <span className="mx-1.5">·</span>
                {flaggedCount} flagged
              </>
            ) : null}
            <span className="mx-1.5">·</span>
            <SaveLabel state={saveState} lastSavedAt={lastSavedAt} online={heartbeat.online} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {warningCount > 0 ? (
            <span
              className={cn(
                badge,
                'inline-flex items-center gap-1 border-danger-border bg-danger text-[12px] font-semibold text-white',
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
              'live-exam__timer font-mono text-[13px] tabular-nums',
              timer.urgent ? 'border-danger-border bg-danger-soft text-danger-ink' : badgeMuted,
            )}
            aria-live="polite"
          >
            <span className="live-exam__timer-label">Time left</span>
            {timer.label}
          </span>
          <button
            type="button"
            className={button('primary', 'sm')}
            onClick={() => setConfirmSubmit(true)}
            disabled={!inProgress || submit.isPending}
          >
            Submit
          </button>
        </div>
      </header>

      {paperInstructions && showInstructions ? (
        <section className={`${card} gap-2 border-info-border bg-info-soft/40`}>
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

      {!showInstructions && paperInstructions ? (
        <button
          type="button"
          className="self-start text-[13px] font-semibold text-accent-text hover:underline"
          onClick={() => setShowInstructions(true)}
        >
          Show instructions
        </button>
      ) : null}

      <div className="live-exam__layout grid grid-cols-[minmax(0,1fr)] gap-4 sm:max-lg:landscape:grid-cols-[9rem_minmax(0,1fr)] lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav
          className={`${card} live-exam__navigator h-fit min-w-0 gap-2 p-3`}
          aria-label="Question navigator"
        >
          <p className="live-exam__navigator-title">Questions</p>
          {sections.length > 0 ? (
            sections.map((section) => {
              const sectionKey = String(section.sectionId ?? section._id ?? section.id);
              const sectionQuestions = questions.filter((q) => String(q.sectionId) === sectionKey);
              if (sectionQuestions.length === 0) return null;
              return (
                <div key={sectionKey || section.title} className="flex flex-col gap-1.5">
                  <p className="px-1 text-[11px] font-semibold tracking-wide text-text-muted uppercase">
                    {section.title}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {sectionQuestions.map((q) => {
                      const qi = questions.findIndex((row) => row.questionId === q.questionId);
                      return (
                        <NavDot
                          key={q.questionId}
                          index={qi}
                          current={qi === index}
                          answered={isAnswered(answers[q.questionId])}
                          flagged={flaggedIds.has(q.questionId)}
                          onClick={() => setIndex(qi)}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex flex-wrap gap-1">
              {questions.map((q, qi) => (
                <NavDot
                  key={q.questionId}
                  index={qi}
                  current={qi === index}
                  answered={isAnswered(answers[q.questionId])}
                  flagged={flaggedIds.has(q.questionId)}
                  onClick={() => setIndex(qi)}
                />
              ))}
            </div>
          )}
          <p className={`${muted} px-1 pt-1 text-[11px]`}>
            Green = answered · Amber ring = flagged for review
          </p>
        </nav>

        <article className={`${card} live-exam__question min-w-0 gap-4`}>
          <div className="flex items-start justify-between gap-3">
            <p className={`${muted} text-[12.5px]`}>
              <span className={strong}>Q{index + 1}</span>
              <span className="mx-1.5">·</span>
              {labelForType(current.type)}
              <span className="mx-1.5">·</span>
              {current.marks} mark{current.marks === 1 ? '' : 's'}
            </p>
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
              {currentFlagged ? 'Flagged' : 'Flag for review'}
            </button>
          </div>

          {sectionInstructions ? (
            <p className="rounded-md border border-border bg-surface-muted/50 px-3 py-2 text-[13px] text-text-muted">
              {sectionInstructions}
            </p>
          ) : null}

          <div
            className="prose-exam text-[15px] leading-relaxed text-text"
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
          </div>

          <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
            <button
              type="button"
              className={button('secondary')}
              disabled={index === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              className={button('secondary')}
              disabled={index >= questions.length - 1}
              onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
            >
              Next
            </button>
          </div>
        </article>
      </div>

      <ConfirmDialog
        open={confirmSubmit}
        title="Submit this exam?"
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

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave the exam?"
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
  const canContinueAfterTabWarning =
    exitWarning && tabSwitchWarning && !needFullscreen && !submitting && !lockedOut;

  useEffect(() => {
    if (!canResumeFullscreen) return undefined;
    actionRef.current?.focus?.();
    return undefined;
  }, [canResumeFullscreen, warningCount]);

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
        <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-lg border border-white/20 bg-[rgba(20,8,10,0.88)] px-6 py-7 text-center text-white shadow-lg">
          <div
            className="flex size-16 items-center justify-center rounded-full bg-danger text-white"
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
        ? 'Fullscreen required'
        : 'Close developer tools';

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
          exitWarning && 'border-danger-border ring-2 ring-danger/40',
        )}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {exitWarning || submitting ? (
          <div
            className="flex size-12 items-center justify-center rounded-md bg-danger text-white"
            aria-hidden="true"
          >
            <AlertTriangle size={26} />
          </div>
        ) : null}
        <h2 id="exam-lockdown-title" className="text-[17px] font-[650]">
          {title}
        </h2>
        <p className={muted}>{body}</p>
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
            Return to fullscreen
          </button>
        ) : null}
        {canContinueAfterTabWarning ? (
          <button
            type="button"
            className={button('danger')}
            onClick={() => onDismissWarning?.()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            I understand — continue exam
          </button>
        ) : null}
      </div>
    </div>
  );
}

function NavDot({ index, current, answered, flagged, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-sm border text-[12px] font-semibold tabular-nums lg:size-8',
        current
          ? 'border-primary bg-primary text-on-primary'
          : answered
            ? 'border-tone-green-fg/30 bg-tone-green-bg text-tone-green-fg'
            : 'border-border bg-surface text-text-muted hover:bg-surface-muted',
        flagged && !current && 'ring-2 ring-tone-amber-fg/70 ring-offset-1 ring-offset-surface',
      )}
      aria-current={current ? 'true' : undefined}
      aria-label={`Question ${index + 1}${answered ? ', answered' : ''}${flagged ? ', flagged' : ''}`}
    >
      {index + 1}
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
