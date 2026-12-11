import {
  ArrowDownRight,
  ArrowRight,
  BookOpen,
  Building2,
  ChartColumn,
  ClipboardList,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Field } from '../components/Field.jsx';
import { BRAND } from '../config/brand.js';
import { INDIVIDUAL_LOGIN_PATH } from '../config/individual-navigation.js';
import './sign-in-landing.css';

const reservedWorkspaces = new Set(['individual', 'login', 'platform']);
const features = [
  {
    icon: ClipboardList,
    title: 'Build and run exams',
    description: 'Build papers from your question bank and schedule exams for classes or batches.',
  },
  {
    icon: BookOpen,
    title: 'Practise by topic',
    description: 'Create practice tests by topic and difficulty, or take published mock exams.',
  },
  {
    icon: ChartColumn,
    title: 'Review results',
    description: 'See your scores and track progress across attempts.',
  },
];

export function SignInLanding() {
  const [params] = useSearchParams();
  const organisationOpen = params.get('role') === 'organisation';
  const [error, setError] = useState('');
  const workspaceInput = useRef(null);

  useEffect(() => {
    if (organisationOpen) workspaceInput.current?.focus();
  }, [organisationOpen]);

  function openOrganisation(event) {
    event.preventDefault();
    const workspace = String(new FormData(event.currentTarget).get('workspace') ?? '')
      .trim()
      .toLowerCase();
    if (reservedWorkspaces.has(workspace)) {
      setError('Enter the workspace code from your organisation’s sign-in link.');
      workspaceInput.current?.focus();
      return;
    }
    window.location.assign('/' + encodeURIComponent(workspace) + '/login');
  }

  return (
    <div className="sign-in-landing" id="top">
      <header className="sign-in-landing__header">
        <div className="sign-in-landing__nav-row sign-in-landing__container">
          <a className="sign-in-landing__identity" href="#top">
            {BRAND.name}
          </a>
          <nav className="sign-in-landing__nav" aria-label="Main navigation">
            <a href="#top">Home</a>
            <a href="#features">Features</a>
            <a href="#organisations">For organisations</a>
          </nav>
          <a className="sign-in-landing__button" href="#sign-in">
            Sign in <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      </header>
      <main>
        <section
          className="sign-in-landing__hero sign-in-landing__container"
          aria-labelledby="landing-title"
        >
          <div className="sign-in-landing__hero-copy">
            <h1 id="landing-title">
              An exam workspace for <em>schools and learners.</em>
            </h1>
            <p>
              Build and schedule exams for your organisation, or practise on your own and track your
              results.
            </p>
            <div className="sign-in-landing__actions">
              <a className="sign-in-landing__button" href="#sign-in">
                Choose your sign-in <ArrowRight size={17} aria-hidden="true" />
              </a>
              <a
                className="sign-in-landing__button sign-in-landing__button--outline"
                href="#features"
              >
                Explore features
              </a>
            </div>
          </div>
          <div className="sign-in-landing__photo">
            <img
              src="/landing-study.jpg"
              width="1122"
              height="1402"
              fetchPriority="high"
              alt="A student writing practice answers at a library desk"
            />
          </div>
        </section>
        <section
          id="features"
          className="sign-in-landing__features"
          aria-labelledby="landing-features"
        >
          <div className="sign-in-landing__container">
            <h2 id="landing-features">From question bank to results</h2>
            <ul>
              {features.map(({ icon: Icon, title, description }) => (
                <li key={title}>
                  <span className="sign-in-landing__icon">
                    <Icon size={21} aria-hidden="true" />
                  </span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section
          id="organisations"
          className="sign-in-landing__container sign-in-landing__organisation-section"
          aria-labelledby="organisation-title"
        >
          <div>
            <h2 id="organisation-title">A dedicated workspace for your organisation</h2>
            <p>
              Staff can manage questions, assign papers to classes, and review results. Students
              sign in with the workspace code provided by their administrator.
            </p>
          </div>
          <Link
            className="sign-in-landing__button sign-in-landing__button--light"
            to="/?role=organisation#sign-in"
          >
            Organisation sign-in <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
        <section
          id="sign-in"
          className="sign-in-landing__content sign-in-landing__container"
          aria-labelledby="sign-in-title"
        >
          <div>
            <h2 id="sign-in-title">Choose your workspace</h2>
            <p>
              Ask your administrator for your organisation’s workspace code. For a new workspace,
              contact a Super Admin.
            </p>
          </div>
          <ul className="sign-in-landing__roles">
            <li>
              <a className="sign-in-landing__role" href={INDIVIDUAL_LOGIN_PATH}>
                <span className="sign-in-landing__icon">
                  <GraduationCap size={22} aria-hidden="true" />
                </span>
                <span>
                  <strong>Individual</strong>
                  <small>Practice, mock exams, and results</small>
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </a>
            </li>
            <li>
              <Link
                className="sign-in-landing__role sign-in-landing__role--organisation"
                to={organisationOpen ? '/#sign-in' : '/?role=organisation#sign-in'}
                preventScrollReset
                aria-expanded={organisationOpen}
                aria-controls="organisation-sign-in"
                onClick={() => setError('')}
              >
                <span className="sign-in-landing__icon">
                  <Building2 size={21} aria-hidden="true" />
                </span>
                <span>
                  <strong>Organisation</strong>
                  <small>Staff and students with a workspace code</small>
                </span>
                {organisationOpen ? (
                  <ArrowDownRight size={18} aria-hidden="true" />
                ) : (
                  <ArrowRight size={18} aria-hidden="true" />
                )}
              </Link>
              <div id="organisation-sign-in" hidden={!organisationOpen}>
                {organisationOpen && (
                  <form className="sign-in-landing__organisation" onSubmit={openOrganisation}>
                    <Field
                      label="Workspace code"
                      hint="Use the part before /login in your organisation’s sign-in link."
                      error={error}
                    >
                      {(props) => (
                        <div className="sign-in-landing__workspace">
                          <input
                            {...props}
                            ref={workspaceInput}
                            name="workspace"
                            pattern="[a-zA-Z](?:[a-zA-Z0-9]|-){0,47}"
                            placeholder="your-school"
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                            onChange={() => setError('')}
                            required
                          />
                          <button type="submit">Continue</button>
                        </div>
                      )}
                    </Field>
                  </form>
                )}
              </div>
            </li>
            <li>
              <a className="sign-in-landing__role sign-in-landing__role--admin" href="/platform">
                <span className="sign-in-landing__icon">
                  <ShieldCheck size={21} aria-hidden="true" />
                </span>
                <span>
                  <strong>Super Admin</strong>
                  <small>Platform administration</small>
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </a>
            </li>
          </ul>
        </section>
      </main>
      <footer className="sign-in-landing__footer">
        <div className="sign-in-landing__container">
          <a className="sign-in-landing__identity" href="#top">
            {BRAND.name}
          </a>
          <nav aria-label="Footer navigation">
            <a href="#features">Features</a>
            <a href="#sign-in">Sign in</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
