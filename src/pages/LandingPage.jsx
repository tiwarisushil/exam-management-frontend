import { toPlainText } from '../lib/rich-text.js';
import { ArrowRight, Hourglass, ShieldCheck, Wifi } from 'lucide-react';
import { Link } from 'react-router';

import { homePathFor, useAuth } from '../auth/useAuth.js';
import { FullPageState } from '../components/FullPageState.jsx';
import { SquareClock } from '../components/SquareIcons.jsx';
import { BRAND } from '../config/brand.js';
import { PaperThumbnail } from '../features/exams/PaperThumbnail.jsx';
import { useLandingMockExams } from '../features/mock-exams/queries.js';
import { BrandMark } from '../layout/BrandMark.jsx';
import { formatDuration } from '../lib/format.js';
import {
  button, buttonBase, buttonVariants, card, cn, codeChip, muted, paperGrid, small, tone,
} from '../lib/ui.js';

export function LandingPage() {
  const { status, user } = useAuth();
  const landingMocks = useLandingMockExams();

  if (status === 'loading') return <FullPageState loading title="Loading" />;

  const signedIn = status === 'authenticated' && Boolean(user);
  const homePath = signedIn ? homePathFor(user) : null;
  const mocks = landingMocks.data ?? [];

  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="absolute inset-x-0 top-0 z-20 border-b border-white/15 text-hero-text">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
          <BrandMark to="/" large />
          <nav className="flex items-center gap-2">
            {signedIn ? (
              <Link to={homePath} className={button('primary', 'sm')}>
                Go to workspace
              </Link>
            ) : (
              <Link to="/login" className={button('secondary', 'sm')}>
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>

      <section className="relative flex min-h-screen flex-col justify-end overflow-hidden bg-hero text-hero-text">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_70%_20%,rgba(79,95,232,0.35),transparent_55%),radial-gradient(ellipse_50%_40%_at_10%_80%,rgba(15,118,110,0.22),transparent_50%),linear-gradient(180deg,transparent_40%,rgba(15,18,32,0.55)_100%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12] bg-[linear-gradient(rgba(238,240,248,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(238,240,248,0.5)_1px,transparent_1px)] bg-size-[48px_48px] mask-[radial-gradient(ellipse_70%_60%_at_50%_40%,#000_10%,transparent_75%)]"
          aria-hidden="true"
        />

        <div className="relative z-1 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 pb-24 pt-28 sm:px-8 sm:pb-28 sm:pt-32">
          <p className="mb-4 animate-auth-rise text-[12px] font-semibold tracking-[0.14em] text-hero-muted uppercase">
            {BRAND.name}
          </p>
          <h1 className="max-w-[14ch] animate-auth-rise text-[clamp(2.6rem,7vw,4.5rem)] leading-[1.02] font-bold tracking-[-0.045em]">
            Exams that hold at scale.
          </h1>
          <p className="mt-5 max-w-[36ch] animate-[auth-rise_480ms_cubic-bezier(0.22,1,0.36,1)_80ms_both] text-[clamp(1.05rem,2vw,1.25rem)] leading-[1.5] text-hero-muted">
            Sit timed papers with autosaved answers, or build and publish them from the teacher
            workspace.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3 animate-[auth-rise_520ms_cubic-bezier(0.22,1,0.36,1)_140ms_both]">
            {signedIn ? (
              <Link
                to={homePath}
                className={cn(
                  buttonBase,
                  buttonVariants.accent,
                  'h-12 px-5 text-[15px] shadow-[0_2px_0_#0a4f49]',
                )}
              >
                Open workspace
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                to="/login"
                className={cn(
                  buttonBase,
                  buttonVariants.accent,
                  'h-12 px-5 text-[15px] shadow-[0_2px_0_#0a4f49]',
                )}
              >
                Sign in
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {mocks.length > 0 && (
        <section className="border-b border-border bg-surface-muted/40">
          <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <h2 className="text-[clamp(1.6rem,3vw,2rem)] font-[650] tracking-[-0.03em]">
              Upcoming mock exams
            </h2>
            <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-text-muted">
              Practice papers featured by the admin team.
              {signedIn
                ? ' Enrol and start them any time from your workspace.'
                : ' Sign in with the account provided by your organisation.'}
            </p>
            <ul className={cn(paperGrid, 'mt-10')}>
              {mocks.map((mock) => (
                <li
                  key={mock.id}
                  className={cn(card, 'min-w-0 gap-3')}
                >
                  <PaperThumbnail url={mock.thumbnailUrl} />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[16px] font-semibold tracking-[-0.02em] wrap-anywhere">
                      {mock.title}
                    </h3>
                    {mock.description ? (
                      <p className={cn(muted, small, 'mt-1 line-clamp-2')}>
                        {toPlainText(mock.description)}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(mock.subjectIds ?? []).map((subject) => (
                        <span key={subject.id} className={cn(codeChip, tone.blue)}>
                          {subject.code}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 text-[13px] text-text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <SquareClock size={14} aria-hidden="true" />
                      Start any time
                    </span>
                    <span>
                      {formatDuration(mock.durationMinutes)}
                      {mock.totalMarks ? ` · ${mock.totalMarks} marks` : ''}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <Link to={signedIn ? homePath : '/login'} className={button('primary')}>
                {signedIn ? 'Open workspace' : 'Sign in to practise'}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-[1fr_1.1fr] md:items-center">
        <div>
          <h2 className="text-[clamp(1.6rem,3vw,2rem)] font-[650] tracking-[-0.03em]">
            Built for the same-time start.
          </h2>
          <p className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-text-muted">
            Papers are pre-published, answers land in Redis first, and grading runs after you submit
            — so the exam hall stays responsive when thousands join together.
          </p>
        </div>
        <ul className="grid gap-6 sm:grid-cols-3">
          {[
            {
              icon: Hourglass,
              title: 'Server timer',
              text: 'Your clock follows the server deadline, not the browser.',
            },
            {
              icon: Wifi,
              title: 'Autosave',
              text: 'Answers sync continuously; drafts survive a reload.',
            },
            {
              icon: ShieldCheck,
              title: 'One attempt',
              text: 'Start once, submit once — retries stay idempotent.',
            },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex flex-col gap-2 border-t border-border pt-4">
              <Icon className="text-primary-ink" size={22} strokeWidth={2} aria-hidden="true" />
              <h3 className="text-[15px] font-semibold">{title}</h3>
              <p className="text-[13.5px] leading-relaxed text-text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-[13px] text-text-muted sm:px-8">
          <span>{BRAND.name}</span>
          <div className="flex gap-4">
            {signedIn ? (
              <Link to={homePath} className="hover:text-text">
                Workspace
              </Link>
            ) : (
              <Link to="/login" className="hover:text-text">
                Staff &amp; student sign in
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
