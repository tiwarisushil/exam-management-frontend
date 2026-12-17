import { TrialOffer } from '../individual/BundlePages.jsx';
import { Link, useLocation, useParams } from 'react-router';

import { SquareClock } from '../../components/SquareIcons.jsx';
import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { RichText } from '../../components/RichText.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { QuestionMedia } from '../../features/attempts/AnswerWidgets.jsx';
import {
  SubjectPerformancePanel,
  TopicPerformancePanel,
} from '../../features/attempts/SubjectPerformance.jsx';
import { useAttemptResult, useAttemptStatus } from '../../features/attempts/queries.js';
import { formatDateTime } from '../../lib/format.js';
import {
  badge,
  button,
  cn,
  muted,
  num,
  page,
  pageTitle,
  small,
  strong,
  tone,
} from '../../lib/ui.js';
import './attempt-result.css';

export function ExamDonePage() {
  const { attemptId } = useParams();
  const direct = useLocation().pathname.startsWith('/direct-attempts/');
  const directToken = direct ? sessionStorage.getItem(`ems.direct-attempt.${attemptId}`) : null;
  const statusQuery = useAttemptStatus(attemptId, {
    directToken,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'submitted') return 4_000;
      return false;
    },
  });

  const status = statusQuery.data;
  const scoreReady = status?.status === 'graded' && status?.score != null;
  const resultQuery = useAttemptResult(attemptId, { enabled: scoreReady, directToken });
  useBreadcrumbTitle(resultQuery.data?.title ?? status?.examTitle);

  if (statusQuery.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={28} label="Loading status" />
      </div>
    );
  }

  if (statusQuery.error) {
    return (
      <ErrorNotice
        error={statusQuery.error}
        title="Couldn't Load Attempt Status"
        onRetry={statusQuery.refetch}
      />
    );
  }

  return (
    <AttemptResultView status={status} resultQuery={resultQuery}>
      <div className="flex flex-wrap justify-center gap-2">
        {status?.trialBundleId && status.status !== 'in_progress' ? (
          <TrialOffer mockId={status.mockExamId} bundleId={status.trialBundleId} />
        ) : status?.sourceType === 'mock_exam' && status?.mockExamId ? (
          <Link to={`/exam/mock/${status.mockExamId}`} className={button('primary')}>
            Retake mock
          </Link>
        ) : null}
        {!direct && (
          <Link
            to="/exam/results"
            className={button(
              status?.sourceType === 'mock_exam' && status?.mockExamId ? 'secondary' : 'primary',
            )}
          >
            My results
          </Link>
        )}
      </div>
    </AttemptResultView>
  );
}

export function AttemptResultView({ status, resultQuery, learnerName, children }) {
  const scoreReady = status?.status === 'graded' && status.score != null;
  const inProgress = status?.status === 'in_progress';
  const result = resultQuery.data;
  const items = result?.items ?? [];

  return (
    <div
      className={cn(
        page,
        'mx-auto gap-4 pt-4 pb-6',
        scoreReady ? 'attempt-result--review max-w-screen-2xl' : 'max-w-3xl',
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="min-w-0">
          <h1 className={cn(pageTitle, 'wrap-anywhere')}>
            {result?.title ??
              status?.examTitle ??
              (inProgress ? 'Exam in Progress' : 'Exam Submitted')}
          </h1>
          {learnerName && <p className={cn(muted, small, 'mt-1')}>{learnerName}</p>}
        </div>
        {children}
      </header>

      <div
        className={cn(
          'grid items-start gap-4',
          scoreReady && 'attempt-result__layout xl:grid-cols-[minmax(0,1fr)_minmax(19rem,22rem)]',
        )}
      >
        <aside
          aria-label="Attempt summary"
          tabIndex={scoreReady ? 0 : undefined}
          className={cn(
            'flex min-w-0 flex-col gap-3',
            scoreReady &&
              'xl:sticky xl:top-0 xl:col-start-2 xl:row-start-1 xl:max-h-full xl:overflow-y-auto xl:[scrollbar-width:thin]',
          )}
        >
          <AttemptSummary status={status} result={result} />
          {scoreReady && <SubjectPerformancePanel subjects={result?.subjectPerformance} compact />}
          {scoreReady && <TopicPerformancePanel topics={result?.topicPerformance} compact />}
        </aside>

        {scoreReady && (
          <section
            className="attempt-result__review flex min-w-0 flex-col border border-border bg-surface xl:col-start-1 xl:row-start-1"
            aria-labelledby="review-heading"
          >
            <div className="sticky top-0 z-10 flex shrink-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-border bg-surface px-3 py-2.5 max-[860px]:top-14 sm:px-4 xl:static [.student-exam-shell_&]:top-14">
              <h2 id="review-heading" className="font-semibold">
                Question Review
              </h2>
              {items.length > 0 && (
                <p className={cn(muted, small)}>
                  {items.length} {items.length === 1 ? 'question' : 'questions'}
                </p>
              )}
            </div>

            {resultQuery.isPending ? (
              <div className="flex justify-center py-10">
                <Spinner size={24} label="Loading review" />
              </div>
            ) : resultQuery.error ? (
              <div className="p-3">
                <ErrorNotice
                  error={resultQuery.error}
                  title="Couldn't Load Question Review"
                  onRetry={resultQuery.refetch}
                />
              </div>
            ) : items.length === 0 ? (
              <p className={cn(muted, 'p-3')}>No question details available for this attempt.</p>
            ) : (
              <div
                className="min-h-0 xl:overflow-y-auto xl:[scrollbar-width:thin]"
                role="region"
                aria-label="Review questions"
                tabIndex={0}
              >
                <ol className="divide-y divide-border">
                  {items.map((item, index) => (
                    <QuestionReviewItem
                      key={item.questionId}
                      item={item}
                      number={index + 1}
                      answerLabel={learnerName ? 'Learner answer' : 'Your answer'}
                    />
                  ))}
                </ol>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function AttemptSummary({ status, result }) {
  const inProgress = status?.status === 'in_progress';
  const statusLabel = status?.status?.replaceAll('_', ' ') ?? 'Unknown';

  return (
    <section className="flex min-w-0 flex-col gap-2.5 border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Attempt Summary</h2>
        <span
          className={cn(
            badge,
            'capitalize',
            status?.status === 'graded' ? tone.green : 'bg-surface-muted text-text-muted',
          )}
        >
          {statusLabel}
        </span>
      </div>
      {status?.score != null && (
        <p className="text-xl font-semibold tabular-nums">
          <span className={cn(muted, small, 'mr-2 font-medium')}>Score</span>
          {status.score}
          {status.maxScore != null && (
            <span className="text-sm font-medium text-text-muted"> / {status.maxScore}</span>
          )}
        </p>
      )}
      {result && (
        <dl className="grid grid-cols-3 divide-x divide-border border border-border bg-surface-muted">
          <Count label="Correct" value={result.correctCount} toneClass="text-success" />
          <Count label="Wrong" value={result.wrongCount} toneClass="text-danger" />
          <Count label="Unanswered" value={result.unansweredCount} toneClass="text-warning" />
        </dl>
      )}
      {status?.status === 'submitted' && (
        <p role="status" className={cn(muted, small)}>
          {Date.now() - Date.parse(status.submittedAt) > 60000
            ? 'Grading is taking longer than usual. Your submission is recorded. You can check Results later or contact support if the delay continues.'
            : 'Submission recorded. Grading in progress…'}
        </p>
      )}
      {status?.status === 'graded' && status.score == null && (
        <p className={cn(muted, small)}>Waiting for results to be published.</p>
      )}
      {inProgress && <p className={cn(muted, small)}>Started {formatDateTime(status.startAt)}</p>}
      {status?.submittedAt && (
        <p className={cn(muted, small, 'flex items-center gap-1.5')}>
          <SquareClock size={14} className="shrink-0" aria-hidden="true" />
          Submitted {formatDateTime(status.submittedAt)}
        </p>
      )}
      {status?.submitReason && <p className="text-xs text-danger">{status.submitReason}</p>}
    </section>
  );
}

function Count({ label, value, toneClass }) {
  return (
    <div className="grid gap-0.5 px-1 py-1.5 text-center">
      <dt className="text-[11px] text-text-muted">{label}</dt>
      <dd className={cn('text-sm font-semibold tabular-nums', toneClass)}>{value ?? 0}</dd>
    </div>
  );
}

function QuestionReviewItem({ item, number, answerLabel }) {
  const meta = STATUS_META[item.status] ?? STATUS_META.unanswered;

  return (
    <li className="flex min-w-0 flex-col gap-2 px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-semibold tabular-nums">Q{number}</span>
          <span className={cn(badge, meta.badgeClass)}>{meta.label}</span>
          <span className={cn(muted, small)}>{typeLabel(item.type)}</span>
        </div>
        <span className={cn(num, small, strong)}>
          {item.awardedMarks} / {item.marks}
        </span>
      </div>

      {item.stem ? (
        <RichText className="text-sm leading-snug wrap-anywhere text-text" html={item.stem} />
      ) : !item.media?.some((image) => image?.url) ? (
        <p className={cn(muted, small)}>Image / media question</p>
      ) : null}
      <QuestionMedia media={item.media} optionsInImage={item.optionsInImage} compact />

      <dl className="grid grid-cols-2 divide-x divide-border border border-border bg-surface-muted">
        <div className="min-w-0 px-2.5 py-1.5">
          <dt className={cn(muted, small)}>{answerLabel}</dt>
          <dd className="text-sm wrap-anywhere">{formatAnswer(item.yourAnswer, item) || '—'}</dd>
        </div>
        <div className="min-w-0 px-2.5 py-1.5">
          <dt className={cn(muted, small)}>Correct answer</dt>
          <dd className={cn('text-sm wrap-anywhere', strong)}>
            {formatAnswer(item.correctAnswer, item) || '—'}
          </dd>
        </div>
      </dl>
      {(item.explanation?.html ||
        item.explanation?.text ||
        item.explanation?.media?.length > 0) && (
        <div className="flex flex-col gap-1.5">
          <h3 className={strong}>Answer Explanation</h3>
          {item.explanation.html ? (
            <RichText html={item.explanation.html} />
          ) : item.explanation.text ? (
            <p className="whitespace-pre-wrap">{item.explanation.text}</p>
          ) : null}
          <QuestionMedia media={item.explanation.media} compact />
        </div>
      )}
    </li>
  );
}

const STATUS_META = {
  correct: {
    label: 'Correct',
    badgeClass: tone.green,
  },
  wrong: {
    label: 'Wrong',
    badgeClass: 'bg-danger-soft text-danger',
  },
  unanswered: {
    label: 'Unanswered',
    badgeClass: tone.amber,
  },
};

function formatAnswer(value, question) {
  if (value == null || value === '') return '';

  if (question.type === 'true_false') {
    if (value === true || value === 'true') return 'True';
    if (value === false || value === 'false') return 'False';
  }

  const options = question.options ?? [];
  const labelFor = (key) => {
    const option = options.find((entry) => entry.key === key);
    return option?.text?.trim() || String(key);
  };

  if (question.type === 'mcq_single') return labelFor(value);
  if (question.type === 'mcq_multi' && Array.isArray(value)) {
    return value.length ? value.map(labelFor).join(', ') : '';
  }
  if (Array.isArray(value)) return value.map(String).join(', ');
  return String(value);
}

function typeLabel(type) {
  return (
    {
      true_false: 'True / false',
      mcq_single: 'MCQ',
      mcq_multi: 'Multi-correct',
      fill_blank: 'Fill blank',
    }[type] ?? type
  );
}
