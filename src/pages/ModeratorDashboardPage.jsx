import { Plus } from 'lucide-react';
import { Link } from 'react-router';

import { PERMISSIONS, useAuth } from '../auth/useAuth.js';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { FullPageState } from '../components/FullPageState.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useExamSummary, useExams } from '../features/exams/queries.js';
import { useQuestionStats } from '../features/questions/queries.js';
import { TYPE_META, TYPE_ORDER } from '../features/questions/question-model.js';
import { DashboardLogo } from '../layout/DashboardLogo.jsx';
import {
  firstName,
  formatDateTime,
  formatDuration,
  formatRelativeDay,
  formatToday,
  greetingFor,
  pluralize,
} from '../lib/format.js';
import {
  badge,
  button,
  card,
  cardHead,
  cardTitle,
  cn,
  dividedRow,
  emptyInline,
  eyebrow,
  linkQuiet,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  small,
  strong,
  tone,
} from '../lib/ui.js';

/**
 * Home page for moderators: how many exams are at each stage, what is coming up, the state
 * of the question bank, and what was touched most recently.
 */
export function ModeratorDashboardPage() {
  const { user, can } = useAuth();
  const summary = useExamSummary();
  const stats = useQuestionStats();
  const recent = useExams({ sort: '-updatedAt', limit: 5 });

  if (summary.isPending || stats.isPending) {
    return <FullPageState loading title="Loading your overview" />;
  }

  const counts = summary.data?.counts ?? {};
  const upcoming = summary.data?.upcoming ?? [];
  const recentExams = recent.data?.data ?? [];

  return (
    <div className={page}>
      <header className={pageHead}>
        <div className="flex items-center gap-3">
          <DashboardLogo />
          <div>
            <p className={eyebrow}>{formatToday()}</p>
            <h1 className={pageTitle}>
              {greetingFor()}, {firstName(user.fullName)}
            </h1>
            <p className={pageSubtitle}>Exams, the next ones coming up, and the question bank.</p>
          </div>
        </div>
        {can(PERMISSIONS.EXAM_MANAGE) && (
          <Link to="/exams/new" className={button('primary')}>
            <Plus size={18} aria-hidden="true" />
            Create exam
          </Link>
        )}
      </header>

      <ErrorNotice
        error={summary.error ?? stats.error}
        title="Couldn't load the overview"
        onRetry={() => {
          summary.refetch();
          stats.refetch();
        }}
      />

      <section className={card} aria-labelledby="stages-heading">
        <div className={cardHead}>
          <h2 id="stages-heading" className={cardTitle}>
            Exams by stage
          </h2>
        </div>
        <div className="grid grid-cols-3 gap-3 max-sm:grid-cols-1">
          <StageTile label="Drafts" count={counts.draft ?? 0} to="/exams?status=draft" />
          <StageTile label="Published" count={counts.published ?? 0} to="/exams?status=published" />
          <StageTile label="Archived" count={counts.archived ?? 0} to="/exams?status=archived" />
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5 max-[960px]:grid-cols-1">
        <section className={card} aria-labelledby="upcoming-heading">
          <div className={cardHead}>
            <h2 id="upcoming-heading" className={cardTitle}>
              Next up
            </h2>
            <span className={muted}>{pluralize(upcoming.length, 'published exam')}</span>
          </div>
          {upcoming.length === 0 ? (
            <p className={emptyInline}>No published exams are coming up.</p>
          ) : (
            <ul>
              {upcoming.map((exam) => (
                <li
                  key={exam.id}
                  className={cn(dividedRow, 'flex items-center justify-between gap-3 py-3')}
                >
                  <Link to={`/exams/${exam.id}`} className="min-w-0 hover:text-accent-text">
                    <p className={cn(strong, 'truncate')}>{exam.title}</p>
                    <p className={cn(muted, small)}>
                      {formatDateTime(exam.scheduleStart)} · {formatDuration(exam.durationMinutes)}{' '}
                      · {pluralize(exam.questionCount, 'question')}
                    </p>
                  </Link>
                  {exam.assignmentCount === 0 ? (
                    <span className={cn(badge, tone.amber)}>No students yet</span>
                  ) : (
                    <span className={cn(muted, small)}>
                      {pluralize(exam.assignmentCount, 'assignment')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card} aria-labelledby="bank-heading">
          <div className={cardHead}>
            <h2 id="bank-heading" className={cardTitle}>
              Question bank
            </h2>
            <Link to="/question-bank" className={linkQuiet}>
              Open
            </Link>
          </div>
          <p className="text-2xl font-bold">
            {stats.data?.active ?? 0}
            <span className={cn(muted, small)}> active</span>
          </p>
          <p className={cn(muted, small)}>
            {stats.data?.inactive ?? 0} deactivated · {stats.data?.withImages ?? 0} with diagrams
          </p>
          <ul className="flex flex-col gap-2 text-[13.5px]">
            {TYPE_ORDER.map((type) => (
              <li key={type} className="flex items-center justify-between">
                <span>{TYPE_META[type].label}</span>
                <span className={strong}>{stats.data?.byType?.[type] ?? 0}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={card} aria-labelledby="recent-heading">
        <div className={cardHead}>
          <h2 id="recent-heading" className={cardTitle}>
            Recently updated
          </h2>
          <Link to="/exams" className={linkQuiet}>
            All exams
          </Link>
        </div>
        {recentExams.length === 0 ? (
          <p className={emptyInline}>No exams yet. Create one to get started.</p>
        ) : (
          <ul>
            {recentExams.map((exam) => (
              <li
                key={exam.id}
                className={cn(dividedRow, 'flex items-center justify-between gap-3 py-3')}
              >
                <Link to={`/exams/${exam.id}`} className="min-w-0 hover:text-accent-text">
                  <p className={cn(strong, 'truncate')}>{exam.title}</p>
                  <p className={cn(muted, small)}>Updated {formatRelativeDay(exam.updatedAt)}</p>
                </Link>
                <StatusBadge status={exam.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StageTile({ label, count, to }) {
  return (
    <Link
      to={to}
      className="flex flex-col gap-1 border border-border p-4 transition-[border-color,box-shadow] duration-[120ms] hover:border-border-strong hover:shadow-sm"
    >
      <span className={cn(muted, small)}>{label}</span>
      <span className="text-[26px] font-bold">{count}</span>
    </Link>
  );
}
