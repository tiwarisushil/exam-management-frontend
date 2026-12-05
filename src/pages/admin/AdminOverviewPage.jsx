import {
  TriangleAlert,
  ArrowRight,
  BookOpen,
  CalendarClock,
  ClipboardList,
  Library,
  Users,
} from 'lucide-react';
import { Link } from 'react-router';

import { useAuth } from '../../auth/AuthContext.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { useAdminOverview } from '../../features/admin/queries.js';
import { TeacherMetricsTable } from '../../features/admin/TeacherMetricsTable.jsx';
import { TypeIcon } from '../../features/questions/TypeIcon.jsx';
import { DIFFICULTIES, TYPE_META, TYPE_ORDER } from '../../features/questions/question-model.js';
import {
  firstName,
  formatDateTime,
  formatDuration,
  formatToday,
  greetingFor,
  initials,
  pluralize,
} from '../../lib/format.js';
import {
  button,
  card,
  cardHead,
  cardTitle,
  cn,
  emptyInline,
  eyebrow,
  levelFill,
  linkQuiet,
  muted,
  page,
  rowEnd,
  small,
  stack,
  tone as TONE,
  typeIcon,
} from '../../lib/ui.js';

const avatarStacked =
  'relative inline-flex size-11 shrink-0 items-center justify-center rounded-[12px] border border-primary-soft-border bg-primary-soft text-base font-[650] text-primary-ink';

export function AdminOverviewPage() {
  const { user } = useAuth();
  const overview = useAdminOverview();

  if (overview.isPending) return <FullPageState loading title="Loading platform metrics" />;

  return (
    <div className={page}>
      {user?.role === 'admin' && <Link className={linkQuiet} to="/admin/organisation">Organisation branding and billing</Link>}
      <header className="flex items-center justify-between gap-4 max-sm:flex-wrap">
        <div className="flex items-center gap-3.5">
          <span
            className="relative inline-flex before:absolute before:inset-0 before:translate-x-1 before:translate-y-1 before:rotate-6 before:rounded-[12px] before:bg-avatar-shadow before:content-['']"
            aria-hidden="true"
          >
            <span className={avatarStacked}>{initials(user.fullName)}</span>
          </span>
          <div>
            <p className={eyebrow}>{formatToday()}</p>
            <h1 className="text-2xl leading-[1.25] font-[650] tracking-[-0.02em]">
              {greetingFor()}, <span className="text-accent-text">{firstName(user.fullName)}</span>
            </h1>
          </div>
        </div>
        <div className={rowEnd}>
          <Link to="/admin/teachers?create=1" className={button('secondary', 'sm')}>
            Add teacher
          </Link>
          <Link to="/exams/new" className={button('primary', 'sm')}>
            Create exam
          </Link>
        </div>
      </header>

      <ErrorNotice
        error={overview.error}
        title="Couldn't load metrics"
        onRetry={overview.refetch}
      />

      {overview.data && <OverviewBody data={overview.data} />}
    </div>
  );
}

function OverviewBody({ data }) {
  const { teachers, subjects, questions, exams } = data;
  const upcomingCount = exams.upcoming.length;

  return (
    <>
      <section
        className="grid grid-cols-4 gap-3 max-[1100px]:grid-cols-2 max-sm:grid-cols-1"
        aria-label="Key numbers"
      >
        <Kpi
          icon={Users}
          tone="blue"
          label="Teachers"
          value={teachers.active}
          detail={`${teachers.total} total · ${teachers.authoredLast30Days} authored in 30 days`}
          to="/admin/teachers"
        />
        <Kpi
          icon={BookOpen}
          tone="violet"
          label="Active subjects"
          value={subjects.active}
          detail={subjects.archived ? `${subjects.archived} archived` : 'None archived'}
          to="/admin/subjects"
        />
        <Kpi
          icon={Library}
          tone="green"
          label="Questions"
          value={questions.active}
          detail={`+${questions.last30Days} in the last 30 days`}
          to="/question-bank"
        />
        <Kpi
          icon={ClipboardList}
          tone="amber"
          label="Exams"
          value={exams.byStatus.published ?? 0}
          unit="published"
          detail={`${exams.byStatus.draft ?? 0} drafts · ${upcomingCount} upcoming`}
          to="/exams"
        />
      </section>

      <Attention teachers={teachers} subjects={subjects} />

      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5 max-[960px]:grid-cols-1">
        <section className={card} aria-labelledby="trend-heading">
          <div className={cardHead}>
            <h2 id="trend-heading" className={cardTitle}>
              Questions authored per week
            </h2>
            <span className={cn(muted, small)}>Last 8 weeks</span>
          </div>
          <WeeklyTrend weeks={questions.weeklyTrend} />
        </section>

        <section className={card} aria-labelledby="mix-heading">
          <div className={cardHead}>
            <h2 id="mix-heading" className={cardTitle}>
              Bank composition
            </h2>
            <span className={cn(muted, small)}>{pluralize(questions.total, 'question')}</span>
          </div>
          <ul className="flex flex-col gap-2">
            {TYPE_ORDER.map((type) => (
              <li key={type} className="flex items-center gap-2.5">
                <TypeIcon type={type} size={14} tile="sm" />
                <span className="flex-1">{TYPE_META[type].label}</span>
                <span className="font-semibold tabular-nums">{questions.byType[type] ?? 0}</span>
              </li>
            ))}
          </ul>
          <DifficultyBar byDifficulty={questions.byDifficulty} />
        </section>
      </div>

      <section className={card} aria-labelledby="top-heading">
        <div className={cardHead}>
          <h2 id="top-heading" className={cardTitle}>
            Most active teachers
          </h2>
          <Link to="/admin/teachers?sort=questions" className={linkQuiet}>
            All teacher metrics
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <TeacherMetricsTable rows={data.topTeachers} compact />
      </section>

      <section className={card} aria-labelledby="upcoming-heading">
        <div className={cardHead}>
          <h2 id="upcoming-heading" className={cardTitle}>
            Upcoming exams
          </h2>
          <Link to="/exams?status=published" className={linkQuiet}>
            All exams
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        {upcomingCount === 0 ? (
          <p className={emptyInline}>No published exams are scheduled.</p>
        ) : (
          <ul className="flex flex-col">
            {exams.upcoming.map((exam) => (
              <li key={exam.id} className="group/item">
                <Link
                  to={`/exams/${exam.id}`}
                  className="group grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 border-t border-border py-2.5 group-first/item:border-t-0 group-first/item:pt-0 max-sm:grid-cols-[auto_minmax(0,1fr)]"
                >
                  <CalendarClock size={18} className={muted} aria-hidden="true" />
                  <span className="truncate font-semibold group-hover:text-accent-text">
                    {exam.title}
                  </span>
                  <span className={cn(muted, small)}>{formatDateTime(exam.scheduleStart)}</span>
                  <span className={cn(muted, small)}>
                    {formatDuration(exam.durationMinutes)} ·{' '}
                    {pluralize(exam.questionCount, 'question')} · {exam.totalMarks} marks
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Kpi({ icon: Icon, tone, label, value, unit, detail, to }) {
  return (
    <Link
      to={to}
      className="grid grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-1.5 rounded-lg border border-border bg-surface p-4 transition-[border-color,box-shadow] duration-[120ms] hover:border-border-strong hover:shadow-sm"
    >
      <span className={cn(typeIcon, TONE[tone])} aria-hidden="true">
        <Icon size={16} />
      </span>
      <span className="font-semibold text-text-muted">{label}</span>
      <span className="col-span-2 text-[30px] leading-[1.1] font-bold tracking-[-0.02em]">
        {value}
        {unit && (
          <span className="text-[13px] font-medium tracking-normal text-text-muted"> {unit}</span>
        )}
      </span>
      <span className="col-span-2 text-[12.5px] text-text-muted">{detail}</span>
    </Link>
  );
}

/** Gaps an admin can act on, each linking to where it is fixed. */
function Attention({ teachers, subjects }) {
  const items = [];

  if (subjects.withoutTeachers.length > 0) {
    items.push({
      key: 'no-teachers',
      text: `${pluralize(subjects.withoutTeachers.length, 'subject')} without a teacher`,
      detail: subjects.withoutTeachers.map((subject) => subject.code).join(', '),
      to: `/admin/subjects/${subjects.withoutTeachers[0].id}`,
      action: 'Assign teachers',
    });
  }
  if (subjects.withoutQuestions.length > 0) {
    items.push({
      key: 'no-questions',
      text: `${pluralize(subjects.withoutQuestions.length, 'subject')} with no active questions`,
      detail: subjects.withoutQuestions.map((subject) => subject.code).join(', '),
      to: '/admin/subjects',
      action: 'Review subjects',
    });
  }
  if (teachers.withoutSubjects > 0) {
    items.push({
      key: 'no-subjects',
      text: `${pluralize(teachers.withoutSubjects, 'teacher')} with no subject assigned`,
      detail: 'They cannot author questions until assigned.',
      to: '/admin/teachers',
      action: 'Open teachers',
    });
  }
  if (teachers.notLoggedIn30Days > 0) {
    items.push({
      key: 'dormant',
      text: `${pluralize(teachers.notLoggedIn30Days, 'active teacher')} not logged in for 30 days`,
      detail: 'Includes teachers who have never logged in.',
      to: '/admin/teachers?sort=lastLogin',
      action: 'See who',
    });
  }

  if (items.length === 0) return null;

  return (
    <section
      className="flex flex-col gap-4 rounded-lg border border-warning-border bg-[linear-gradient(var(--color-warning-soft),var(--color-surface)_70%)] p-5"
      aria-labelledby="attention-heading"
    >
      <h2
        id="attention-heading"
        className="flex items-center gap-2 text-[15px] font-[650] [&_svg]:text-warning"
      >
        <TriangleAlert size={18} aria-hidden="true" />
        Needs attention
      </h2>
      <ul className="flex flex-col">
        {items.map((item) => (
          <li
            key={item.key}
            className="flex items-center justify-between gap-3 border-t border-warning-border py-2.5 first:border-t-0 first:pt-0 max-sm:flex-wrap"
          >
            <div>
              <p className="font-semibold">{item.text}</p>
              <p className={cn(muted, small)}>{item.detail}</p>
            </div>
            <Link to={item.to} className={button('secondary', 'sm')}>
              {item.action}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WeeklyTrend({ weeks }) {
  const max = Math.max(1, ...weeks.map((week) => week.count));
  const label = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

  return (
    <div
      className="grid h-[180px] grid-cols-8 items-end gap-2 max-sm:h-[140px] max-sm:gap-1"
      role="img"
      aria-label="Questions authored per week, last 8 weeks"
    >
      {weeks.map((week) => (
        <div
          key={week.weekStart}
          className="flex h-full flex-col items-center gap-1.5"
          title={`${week.count} questions`}
        >
          <span className="text-xs font-semibold text-text-muted tabular-nums">{week.count}</span>
          <span className="flex w-full max-w-9 flex-1 items-end overflow-hidden rounded-sm bg-surface-muted">
            <span
              className="block min-h-0.5 w-full rounded-t-sm bg-[linear-gradient(var(--color-primary),var(--color-primary-hover))]"
              style={{ height: `${(week.count / max) * 100}%` }}
            />
          </span>
          <span className="text-[11px] whitespace-nowrap text-text-subtle">
            {label.format(new Date(week.weekStart))}
          </span>
        </div>
      ))}
    </div>
  );
}

function DifficultyBar({ byDifficulty }) {
  const total = DIFFICULTIES.reduce((sum, level) => sum + (byDifficulty[level] ?? 0), 0);
  if (total === 0) return null;

  return (
    <div className={stack}>
      <div
        className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface-muted"
        role="img"
        aria-label="Questions by difficulty"
      >
        {DIFFICULTIES.map((level) =>
          byDifficulty[level] ? (
            <span
              key={level}
              className={levelFill[level]}
              style={{ width: `${(byDifficulty[level] / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <ul className="flex flex-row flex-wrap gap-x-4 gap-y-1">
        {DIFFICULTIES.map((level) => (
          <li key={level} className="flex items-center gap-2.5 rounded-sm">
            <span className={cn('size-2.5 rounded-[3px]', levelFill[level])} aria-hidden="true" />
            <span className="flex-1 capitalize">{level}</span>
            <span className="font-semibold tabular-nums">{byDifficulty[level] ?? 0}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
