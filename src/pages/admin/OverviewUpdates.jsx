import { Bell, BookOpen, CalendarClock, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useAdminOverview } from '../../features/admin/queries.js';
import { formatDateTime, pluralize } from '../../lib/format.js';
import { card, cn, tone } from '../../lib/ui.js';

export function OverviewUpdates({ compact = false }) {
  const overview = useAdminOverview();
  const { can } = useAuth();
  if (overview.isPending) return <Spinner label="Loading overview updates" />;
  if (overview.error)
    return (
      <ErrorNotice
        error={overview.error}
        title="Could not load overview updates"
        onRetry={overview.refetch}
      />
    );

  const { exams, subjects, questions } = overview.data;
  const draftCount = exams.byStatus.draft ?? 0;
  const canManageExams = can(PERMISSIONS.EXAM_MANAGE);
  const schedule = [
    ...(exams.openNow ?? []).map((exam) => ({
      ...exam,
      label: 'Open now · Closes',
      at: exam.scheduleEnd,
    })),
    ...exams.upcoming.map((exam) => ({ ...exam, label: 'Starts', at: exam.scheduleStart })),
  ];
  const notices = [
    {
      count: draftCount,
      label: pluralize(draftCount, 'draft exam'),
      detail: 'Review drafts before publishing.',
      to: canManageExams ? '/exams?status=draft' : null,
    },
    {
      count: subjects.withoutTeachers.length,
      label: pluralize(subjects.withoutTeachers.length, 'subject') + ' without a teacher',
      detail: subjects.withoutTeachers
        .map(({ name }) => name)
        .slice(0, 3)
        .join(', '),
      to: can(PERMISSIONS.SUBJECT_MANAGE) ? '/admin/subjects' : null,
    },
    {
      count: subjects.withoutQuestions.length,
      label: pluralize(subjects.withoutQuestions.length, 'subject') + ' without active questions',
      detail: subjects.withoutQuestions
        .map(({ name }) => name)
        .slice(0, 3)
        .join(', '),
      to: '/question-bank',
    },
  ].filter(({ count }) => count > 0);

  if (compact) {
    const next = schedule[0];
    return (
      <section
        aria-label="Organisation updates"
        className="divide-y divide-border border border-border bg-surface px-5"
      >
        {next && (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
            <h2 className="text-sm font-semibold">
              {exams.openNow?.length ? 'Exam open now' : 'Next exam'}
            </h2>
            <Link
              className="font-medium wrap-anywhere text-primary-ink hover:underline"
              to={canManageExams ? '/exams/' + next.id : '/admin/overview/exams/' + next.id}
            >
              {next.title}
            </Link>
            <time className="text-sm text-text-muted" dateTime={next.at}>
              {exams.openNow?.length ? 'Closes' : 'Starts'} {formatDateTime(next.at)}
            </time>
          </div>
        )}
        {notices.length > 0 && (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
            <h2 className="text-sm font-semibold">Needs attention</h2>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {notices.map(({ label, to }) => (
                <li key={label}>
                  {to ? (
                    <Link className="text-primary-ink hover:underline" to={to}>
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {!next && !notices.length && (
          <p className="py-3 text-sm text-text-muted">
            No upcoming exams or items needing attention.
          </p>
        )}
      </section>
    );
  }

  return (
    <div className="grid min-w-0 gap-4 max-sm:divide-y max-sm:divide-border md:grid-cols-2 xl:grid-cols-3">
      <section
        className={cn(card, 'min-w-0 max-sm:gap-2 max-sm:border-0 max-sm:p-0')}
        aria-labelledby="overview-updates"
      >
        <h2 id="overview-updates" className="flex items-center gap-2.5 text-base font-semibold">
          <span className={cn('inline-grid size-8 shrink-0 place-items-center', tone.amber)}>
            <Bell size={17} aria-hidden="true" />
          </span>
          Needs attention
        </h2>
        {notices.length ? (
          <ul className="divide-y divide-border">
            {notices.map(({ label, detail, to }) => (
              <li key={label} className="py-2.5 first:pt-0 last:pb-0">
                <div className="font-medium wrap-anywhere">
                  {to ? (
                    <Link className="text-primary-ink hover:underline" to={to}>
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                </div>
                <p className="mt-0.5 text-sm wrap-anywhere text-text-muted">{detail}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-muted">No items need attention right now.</p>
        )}
      </section>
      <section
        className={cn(
          card,
          'min-w-0 max-sm:gap-2 max-sm:border-0 max-sm:px-0 max-sm:pt-0 max-sm:pb-3',
        )}
        aria-labelledby="overview-upcoming"
      >
        <h2 id="overview-upcoming" className="flex items-center gap-2.5 text-base font-semibold">
          <span className={cn('inline-grid size-8 shrink-0 place-items-center', tone.blue)}>
            <CalendarClock size={17} aria-hidden="true" />
          </span>
          Exam schedule
        </h2>
        {schedule.length ? (
          <ul className="divide-y divide-border sm:max-h-64 sm:overflow-y-auto sm:pr-1">
            {schedule.map((exam) => (
              <li key={exam.id}>
                <Link
                  className="flex items-center justify-between gap-3 py-2.5 hover:text-primary-ink"
                  to={canManageExams ? '/exams/' + exam.id : '/admin/overview/exams/' + exam.id}
                >
                  <span className="min-w-0">
                    <span className="block font-medium wrap-anywhere">{exam.title}</span>
                    <time className="text-sm text-text-muted" dateTime={exam.at}>
                      {exam.label} {formatDateTime(exam.at)}
                    </time>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-muted">No published exams are open or coming up.</p>
        )}
      </section>
      <section
        className={cn(
          card,
          'min-w-0 max-sm:gap-2 max-sm:border-0 max-sm:p-0 md:col-span-2 xl:col-span-1',
        )}
        aria-labelledby="overview-coverage"
      >
        <h2 id="overview-coverage" className="flex items-center gap-2.5 text-base font-semibold">
          <span className={cn('inline-grid size-8 shrink-0 place-items-center', tone.green)}>
            <BookOpen size={17} aria-hidden="true" />
          </span>
          Teaching readiness
        </h2>
        <dl className="grid gap-3">
          {[
            ['Active questions in the bank', questions.active, questions.total, '/question-bank'],
            [
              'Subjects with active questions',
              subjects.active - subjects.withoutQuestions.length,
              subjects.active,
              '/admin/subjects',
            ],
            [
              'Subjects with a teacher',
              subjects.active - subjects.withoutTeachers.length,
              subjects.active,
              '/admin/subjects',
            ],
          ].map(([label, count, total, to]) => (
            <div
              key={label}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1.5"
            >
              <dt>
                <Link className="text-sm hover:underline" to={to}>
                  {label}
                </Link>
              </dt>
              <dd className="text-sm font-semibold tabular-nums">
                {total ? count.toLocaleString() + ' / ' + total.toLocaleString() : '—'}
              </dd>
              <div aria-hidden="true" className="col-span-2 h-1.5 overflow-hidden bg-surface-muted">
                <span
                  className="block h-full bg-teal-600"
                  style={{ width: (total ? (100 * count) / total : 0) + '%' }}
                />
              </div>
            </div>
          ))}
        </dl>
        <p className="text-xs text-text-muted">
          {pluralize(questions.last30Days, 'question')} added in the last 30 days.
        </p>
      </section>
    </div>
  );
}
