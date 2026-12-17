import { ExamIcon } from '../components/ExamIcon.jsx';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  GraduationCap,
  LockKeyhole,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserRound,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { SMARTTEST } from '../config/brand.js';
import { root } from '../api/client.js';
import { money } from './individual/bundle-price.js';
import { SubjectArt } from './SubjectArt.jsx';
import './sign-in-landing.css';

const login = (path) => '/login?' + new URLSearchParams({ from: '/exam/' + path });
const bundleLink = (b, test) =>
  '/individual/exam/bundles/' + b.id + (test ? '?test=' + test.id : '');
const shortTitle = (t) => t.title.split(' · ').at(-1);
const reserved = new Set(['individual', 'login', 'platform']);
async function loadCatalog({ signal }) {
  const res = await fetch(root + '/individual/catalog', { signal });
  if (!res.ok) throw new Error('Catalog unavailable');
  const { data } = await res.json();
  return data;
}
function Identity() {
  return (
    <a className="ep-brand" href="#top" aria-label={SMARTTEST.name}>
      <img src={SMARTTEST.logoUrl} alt="" width="42" height="42" />
      <span>
        Smart<span>Test</span>
      </span>
    </a>
  );
}
function Hero({ series, showAll }) {
  const [index, setIndex] = useState(0);
  const slides = series.map((b) => {
    const name = b.name.split(' · ')[0],
      split = name.lastIndexOf(' ');
    const trial = b.tests.find((t) => t.trial);
    return {
      tag: 'Featured test series',
      title: split > 0 ? name.slice(0, split) : name,
      accent: split > 0 ? name.slice(split + 1) : '',
      copy: b.tests.length + ' timed mock tests with scores and worked solutions.',
      action: trial ? 'Try free test' : 'View series',
      href: bundleLink(b, trial),
      secondary: 'View test series',
      target: '#series',
      image: b.thumbnailUrl,
    };
  });
  slides.push(
    {
      tag: 'Personalised practice',
      title: 'Build your own',
      accent: 'mock test',
      copy: 'Choose your topics, difficulty and time limit.',
      action: 'Build a test',
      href: login('practice/new'),
      secondary: 'Browse exams',
      target: '#exams',
    },
    {
      tag: 'Progress reports',
      title: 'Track your',
      accent: 'progress',
      copy: 'Review your scores and see which topics need more practice.',
      action: 'My analytics',
      href: login('analytics'),
      secondary: 'My results',
      target: login('results'),
    },
  );
  const current = index % slides.length;
  const slide = slides[current];
  return (
    <section
      className={'ep-hero ep-slide-' + (current % 3)}
      aria-label="Highlights"
      aria-roledescription="carousel"
    >
      <div className="ep-banner">
        <div key={slide.title} className="ep-copy" aria-live="polite">
          <div className="ep-kicker">
            <Trophy size={16} strokeWidth={2.4} />
            {slide.tag}
          </div>
          <h1>
            {slide.title}{' '}
            <span>
              {slide.accent}
              <svg viewBox="0 0 180 16" preserveAspectRatio="none" aria-hidden="true">
                <path
                  d="M4 12Q81 -2 176 8"
                  stroke="#ffb327"
                  strokeWidth="6"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p>{slide.copy}</p>
          <div className="ep-actions">
            <a className="ep-primary" href={slide.href}>
              {slide.action}
              <ArrowRight size={18} />
            </a>
            <a
              className="ep-outline"
              href={slide.target}
              onClick={slide.target === '#series' ? showAll : undefined}
            >
              {slide.secondary}
            </a>
          </div>
        </div>
        <div className="ep-scene" aria-hidden="true">
          <div className="ep-orbit" />
          <span className="ep-equation">x² + y²</span>
          <span className="ep-pi">π</span>
          <svg className="ep-plane" viewBox="0 0 90 98" fill="none">
            <path
              stroke="currentColor"
              strokeDasharray="4 5"
              strokeWidth="2"
              d="M1 93C75 89 43 43 25 69S74 74 66 29"
            />
            <path
              d="M34 10L85 3L66 45L57 24ZM57 24L85 3M57 24L50 35L51 20"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </svg>
          <img src={slide.image || '/exam-sprint.png'} alt="" fetchPriority="high" />
        </div>
      </div>
      {[-1, 1].map((step) => (
        <button
          key={step}
          className={'ep-turn ' + (step === 1 ? 'next' : 'prev')}
          aria-label={step === 1 ? 'Next highlight' : 'Previous highlight'}
          onClick={() => setIndex((current + step + slides.length) % slides.length)}
        >
          {step === 1 ? <ChevronRight /> : <ChevronLeft />}
        </button>
      ))}
      <div className="ep-dots">
        {slides.map((s, i) => (
          <button
            key={i}
            aria-label={'Show ' + s.title + ' ' + s.accent}
            aria-pressed={current === i}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </section>
  );
}
function TestSeries({ series, subjects, free, setFree, exam, reset }) {
  const artFor = (t) =>
    subjects.find(
      (s) =>
        t.subjectIds.includes(s.id) &&
        ['Algebra', 'Geometry', 'Statistics', 'Biology'].includes(s.name),
    )?.name ?? subjects.find((s) => t.subjectIds.includes(s.id))?.name;
  return (
    <section id="series" className="ep-section">
      <div className="ep-heading">
        <h2>{exam ? exam.name + ' mock test series' : 'Mock test series'}</h2>
        <div className="ep-switch">
          {['All tests', 'Free tests'].map((label, i) => (
            <button key={label} aria-pressed={free === !!i} onClick={() => setFree(!!i)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {exam && (
        <button type="button" className="ep-clear" onClick={reset}>
          All exams <X size={15} />
        </button>
      )}
      {!series.length && (
        <p className="ep-empty" role="status">
          {exam
            ? 'No test bundles have been published for ' + exam.name + ' yet.'
            : 'New test series will appear here when published.'}
        </p>
      )}
      {series.map((b) => (
        <article key={b.id} className="ep-collection">
          <div className="ep-series-heading">
            <h3>{b.name}</h3>
            <a href={bundleLink(b)}>
              View bundle · {money(b.amountMinor)} <ArrowRight size={16} />
            </a>
          </div>
          <div className="ep-tests">
            {b.tests.map((t, i) =>
              free && !t.trial ? null : (
                <a key={t.id} href={bundleLink(b, t)} className={'ep-test ep-test-' + (i % 3)}>
                  {t.thumbnailUrl ? (
                    <img className="w-full" loading="lazy" src={t.thumbnailUrl} alt={t.title} />
                  ) : (
                    <div className="ep-cover">
                      <div>
                        <small>MOCK TEST {String(i + 1).padStart(2, '0')}</small>
                        <h4>{shortTitle(t)}</h4>
                      </div>
                      <SubjectArt name={artFor(t)} />
                    </div>
                  )}
                  <div className="ep-facts">
                    <span>
                      <Clock3 />
                      {t.duration} min
                    </span>
                    <span>
                      <FileText />
                      {t.marks} marks
                    </span>
                  </div>
                  <div className="ep-start">
                    {t.trial ? (
                      <span>Free trial</span>
                    ) : (
                      <span className="locked">
                        <LockKeyhole size={13} />
                        Bundle
                      </span>
                    )}
                    <b>
                      {t.trial ? 'Try free' : 'View test'}
                      <ArrowRight size={15} />
                    </b>
                  </div>
                </a>
              ),
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
function SearchPanel({ categories, series, close, selectExam }) {
  const [q, setQ] = useState('');
  const items = [
    ...categories.map((c) => [c.name, '?exam=' + c.id + '#series', 'Exam', c]),
    ...series.flatMap((b) => [
      [b.name, bundleLink(b), 'Series'],
      ...b.tests.map((t) => [t.title, bundleLink(b, t), t.trial ? 'Free test' : 'Test']),
    ]),
  ].filter(([name]) => name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <button className="ep-close" onClick={close} aria-label="Close search">
        <X />
      </button>
      <h2>Search the catalogue</h2>
      <input
        type="search"
        autoFocus
        aria-label="Search catalogue"
        placeholder="Search exams, series or tests"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="ep-results">
        {items.map(([name, href, type, c]) => (
          <a
            key={href}
            href={href}
            onClick={
              c
                ? (e) => {
                    e.preventDefault();
                    close();
                    selectExam(c.id);
                  }
                : undefined
            }
          >
            {name}
            <small>{type}</small>
          </a>
        ))}
        {!items.length && <p>No matches. Try another exam or test name.</p>}
      </div>
    </>
  );
}
function Workspace({ close }) {
  const [error, setError] = useState('');
  function submit(e) {
    e.preventDefault();
    const code = new FormData(e.currentTarget).get('workspace').trim().toLowerCase();
    if (reserved.has(code)) {
      setError('Use the workspace code provided by your organisation.');
      return;
    }
    window.location.assign('/' + encodeURIComponent(code) + '/login');
  }
  return (
    <form onSubmit={submit}>
      <button
        type="button"
        className="ep-close"
        onClick={close}
        aria-label="Close workspace sign-in"
      >
        <X />
      </button>
      <Building2 size={30} />
      <h2>Organisation sign-in</h2>
      <p>For students and staff. Enter the code from your school’s sign-in link.</p>
      <label>
        Workspace code
        <input
          autoFocus
          required
          name="workspace"
          pattern="[a-zA-Z](?:[a-zA-Z0-9]|-){0,47}"
          placeholder="your-school"
          onChange={() => setError('')}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="ep-primary">
        Continue <ArrowRight size={17} />
      </button>
    </form>
  );
}
export function SignInLanding() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['public-catalog'],
    queryFn: loadCatalog,
    staleTime: 60000,
    retry: 1,
  });
  const { categories = [], subjects = [], series = [] } = data ?? {};
  const [params, setParams] = useSearchParams();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [free, setFree] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef(null);
  const org = params.get('role') === 'organisation';
  const exam = categories.find((c) => c.id === params.get('exam'));
  const matching = exam ? series.filter((b) => b.categoryIds?.includes(exam.id)) : series;
  function selectExam(id) {
    setParams(id ? { exam: id } : {}, { preventScrollReset: true });
    setFree(false);
    requestAnimationFrame(() =>
      document.getElementById('series')?.scrollIntoView({ block: 'start' }),
    );
  }
  function showAll(onlyFree = false) {
    if (exam) setParams({}, { preventScrollReset: true });
    setFree(onlyFree);
  }
  useEffect(() => {
    const modal = dialog.current;
    if (org || search) {
      modal.showModal();
      modal.querySelector('input')?.focus();
    } else modal.close();
  }, [org, search]);
  function close() {
    if (org) setParams(exam ? { exam: exam.id } : {}, { replace: true, preventScrollReset: true });
    setSearch(false);
  }
  function workspace() {
    setMenu(false);
    setParams(
      { ...(exam && { exam: exam.id }), role: 'organisation' },
      { preventScrollReset: true },
    );
  }
  return (
    <div className="ep" id="top">
      <header className="ep-header">
        <div className="ep-wrap ep-bar">
          <Identity />
          <nav className={menu ? 'open' : ''} aria-label="Main" onClick={() => setMenu(false)}>
            <a href="#top" className="ep-home">
              Home
            </a>
            <a href="#exams">
              Exams <ChevronDown size={15} />
            </a>
            <a href="/individual/exam/bundles">Bundles</a>
            <button onClick={workspace}>For Organisations</button>
          </nav>
          <div className="ep-tools">
            <button
              className="ep-search"
              onClick={() => {
                setSearch(true);
                setMenu(false);
              }}
              aria-label="Search"
            >
              <Search size={22} />
            </button>
            <a href="/login" className="ep-primary">
              <UserRound size={17} />
              Login
            </a>
            <button
              className="ep-menu"
              aria-label="Menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main className="ep-wrap">
        {isPending ? (
          <div className="ep-loading" role="status">
            Loading test series…
          </div>
        ) : (
          <Hero series={series} showAll={() => showAll()} />
        )}
        {isError && (
          <div role="alert" className="ep-error">
            The catalogue is unavailable. <button onClick={() => refetch()}>Retry</button>
          </div>
        )}
        {!isPending && !isError && (
          <>
            <section className="ep-section" id="exams">
              <div className="ep-heading">
                <h2>Select Your Exam</h2>
                {categories.length > 6 ? (
                  <button onClick={() => setExpanded(!expanded)}>
                    {expanded ? 'Show fewer' : 'View all exams'}
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <a href={login('practice/new')}>
                    Build a mock test <ArrowRight size={17} />
                  </a>
                )}
              </div>
              <div className="ep-exams">
                {categories.slice(0, expanded ? undefined : 6).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={exam?.id === c.id}
                    onClick={() => selectExam(exam?.id === c.id ? null : c.id)}
                  >
                    <ExamIcon icon={c.icon} />
                    <strong>{c.name}</strong>
                    {c.subtitle && <small>{c.subtitle}</small>}
                  </button>
                ))}
              </div>
              {!categories.length && <p>Exam categories will appear here when published.</p>}
            </section>
            <TestSeries
              series={matching}
              subjects={subjects}
              free={free}
              setFree={setFree}
              exam={exam}
              reset={() => selectExam(null)}
            />
          </>
        )}
        <section id="features" className="ep-more">
          <a href={login('ai-mock')}>
            <Sparkles />
            Create an AI mock
            <ArrowUpRight />
          </a>
          <a href={login('my-bundles')}>
            <BookOpen />
            My bundles
            <ArrowUpRight />
          </a>
          <a href={login('analytics')}>
            <GraduationCap />
            My analytics
            <ArrowUpRight />
          </a>
        </section>
      </main>
      <footer id="sign-in">
        <div className="ep-wrap">
          <Identity />
          <a href="/individual/register">Create account</a>
          <a href="/login">Individual login</a>
          <button id="organisations" onClick={workspace}>
            Organisation login
          </button>
          <a href="/platform">
            <ShieldCheck size={16} />
            Super Admin
          </a>
        </div>
      </footer>
      <dialog
        ref={dialog}
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
        aria-label={org ? 'Organisation sign-in' : 'Catalogue search'}
      >
        <div>
          {org ? (
            <Workspace close={close} />
          ) : search ? (
            <SearchPanel
              series={series}
              categories={categories}
              selectExam={selectExam}
              close={close}
            />
          ) : null}
        </div>
      </dialog>
    </div>
  );
}
