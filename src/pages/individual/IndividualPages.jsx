import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';

import { api } from '../../api/client.js';
import { PROFILE_KEY, useAuth } from '../../auth/AuthContext.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { signInLink } from '../../config/organisation.js';
import { attemptKeys } from '../../features/attempts/queries.js';
import { Breadcrumbs } from '../../layout/Breadcrumbs.jsx';
import { button, card, cn, control, page, pageSubtitle, pageTitle, select } from '../../lib/ui.js';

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

function AcademicFields({ curriculum, values, onChange, errors }) {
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
                ? `No ${label.toLowerCase()} selected`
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
  const { register, status } = useAuth();
  const curriculum = useCurriculum();
  const [academic, setAcademic] = useState({});
  const navigate = useNavigate();
  const submission = useMutation({
    mutationFn: (form) =>
      register({
        fullName: form.get('fullName'),
        email: form.get('email'),
        password: form.get('password'),
        academicProfile: profileFrom(form),
      }),
    onSuccess: () => navigate('/exam', { replace: true }),
  });

  if (status === 'authenticated') return <Navigate to="/exam" replace />;
  return (
    <main className={page}>
      <form
        className={card + ' mx-auto grid w-full max-w-xl gap-4'}
        onSubmit={(event) => {
          event.preventDefault();
          submission.mutate(new FormData(event.currentTarget));
        }}
      >
        <Breadcrumbs area="auth" />
        <h1 className={pageTitle}>Create an Individual account</h1>
        <label className="grid gap-1">
          Full name
          <input name="fullName" className={control} required autoComplete="name" />
        </label>
        <label className="grid gap-1">
          Email
          <input name="email" className={control} type="email" required autoComplete="email" />
        </label>
        <label className="grid gap-1">
          Password
          <input
            name="password"
            className={control}
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
          />
        </label>
        <ErrorNotice
          error={curriculum.error}
          title="Could not load academic options"
          onRetry={curriculum.refetch}
        />
        {curriculum.data && (
          <AcademicFields
            curriculum={curriculum.data}
            values={academic}
            onChange={(name, value) =>
              setAcademic((current) =>
                ({ ...current, [name]: value }),
              )
            }
          />
        )}
        <ErrorNotice error={submission.error} title="Could not create account" />
        <button
          className={button('primary')}
          disabled={submission.isPending || curriculum.isPending}
        >
          Create account
        </button>
        <Link to={signInLink} className="text-accent-text">
          Already registered? Sign in
        </Link>
      </form>
    </main>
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
          className="w-full max-w-3xl rounded-xl border border-border bg-surface shadow-xs"
          onSubmit={(event) => {
            event.preventDefault();
            if (dirty && !save.isPending) save.mutate(changes);
          }}
        >
          <div className="flex items-center gap-3 border-b border-border p-4 sm:px-5">
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-ink">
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-border bg-surface-muted/55 p-4 sm:px-5">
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
