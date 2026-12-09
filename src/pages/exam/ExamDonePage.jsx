import { CheckCircle2, CircleDashed, Clock3, XCircle } from 'lucide-react';
import { Link, useParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { RichText } from '../../components/RichText.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { QuestionMedia } from '../../features/attempts/AnswerWidgets.jsx';
import { SubjectPerformancePanel } from '../../features/attempts/SubjectPerformance.jsx';
import { useAttemptResult, useAttemptStatus } from '../../features/attempts/queries.js';
import { formatDateTime } from '../../lib/format.js';
import {
  badge,
  button,
  card,
  cn,
  muted,
  num,
  page,
  pageTitle,
  small,
  strong,
  tone,
} from '../../lib/ui.js';

export function ExamDonePage() {
  const { attemptId } = useParams();
  const statusQuery = useAttemptStatus(attemptId, {
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'submitted') return 4_000;
      return false;
    },
  });

  const status = statusQuery.data;
  const scoreReady = status?.status === 'graded' && status?.score != null;
  const resultQuery = useAttemptResult(attemptId, { enabled: scoreReady });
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
        title="Couldn't load attempt status"
        onRetry={statusQuery.refetch}
      />
    );
  }

  return (
    <AttemptResultView status={status} resultQuery={resultQuery}>
      <div className="flex flex-wrap justify-center gap-2">
        {status?.sourceType === 'mock_exam' && status?.mockExamId ? (
          <Link to={`/exam/mock/${status.mockExamId}`} className={button('primary')}>
            Retake mock
          </Link>
        ) : null}
        <Link
          to="/exam/results"
          className={button(
            status?.sourceType === 'mock_exam' && status?.mockExamId ? 'secondary' : 'primary',
          )}
        >
          My results
        </Link>
      </div>
    </AttemptResultView>
  );
}

export function AttemptResultView({ status, resultQuery, learnerName, children }) {
  const scoreReady = status?.status === 'graded' && status.score != null;
  const inProgress = status?.status === 'in_progress';
  const HeaderIcon = inProgress ? Clock3 : CheckCircle2;
  const grading =
    status?.status === 'submitted'
      ? 'Grading in progress…'
      : status?.status === 'graded'
        ? status.score != null
          ? 'Results are available'
          : 'Graded — waiting for results to be published'
        : (status?.status ?? 'Unknown');

  const result = resultQuery.data;
  const items = result?.items ?? [];

  return (
    <div className={`${page} mx-auto max-w-3xl gap-5`}>
      <div className="flex flex-col items-center gap-3 text-center">
        <HeaderIcon className="text-tone-green-fg" size={40} aria-hidden="true" />
        <h1 className={pageTitle}>{inProgress ? 'Exam in progress' : 'Exam submitted'}</h1>
        <p className={muted}>
          {result?.title ?? status?.examTitle ?? 'Your attempt has been recorded.'}
          {learnerName && ' · ' + learnerName}
        </p>
      </div>

      <div className={`${card} gap-3`}>
        <p>
          Status: <span className={strong}>{status?.status?.replaceAll('_', ' ')}</span>
        </p>
        {!inProgress && <p className={muted}>{grading}</p>}
        {inProgress && <p className={muted}>Started {formatDateTime(status.startAt)}</p>}
        {status?.submittedAt && (
          <p className={muted}>
            <Clock3 size={14} className="mr-1 inline -mt-0.5" aria-hidden="true" />
            Submitted {formatDateTime(status.submittedAt)}
          </p>
        )}
        {status?.submitReason ? (
          <p className="text-[13.5px] font-medium text-danger">{status.submitReason}</p>
        ) : null}
        {status?.score != null && (
          <p className="text-lg font-[650]">
            Score: {status.score}
            {status.maxScore != null ? ` / ${status.maxScore}` : ''}
          </p>
        )}
        {result && (
          <dl className="mt-1 grid grid-cols-3 gap-3 border-t border-border pt-3">
            <Count label="Correct" value={result.correctCount} toneClass={tone.green} />
            <Count label="Wrong" value={result.wrongCount} toneClass="bg-danger-soft text-danger" />
            <Count label="Unanswered" value={result.unansweredCount} toneClass={tone.amber} />
          </dl>
        )}
      </div>

      {scoreReady ? <SubjectPerformancePanel subjects={result?.subjectPerformance} /> : null}

      {scoreReady && (
        <section className="flex flex-col gap-3" aria-labelledby="review-heading">
          <div>
            <h2 id="review-heading" className="text-base font-[650]">
              Question review
            </h2>
            <p className={cn(muted, small, 'mt-1')}>
              {learnerName ? 'Learner answers' : 'Your answers'} compared with the correct answers.
            </p>
          </div>

          {resultQuery.isPending ? (
            <div className="flex justify-center py-10">
              <Spinner size={24} label="Loading review" />
            </div>
          ) : resultQuery.error ? (
            <ErrorNotice
              error={resultQuery.error}
              title="Couldn't load question review"
              onRetry={resultQuery.refetch}
            />
          ) : items.length === 0 ? (
            <div className={card}>
              <p className={muted}>No question details available for this attempt.</p>
            </div>
          ) : (
            <ol className="flex flex-col gap-3">
              {items.map((item, index) => (
                <QuestionReviewItem
                  key={item.questionId}
                  item={item}
                  number={index + 1}
                  answerLabel={learnerName ? 'Learner answer' : 'Your answer'}
                />
              ))}
            </ol>
          )}
        </section>
      )}

      {children}
    </div>
  );
}

function Count({ label, value, toneClass }) {
  return (
    <div>
      <dt className={cn(muted, small)}>{label}</dt>
      <dd className={cn('mt-1 inline-flex', badge, toneClass)}>{value ?? 0}</dd>
    </div>
  );
}

function QuestionReviewItem({ item, number, answerLabel }) {
  const meta = STATUS_META[item.status] ?? STATUS_META.unanswered;

  return (
    <li className={cn(card, 'gap-3')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <meta.Icon size={18} className={meta.iconClass} aria-hidden="true" />
          <span className={strong}>Q{number}</span>
          <span className={cn(badge, meta.badgeClass)}>{meta.label}</span>
          <span className={cn(muted, small)}>{typeLabel(item.type)}</span>
        </div>
        <span className={cn(num, small, strong)}>
          {item.awardedMarks}/{item.marks}
        </span>
      </div>

      {item.stem ? (
        <RichText className="prose-exam text-[14.5px] leading-snug text-text" html={item.stem} />
      ) : (
        <p className={muted}>Image / media question</p>
      )}
      <QuestionMedia media={item.media} optionsInImage={item.optionsInImage} />

      <dl className="grid gap-2 border-t border-border pt-3 sm:grid-cols-2">
        <div>
          <dt className={cn(muted, small)}>{answerLabel}</dt>
          <dd className="mt-1 text-[14px]">{formatAnswer(item.yourAnswer, item) || '—'}</dd>
        </div>
        <div>
          <dt className={cn(muted, small)}>Correct answer</dt>
          <dd className={cn('mt-1 text-[14px]', strong)}>
            {formatAnswer(item.correctAnswer, item) || '—'}
          </dd>
        </div>
      </dl>
      {(item.explanation?.html ||
        item.explanation?.text ||
        item.explanation?.media?.length > 0) && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <h3 className={strong}>Answer explanation</h3>
          {item.explanation.html ? (
            <RichText html={item.explanation.html} />
          ) : item.explanation.text ? (
            <p className="whitespace-pre-wrap">{item.explanation.text}</p>
          ) : null}
          <QuestionMedia media={item.explanation.media} />
        </div>
      )}
    </li>
  );
}

const STATUS_META = {
  correct: {
    label: 'Correct',
    Icon: CheckCircle2,
    iconClass: 'text-tone-green-fg',
    badgeClass: tone.green,
  },
  wrong: {
    label: 'Wrong',
    Icon: XCircle,
    iconClass: 'text-danger',
    badgeClass: 'bg-danger-soft text-danger',
  },
  unanswered: {
    label: 'Unanswered',
    Icon: CircleDashed,
    iconClass: 'text-tone-amber-fg',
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
