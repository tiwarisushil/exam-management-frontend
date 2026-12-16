import { ArrowUpRight, Check, CircleAlert, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { DetailDialog } from '../../components/DetailDialog.jsx';
import { button, cn } from '../../lib/ui.js';

const stages = [
  { id: 'queued', label: 'Queued', detail: 'Waiting for a worker to pick up this request.' },
  {
    id: 'preparing',
    label: 'Preparing paper',
    detail: 'Checking the selected curriculum and paper requirements.',
  },
  {
    id: 'text',
    label: 'Writing questions',
    detail: 'Generating the complete paper, including answers and explanations.',
  },
  {
    id: 'diagrams',
    label: 'Drawing diagrams',
    detail: 'Creating illustrations for the questions that need them.',
  },
  {
    id: 'saving',
    label: 'Saving draft',
    detail: 'Saving the mock paper and its questions to the Global Question Bank.',
  },
];

function summary(data) {
  const questions = data.questionIds?.length ?? 0;
  const diagrams = data.diagramCount;
  return `${questions} ${questions === 1 ? 'question' : 'questions'} saved to the Global Question Bank${
    diagrams > 0 ? `, including ${diagrams} with ${diagrams === 1 ? 'a diagram' : 'diagrams'}` : ''
  }.`;
}

export function MockGenerationMonitor({ generation }) {
  const [open, setOpen] = useState(false);
  const [retryError, setRetryError] = useState('');
  const { request, job, busy, retry, dismiss, markReviewed } = generation;
  if (!request) return null;

  const data = job.data;
  const ready = data?.status === 'completed';
  const failed = data?.status === 'failed';
  const missing = job.error?.status === 404;
  const unavailable = missing || job.error?.status === 403;
  const needsAttention = !ready && (failed || unavailable);
  const active = !ready && !needsAttention;
  const canRetry = missing && !request.accepted;
  const stageIndex =
    data?.status === 'generating'
      ? Math.max(
          1,
          stages.findIndex(({ id }) => id === data.stage),
        )
      : 0;
  const stage = stages[stageIndex];
  const { questionTotal, diagramTotal, diagramsDone } = data?.progress ?? {};
  const diagramProgress = stage.id === 'diagrams' && diagramTotal > 0;
  let label = stage.label;
  let detail = stage.detail;
  if (ready) {
    label = 'Draft ready';
    detail = summary(data);
  } else if (failed) {
    label = 'Generation failed';
    detail = data.message;
  } else if (unavailable) {
    label = 'Needs attention';
    detail = canRetry
      ? 'The submission could not be confirmed. Retry to send the same request safely.'
      : 'This generation request is no longer available.';
  } else if (job.error) {
    label = 'Reconnecting';
    detail = 'Checking for the latest progress again.';
  } else if (busy || (!data && !request.accepted)) {
    label = 'Submitting';
    detail = 'Checking that the generation request reached the queue.';
  } else if (diagramProgress) {
    detail = `Creating diagram ${Math.min(diagramsDone + 1, diagramTotal)} of ${diagramTotal}.`;
  }

  const StatusIcon = ready ? Check : needsAttention ? CircleAlert : Sparkles;
  const visibleStages =
    ready || (diagramTotal === 0 && stage.id === 'saving')
      ? stages.filter(({ id }) => id !== 'diagrams' || (data?.diagramCount ?? diagramTotal) > 0)
      : stages;

  async function retrySubmission() {
    setRetryError('');
    try {
      await retry();
    } catch (error) {
      setRetryError(error.message || 'Could not retry the submission.');
    }
  }

  function dismissMonitor() {
    setOpen(false);
    setRetryError('');
    dismiss();
  }

  return (
    <>
      <button
        type="button"
        className="group fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex items-center gap-3 rounded-full border border-cyan-300/40 bg-linear-to-r from-[#111633] via-[#211c4e] to-[#102945] py-2 pr-4 pl-2 text-left text-white shadow-[0_8px_30px_#14144155,0_0_22px_#5a59eb35] transition-shadow hover:shadow-[0_8px_36px_#14144170,0_0_25px_#7c73ff70] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500 sm:right-6 sm:bottom-6"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span
          className="relative grid size-10 shrink-0 place-items-center rounded-full border border-white/15 bg-[#131631]"
          aria-hidden="true"
        >
          {active && (
            <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-cyan-300 border-r-indigo-400 motion-safe:animate-spin" />
          )}
          <StatusIcon size={17} className={needsAttention ? 'text-amber-300' : 'text-cyan-200'} />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-[10px] leading-none font-semibold tracking-widest text-indigo-100 uppercase">
            AI mock exam
          </span>
          <span className="text-sm leading-tight font-semibold">{label}</span>
        </span>
        <ArrowUpRight size={16} className="ml-1 text-cyan-200" aria-hidden="true" />
      </button>

      {open && (
        <DetailDialog title="Mock exam generation" onClose={() => setOpen(false)}>
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl bg-linear-to-br from-[#151833] to-[#242450] p-4 text-white"
          >
            <StatusIcon size={20} className="mt-0.5 shrink-0 text-cyan-200" aria-hidden="true" />
            <div>
              <p className="font-semibold">{label}</p>
              <p className="mt-1 text-sm text-indigo-100">{detail}</p>
              {active && questionTotal > 0 && (
                <p className="mt-2 text-xs text-indigo-100">
                  {questionTotal} {questionTotal === 1 ? 'question' : 'questions'} planned
                </p>
              )}
              {diagramProgress && active && (
                <progress
                  className="mt-3 h-1.5 w-full accent-cyan-300"
                  value={diagramsDone}
                  max={diagramTotal}
                  aria-label="Diagrams completed"
                />
              )}
            </div>
          </div>

          {!needsAttention && (
            <ol className="grid gap-2" aria-label="Generation stages">
              {visibleStages.map(({ id, label: name }) => {
                const index = stages.findIndex(({ id: stageId }) => id === stageId);
                const done = ready || index < stageIndex;
                const current = !ready && index === stageIndex;
                return (
                  <li
                    key={id}
                    aria-current={current ? 'step' : undefined}
                    className={cn('flex items-center gap-3 text-sm', current && 'font-semibold')}
                  >
                    <span
                      className={cn(
                        'grid size-6 place-items-center rounded-full border',
                        done ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-border',
                      )}
                      aria-hidden="true"
                    >
                      {done ? (
                        <Check size={14} />
                      ) : (
                        <span
                          className={cn(
                            'size-1.5 rounded-full bg-current',
                            current && 'text-indigo-600 motion-safe:animate-pulse',
                          )}
                        />
                      )}
                    </span>
                    <span>{name}</span>
                    <span className="ml-auto text-xs">
                      {done ? 'Done' : current ? 'In progress' : 'Waiting'}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          {retryError && (
            <p role="alert" className="text-sm text-danger">
              {retryError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {canRetry && (
              <button
                type="button"
                className={button('primary')}
                onClick={retrySubmission}
                disabled={busy}
              >
                Retry submission
              </button>
            )}
            {(ready || needsAttention) && (
              <button
                type="button"
                className={button('secondary')}
                onClick={dismissMonitor}
                disabled={busy}
              >
                Dismiss
              </button>
            )}
            {ready && data.mockExamId && (
              <Link
                className={button('primary')}
                to={`/mock-exams/${data.mockExamId}?tab=paper`}
                onClick={() => {
                  markReviewed();
                  setOpen(false);
                }}
              >
                Review draft
              </Link>
            )}
          </div>
        </DetailDialog>
      )}
    </>
  );
}
