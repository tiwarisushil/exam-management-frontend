import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';

import { api } from '../../api/client.js';
import { authApi } from '../../api/endpoints.js';
import { PROFILE_KEY, useAuth } from '../../auth/useAuth.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { signInLink } from '../../config/organisation.js';
import {
  individualLoginDestination,
  individualReturnSearch,
} from '../../config/individual-navigation.js';
import { attemptKeys } from '../../features/attempts/queries.js';
import { Breadcrumbs } from '../../layout/Breadcrumbs.jsx';
import { button, cn, page, pageSubtitle, pageTitle, select } from '../../lib/ui.js';
import { AuthLayout } from '../AuthLayout.jsx';
import { IndividualOtpForm } from './IndividualOtpForm.jsx';

const dimensions = [
  ['classId', 'Class/Course', 'classes'],
  ['boardId', 'Board', 'boards'],
];

function useCurriculum() {
  return useQuery({
    queryKey: ['individual-curriculum'],
    queryFn: async () => (await api.get('/curriculum', { auth: false })).data,
  });
}

function AcademicFields({ curriculum, values, onChange, errors, emptyLabel }) {
  return dimensions.map(([field, label, key]) => {
    const options = curriculum[key] ?? [];
    const value = values?.[field] ?? '';
    const unavailable = value && !options.some((option) => option._id === value);
    const hasChoices = options.length > 0 || Boolean(value);

    return (
      <Field key={field} label={label} error={errors?.[field]}>
        {(props) => (
          <select
            {...props}
            name={field}
            className={cn(
              select,
              'disabled:cursor-default disabled:border-border disabled:bg-none disabled:text-text-muted',
            )}
            value={onChange ? value : undefined}
            onChange={onChange ? (event) => onChange(field, event.target.value || null) : undefined}
            disabled={!hasChoices}
          >
            <option value="">
              {hasChoices
                ? (emptyLabel ?? `No ${label.toLowerCase()} selected`)
                : `No ${key} available`}
            </option>
            {unavailable && (
              <option value={value} disabled>
                Previous selection unavailable
              </option>
            )}
            {options.map((option) => (
              <option key={option._id} value={option._id}>
                {option.name}
              </option>
            ))}
          </select>
        )}
      </Field>
    );
  });
}

function profileFrom(form) {
  return Object.fromEntries(dimensions.map(([field]) => [field, form.get(field) || null]));
}

export function IndividualSignupPage() {
  const { login, status } = useAuth();
  const curriculum = useCurriculum();
  const [academic, setAcademic] = useState({});
  const [fields, setFields] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const { search } = useLocation();
  const destination = individualLoginDestination(search);
  const footer = (
    <p>
      Already have an account?{' '}
      <Link to={signInLink + individualReturnSearch(search)} reloadDocument>
        Sign in
      </Link>
    </p>
  );
  const submission = useMutation({
    mutationFn: authApi.registerIndividual,
    onSuccess: ({ data }) => setChallenge(data),
  });
  const verify = useMutation({
    mutationFn: (code) => login({ challengeId: challenge.challengeId, code }),
    onSuccess: () => window.location.replace(destination),
  });

  if (status === 'authenticated' && !challenge) return <Navigate to="/exam" replace />;
  if (challenge) {
    return (
      <AuthLayout title="Verify your email" footer={footer}>
        <IndividualOtpForm
          key={challenge.challengeId}
          email={fields.email}
          error={verify.error || submission.error}
          busy={verify.isPending || submission.isPending}
          onVerify={verify.mutate}
          onResend={() => {
            verify.reset();
            submission.mutate(fields);
          }}
          onEdit={() => {
            setChallenge(null);
            verify.reset();
            submission.reset();
          }}
          submitLabel="Create account"
        />
      </AuthLayout>
    );
  }
  return (
    <AuthLayout
      title="Create an Individual account"
      description="We’ll email you a code to verify your address."
      footer={footer}
    >
      <form
        className="auth-page__fields"
        onSubmit={(event) => {
          event.preventDefault();
          if (submission.isPending) return;
          const form = new FormData(event.currentTarget);
          const payload = {
            fullName: form.get('fullName'),
            email: String(form.get('email')).trim(),
            academicProfile: profileFrom(form),
          };
          setFields(payload);
          submission.mutate(payload);
        }}
      >
        <Field label="Full name">
          {(props) => (
            <input
              {...props}
              name="fullName"
              className="auth-page__control"
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              placeholder="Your name"
              defaultValue={fields?.fullName}
            />
          )}
        </Field>
        <Field label="Email address">
          {(props) => (
            <input
              {...props}
              name="email"
              className="auth-page__control"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              defaultValue={fields?.email}
            />
          )}
        </Field>
        <ErrorNotice
          error={curriculum.error}
          title="Could not load academic options"
          onRetry={curriculum.refetch}
        />
        {curriculum.data && (
          <fieldset className="auth-page__academic">
            <legend>
              Academic details <span>Optional</span>
            </legend>
            <div>
              <AcademicFields
                curriculum={curriculum.data}
                values={academic}
                emptyLabel="Not selected"
                onChange={(name, value) =>
                  setAcademic((current) => ({ ...current, [name]: value }))
                }
              />
            </div>
          </fieldset>
        )}
        <ErrorNotice error={submission.error} title="Could not create account" />
        <button
          type="submit"
          className="auth-page__primary"
          disabled={submission.isPending || curriculum.isPending}
        >
          {submission.isPending ? 'Requesting code…' : 'Send verification code'}
          {!submission.isPending && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>
    </AuthLayout>
  );
}

export function AcademicProfilePage() {
  const { user } = useAuth();
  const curriculum = useCurriculum();
  const client = useQueryClient();
  const [edits, setEdits] = useState({});
  const saved = user.academicProfile ?? {};
  const changes = Object.fromEntries(
    Object.entries(edits).filter(([name, value]) => (saved[name] ?? null) !== value),
  );
  const dirty = Object.keys(changes).length > 0;
  const save = useMutation({
    mutationFn: (data) => api.patch('/academic-profile', data),
    onSuccess: async ({ data }) => {
      client.setQueryData(
        PROFILE_KEY,
        (profile) => profile && { ...profile, academicProfile: data },
      );
      setEdits({});
      await Promise.all([
        client.invalidateQueries({ queryKey: attemptKeys.catalog }),
        client.invalidateQueries({ queryKey: attemptKeys.mine }),
      ]);
    },
  });

  function updateField(name, value) {
    setEdits((current) => {
      const next = { ...current, [name]: value };
      return Object.fromEntries(
        Object.entries(next).filter(([key, choice]) => (saved[key] ?? null) !== choice),
      );
    });
    if (save.isError || save.isSuccess) save.reset();
  }

  function discardChanges() {
    setEdits({});
    save.reset();
  }

  return (
    <div className={page}>
      <header>
        <h1 className={pageTitle}>Academic profile</h1>
        <p className={pageSubtitle}>
          Your academic details help determine which mocks appear in your catalog.
        </p>
      </header>
      <ErrorNotice
        error={curriculum.error}
        title="Could not load academic options"
        onRetry={curriculum.refetch}
      />
      {curriculum.isPending && <FullPageState loading title="Loading academic options" />}
      {curriculum.data && (
        <form
          aria-labelledby="academic-details-title"
          className="w-full max-w-3xl border border-border bg-surface shadow-xs"
          onSubmit={(event) => {
            event.preventDefault();
            if (dirty && !save.isPending) save.mutate(changes);
          }}
        >
          <div className="flex items-center gap-3 border-b border-border p-4 sm:px-5">
            <span className="grid size-9 shrink-0 place-items-center bg-primary-soft text-primary-ink">
              <GraduationCap size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 id="academic-details-title" className="text-base font-semibold">
                Study details
              </h2>
              <p className="text-sm text-text-muted">All fields are optional.</p>
            </div>
          </div>
          <div className="grid gap-4 p-4 sm:p-5">
            <fieldset
              className="grid min-w-0 gap-x-5 gap-y-4 sm:grid-cols-2"
              disabled={save.isPending}
            >
              <legend className="sr-only">Academic options</legend>
              <AcademicFields
                curriculum={curriculum.data}
                values={{ ...saved, ...changes }}
                onChange={updateField}
                errors={save.error?.fieldErrors}
              />
            </fieldset>
            <ErrorNotice error={save.error} title="Could not save academic profile" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/55 p-4 sm:px-5">
            <p
              className={cn(
                'text-sm',
                save.isSuccess && !dirty ? 'text-tone-green-fg' : 'text-text-muted',
              )}
              role="status"
            >
              {!save.isPending &&
                (dirty ? 'Unsaved changes' : save.isSuccess && 'Academic profile saved')}
            </p>
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              {dirty && (
                <button
                  type="button"
                  className={button('secondary')}
                  disabled={save.isPending}
                  onClick={discardChanges}
                >
                  Discard changes
                </button>
              )}
              <button
                type="submit"
                className={button('primary')}
                disabled={!dirty || save.isPending}
              >
                {save.isPending ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
