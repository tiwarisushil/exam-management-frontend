import { ArrowRight, BookOpen, Layers, Plus } from 'lucide-react';
import { Link } from 'react-router';

import { PERMISSIONS, useAuth } from '../auth/useAuth.js';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { TypeIcon } from '../features/questions/TypeIcon.jsx';
import {
  DIFFICULTIES,
  TYPE_META,
  TYPE_ORDER,
  refId,
} from '../features/questions/question-model.js';
import { useQuestionTypeSettings } from '../features/admin/queries.js';
import { toPlainText } from '../lib/rich-text.js';
import { useMySubjects, useQuestionList, useQuestionStats } from '../features/questions/queries.js';
import { DashboardLogo } from '../layout/DashboardLogo.jsx';
import {
  firstName,
  formatRelativeDay,
  formatToday,
  greetingFor,
  initials,
  pluralize,
} from '../lib/format.js';
import {
  button,
  buttonBase,
  buttonVariants,
  card,
  cardHead,
  cardTitle,
  cn,
  eyebrow,
  eyebrowBase,
  levelFill,
  linkQuiet,
  muted,
  page,
  skeleton,
  small,
  tone,
} from '../lib/ui.js';

const avatarStacked =
  'relative inline-flex size-11 shrink-0 items-center justify-center border border-primary-soft-border bg-primary-soft text-base font-[650] text-primary-ink';

const eyebrowStrong = cn(eyebrowBase, 'tracking-[0.08em] text-text');

const heroBase =
  'relative flex min-h-[180px] items-center gap-6 overflow-hidden p-7 text-hero-text max-sm:p-[22px]';

function heroButton(variant) {
  return cn(buttonBase, buttonVariants[variant], 'h-10 px-4');
}

export function DashboardPage() {
  const { user, can } = useAuth();
  const canWrite = can(PERMISSIONS.QUESTION_WRITE);

  const stats = useQuestionStats();
  const subjects = useMySubjects();
  const typeSettings = useQuestionTypeSettings({ enabled: canWrite });
  const enabledTypes = typeSettings.data?.enabledTypes;
  const lastEdited = useQuestionList({
    limit: 1,
    sort: '-updatedAt',
    onlyMine: canWrite || undefined,
  });

  const latest = lastEdited.data?.data?.[0];

  return (
    <div className={page}>
      <header className="flex items-center justify-between gap-4 max-sm:flex-wrap">
        <div className="flex items-center gap-3.5">
          <DashboardLogo />
          <span
            className="relative inline-flex before:absolute before:inset-0 before:translate-x-1 before:translate-y-1 before:rotate-6 before:bg-avatar-shadow before:content-['']"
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
        <Link to="/profile" className={button('secondary', 'sm')}>
          View profile
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </header>

      <HeroCard latest={latest} loading={lastEdited.isPending} canWrite={canWrite} />

      <ScopeStrip role={user.role} subjects={subjects.data} canWrite={canWrite} />
{['admin', 'teacher'].includes(user.role) && (
        <Link to="/analytics" className="flex items-center justify-between gap-3 border border-border bg-surface px-4 py-3 text-sm hover:bg-primary-soft">
          <span>
            <strong className="font-semibold">Analytics</strong>{' '}
            <span className="text-text-muted">Student, batch and paper performance.</span>
          </span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}

      <section className={card} aria-labelledby="content-heading">
        <div className={cardHead}>
          <h2 id="content-heading" className={cardTitle}>
            Your Question Bank
          </h2>
          <Link to="/question-bank" className={linkQuiet}>
            Open question bank
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <ErrorNotice
          error={stats.error}
          title="Couldn't Load Your Counts"
          onRetry={stats.refetch}
        />

        <div className="grid grid-cols-4 gap-3 max-[960px]:grid-cols-2">
          {TYPE_ORDER.map((type) => (
            <ContentTile
              key={type}
              type={type}
              count={stats.data?.byType?.[type] ?? 0}
              loading={stats.isPending}
              canWrite={canWrite && (!enabledTypes || enabledTypes.includes(type))}
              turnedOff={Boolean(enabledTypes) && !enabledTypes.includes(type)}
            />
          ))}
        </div>
      </section>

      {stats.data && stats.data.total > 0 && (
        <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5 max-[960px]:grid-cols-1">
          <SubjectBreakdown stats={stats.data} subjects={subjects.data ?? []} />
          <DifficultyMix stats={stats.data} />
        </div>
      )}
    </div>
  );
}

function HeroCard({ latest, loading, canWrite }) {
  if (loading) {
    return (
      <section
        className={cn(
          heroBase,
          'animate-[shimmer_1.4s_ease-in-out_infinite] bg-[linear-gradient(90deg,var(--color-hero)_25%,var(--color-hero-raised)_50%,var(--color-hero)_75%)] bg-size-[200%_100%]',
        )}
        aria-busy="true"
      />
    );
  }

  const title = latest
    ? toPlainText(latest.stem) || 'Image-Only Question'
    : canWrite
      ? 'Write Your First Question'
      : 'Browse the Question Bank';
  const subtitle = latest
    ? `${TYPE_META[latest.type]?.label} · ${latest.subjectId?.code ?? 'Subject'} · Last edited ${formatRelativeDay(latest.updatedAt)}`
    : canWrite
      ? 'Questions you add here can be reused across every exam, so you only write them once.'
      : 'Read questions across every subject while assembling exams.';

  return (
    <section className={cn(heroBase, 'bg-hero')} aria-labelledby="hero-title">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-hero-muted before:size-2 before:bg-primary before:content-['']">
          {latest ? 'Pick up where you left off' : 'Get started'}
        </p>
        <h2
          id="hero-title"
          className="line-clamp-2 text-2xl leading-[1.3] font-[650] tracking-[-0.02em]"
        >
          {title}
        </h2>
        <p className="text-[13px] text-hero-muted">{subtitle}</p>

        <div className="mt-3.5 flex flex-wrap gap-2.5">
          {latest ? (
            <Link to={`/question-bank/${refId(latest)}`} className={heroButton('primary')}>
              Continue
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to={canWrite ? '/question-bank/new' : '/question-bank'}
              className={heroButton('primary')}
            >
              {canWrite ? 'Add a question' : 'Open question bank'}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
          {latest && canWrite && (
            <Link to="/question-bank/new" className={heroButton('ghostDark')}>
              Create new
            </Link>
          )}
        </div>
      </div>

      <span className="inline-flex shrink-0 pr-3 max-sm:hidden" aria-hidden="true">
        <span className="inline-flex size-[76px] -rotate-6 items-center justify-center bg-hero-tile-bg text-hero-tile-fg shadow-[6px_8px_0_var(--color-hero-tile-shadow)]">
          <Layers size={34} strokeWidth={1.6} />
        </span>
      </span>
    </section>
  );
}

function ScopeStrip({ role, subjects, canWrite }) {
  let title;
  let detail;

  if (role === 'admin') {
    title = 'You Can Author Questions in Every Subject';
    detail = 'Admin access · Subjects are managed from the admin console';
  } else if (!canWrite) {
    title = 'You Can Read the Whole Question Bank';
    detail = 'Moderator access · Answer keys stay hidden from moderators';
  } else if (!subjects) {
    title = 'Loading Your Subjects…';
    detail = '';
  } else if (subjects.length === 0) {
    title = 'No Subjects Assigned Yet';
    detail = 'Ask your administrator to assign the subjects you teach';
  } else {
    title = `You Author Questions for ${subjects.map((subject) => subject.code).join(', ')}`;
    detail = 'Subject assignments are managed by your administrator';
  }

  return (
    <section className="flex items-center gap-3.5 border border-border bg-surface px-4 py-3.5 max-sm:flex-wrap">
      <span
        className={cn('inline-flex size-[38px] shrink-0 items-center justify-center', tone.blue)}
        aria-hidden="true"
      >
        <BookOpen size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={eyebrowStrong}>Your Teaching Scope</p>
        <p className="text-[15px] font-semibold">{title}</p>
        {detail && <p className="text-[12.5px] text-text-muted">{detail}</p>}
      </div>
      <Link to="/profile" className={button('accent', 'sm')}>
        View profile
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}

function ContentTile({ type, count, loading, canWrite, turnedOff = false }) {
  const meta = TYPE_META[type];
  const empty = !loading && count === 0;

  return (
    <div
      className={cn(
        'flex min-h-24 flex-col justify-between gap-3.5 border bg-surface p-3.5',
        empty ? 'border-dashed border-border-strong' : 'border-border',
      )}
    >
      <div className="flex items-center gap-2.5">
        <TypeIcon type={type} />
        <span className="font-semibold">{meta.label}</span>
      </div>

      {loading ? (
        <span className={cn(skeleton, 'h-[26px] w-12')} />
      ) : empty ? (
        canWrite ? (
          <Link
            to={`/question-bank/new?type=${type}`}
            className="inline-flex items-center gap-1.5 font-semibold text-text hover:text-accent-text"
          >
            <Plus size={14} aria-hidden="true" />
            Create
          </Link>
        ) : (
          <span className="text-[13px] text-text-subtle">
            {turnedOff ? 'Turned off by an admin' : 'None yet'}
          </span>
        )
      ) : (
        <Link
          to={`/question-bank?type=${type}`}
          className="group inline-flex items-baseline gap-1.5"
        >
          <span className="text-[26px] leading-none font-bold tracking-[-0.02em] group-hover:text-accent-text">
            {count}
          </span>
          <span className="text-[12.5px] text-text-muted">
            {count === 1 ? 'question' : 'questions'}
          </span>
        </Link>
      )}
    </div>
  );
}

function SubjectBreakdown({ stats, subjects }) {
  // Show assigned subjects with zero questions too: those are the gaps to fill.
  const rows = new Map(stats.bySubject.map((entry) => [entry.subjectId, entry]));
  for (const subject of subjects) {
    if (!rows.has(subject.id)) {
      rows.set(subject.id, {
        subjectId: subject.id,
        code: subject.code,
        name: subject.name,
        count: 0,
      });
    }
  }

  const entries = [...rows.values()].sort((a, b) => b.count - a.count);
  const max = Math.max(1, ...entries.map((entry) => entry.count));

  return (
    <section className={card} aria-labelledby="subjects-heading">
      <div className={cardHead}>
        <h2 id="subjects-heading" className={cardTitle}>
          By Subject
        </h2>
        <span className={muted}>{pluralize(stats.active, 'active question')}</span>
      </div>
      <ul className="flex flex-col gap-2.5">
        {entries.map((entry) => (
          <li
            key={entry.subjectId}
            className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,2fr)_32px] items-center gap-3"
          >
            <Link
              to={`/question-bank?subjectId=${entry.subjectId}`}
              className="group flex min-w-0 items-baseline gap-2"
            >
              <span className="text-[12.5px] font-[650]">{entry.code}</span>
              <span className="truncate text-text-muted group-hover:text-accent-text">
                {entry.name}
              </span>
            </Link>
            <span className="h-2 overflow-hidden bg-surface-muted" aria-hidden="true">
              <span
                className="block h-full min-w-0.5 bg-primary"
                style={{ width: `${(entry.count / max) * 100}%` }}
              />
            </span>
            <span className="text-right font-semibold tabular-nums">{entry.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DifficultyMix({ stats }) {
  const total = DIFFICULTIES.reduce((sum, level) => sum + (stats.byDifficulty[level] ?? 0), 0);

  return (
    <section className={card} aria-labelledby="difficulty-heading">
      <div className={cardHead}>
        <h2 id="difficulty-heading" className={cardTitle}>
          Difficulty Mix
        </h2>
        <span className={muted}>{stats.totalMarks} marks in total</span>
      </div>

      <div
        className="flex h-3 gap-0.5 overflow-hidden bg-surface-muted"
        role="img"
        aria-label="Questions by difficulty"
      >
        {DIFFICULTIES.map((level) => {
          const count = stats.byDifficulty[level] ?? 0;
          if (!count) return null;
          return (
            <span
              key={level}
              className={levelFill[level]}
              style={{ width: `${(count / total) * 100}%` }}
            />
          );
        })}
      </div>

      <ul className="flex flex-col gap-1">
        {DIFFICULTIES.map((level) => (
          <li key={level}>
            <Link
              to={`/question-bank?difficulty=${level}`}
              className="-mx-2 flex items-center gap-2.5 px-2 py-1.5 hover:bg-surface-muted"
            >
              <span className={cn('size-2.5', levelFill[level])} aria-hidden="true" />
              <span className="flex-1 capitalize">{level}</span>
              <span className="font-semibold tabular-nums">{stats.byDifficulty[level] ?? 0}</span>
            </Link>
          </li>
        ))}
      </ul>

      {stats.inactive > 0 && (
        <p className={cn(muted, small)}>
          {pluralize(stats.inactive, 'deactivated question')} kept for past exams.
        </p>
      )}
    </section>
  );
}
