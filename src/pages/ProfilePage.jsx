import { AcademicProfileCard } from './individual/IndividualPages.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, KeyRound, Lock, LogOut, Monitor, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

import { ApiError, api, decodeTokenClaims } from '../api/client.js';
import { authApi, profileApi } from '../api/endpoints.js';
import { PROFILE_KEY, useAuth } from '../auth/useAuth.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { DetailEditToggle } from '../components/DetailEditToggle.jsx';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { Field } from '../components/Field.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { UserAvatar } from '../components/UserAvatar.jsx';
import { useToast } from '../components/useToast.js';
import { DEFAULT_THEME_COLOR, ROLE_LABELS, workspaceColor } from '../config/brand.js';
import { TeacherProfileSummary } from '../features/admin/TeacherProfileFields.jsx';
import { describeDevice, formatDate, formatRelativeDay } from '../lib/format.js';
import {
  badge,
  button,
  card,
  cardHead,
  cn,
  dividedRow,
  emptyInline,
  fieldError,
  fieldGrid,
  fieldLabel,
  control,
  input,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  rowEnd,
  sectionTitle,
  small,
  stack,
  tone,
} from '../lib/ui.js';

const PERMISSION_LABELS = {
  'question:read': 'Read questions in your scope',
  'question:read_all': 'Read questions in every subject',
  'question:write': 'Write and edit questions',
  'subject:read': 'View the subject catalog',
  'subject:manage': 'Manage subjects',
  'user:manage': 'Manage user accounts',
  'exam:manage': 'Build exams',
  'exam:publish': 'Publish exams',
  'exam:assign': 'Assign exams to students',
  'mock_exam:manage': 'Create and edit mock exams',
  'mock_exam:publish_own': 'Publish your own mock exams to assigned batches',
  'mock_exam:results_own': 'View results and batch performance for your own mock exams',
  'mock_exam:publish': 'Publish mock exams',
  'mock_exam:landing': 'Feature mock exams on the landing page',
  'result:read_all': 'Read all results',
  'result:read_own': 'View your own published results',
  'result:publish': 'Publish results',
  'attempt:take': 'Sit assigned exams',
};

/** Mirrors backend/src/utils/validators.js passwordSchema. */
const PASSWORD_RULES = [
  { test: (value) => value.length >= 10, label: 'At least 10 characters' },
  { test: (value) => /[a-z]/.test(value), label: 'A lowercase letter' },
  { test: (value) => /[A-Z]/.test(value), label: 'An uppercase letter' },
  { test: (value) => /\d/.test(value), label: 'A number' },
];

export function ProfilePage() {
  const { user } = useAuth();

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>{user.role === 'individual' ? 'My Profile' : 'Profile'}</h1>
          <p className={pageSubtitle}>
            {user.role === 'individual'
              ? 'Your account, academic details and sign-in security.'
              : user.role === 'student'
              ? 'Your account details and sign-in security.'
              : 'Your account, teaching scope and sign-in security.'}
          </p>
        </div>
      </header>

      <section className="flex flex-row items-center gap-[18px] border border-border bg-surface p-5">
        <UserAvatar name={user.fullName} photo={user.photo} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-lg font-[650]">{user.fullName}</p>
          <p className={muted}>{user.email}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-[6px_14px]">
            <span className="inline-flex items-center bg-hero px-[9px] py-0.5 text-[11px] font-semibold whitespace-nowrap text-hero-text">
              {ROLE_LABELS[user.role] ?? user.role}
            </span>
            <span className={cn(muted, small)}>Member since {formatDate(user.createdAt)}</span>
            {user.lastLoginAt && (
              <span className={cn(muted, small)}>
                Last login {formatRelativeDay(user.lastLoginAt)}
              </span>
            )}
          </p>
        </div>
      </section>

      <DetailsCard user={user} />
      {user.role === 'individual' && <AcademicProfileCard />}
      {user.role === 'admin' && <OrganisationThemeCard />}
      {user.role !== 'individual' && <ScopeCard user={user} />}
      {user.role !== 'individual' && <PasswordCard />}
      <SessionsCard />
    </div>
  );
}

function OrganisationThemeCard() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: brand } = useQuery({ queryKey: ['branding'], enabled: false });
  const [draft, setDraft] = useState(null);
  const savedColor = workspaceColor(brand?.themeColor);
  const color = draft ?? savedColor;
  const save = useMutation({
    mutationFn: async (themeColor) => (await api.patch('/branding', { themeColor })).data,
    onSuccess: async (updated) => {
      await queryClient.cancelQueries({ queryKey: ['branding'] });
      queryClient.setQueryData(['branding'], updated);
      setDraft(null);
      toast.success('Organisation theme updated');
    },
  });
  const error = save.error?.fieldErrors?.themeColor ?? save.error?.message;

  function changeColor(next) {
    setDraft(next);
    save.reset();
  }

  return (
    <section className={card} aria-labelledby="organisation-theme-heading">
      <div>
        <h2 id="organisation-theme-heading" className={sectionTitle}>
          Organisation Theme
        </h2>
        <p className={cn(muted, 'mt-1')}>
          Choose the accent colour for everyone who uses this organisation’s workspace.
        </p>
      </div>
      <form
        className={stack}
        onSubmit={(event) => {
          event.preventDefault();
          if (color !== savedColor && !save.isPending) save.mutate(color);
        }}
      >
        <Field label="Theme colour" error={error && <span role="alert">{error}</span>}>
          {(props) => (
            <div className="flex items-center gap-2">
              <div className="w-16">
                <input
                  {...props}
                  className={cn(control, 'h-10 cursor-pointer p-1')}
                  type="color"
                  value={color}
                  disabled={save.isPending}
                  onChange={(event) => changeColor(event.target.value)}
                />
              </div>
              <span className={cn(muted, 'tabular-nums')}>{color.toUpperCase()}</span>
            </div>
          )}
        </Field>
        <div className={cn(rowEnd, 'flex-wrap')}>
          <button
            type="button"
            className={button('secondary')}
            onClick={() => changeColor(DEFAULT_THEME_COLOR)}
            disabled={save.isPending || color === DEFAULT_THEME_COLOR}
          >
            Use default colour
          </button>
          <button
            type="submit"
            className={button('primary')}
            disabled={save.isPending || color === savedColor}
          >
            {save.isPending ? 'Saving…' : 'Save theme'}
          </button>
        </div>
      </form>
    </section>
  );
}

function DetailsCard({ user }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user.fullName);
  const [error, setError] = useState(null);

  const save = useMutation({
    mutationFn: async (payload) => (await profileApi.update(payload)).data,
    onSuccess: (updated) => {
      queryClient.setQueryData(PROFILE_KEY, updated);
      toast.success('Profile updated');
      setEditing(false);
    },
    onError: (caught) => setError(caught.fieldErrors?.fullName ?? caught.message),
  });

  const trimmed = fullName.trim();
  const unchanged = trimmed === user.fullName;

  function cancelEditing() {
    setFullName(user.fullName);
    setError(null);
    setEditing(false);
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (trimmed.length < 2) {
      setError('Enter at least 2 characters');
      return;
    }
    setError(null);
    save.mutate({ fullName: trimmed });
  }

  return (
    <section className={card} aria-labelledby="details-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="details-heading" className={sectionTitle}>
          Personal Details
        </h2>
        <DetailEditToggle
          editing={editing}
          onEdit={() => setEditing(true)}
          onCancel={cancelEditing}
        />
      </div>

      <form className={stack} onSubmit={handleSubmit} noValidate>
        <fieldset className="flex flex-col gap-4 border-0 p-0" disabled={!editing}>
          <div className={fieldGrid}>
            <Field label="Full name" error={error}>
              {(props) => (
                <input
                  {...props}
                  className={input}
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    setError(null);
                  }}
                  maxLength={120}
                  autoComplete="name"
                />
              )}
            </Field>

            <Field label="Email" hint="Your login identity. Ask an administrator to change it.">
              {(props) => (
                <div className="relative flex items-center">
                  <input
                    {...props}
                    className={cn(control, 'h-10 pr-10 pl-3')}
                    value={user.email}
                    readOnly
                  />
                  <Lock
                    size={14}
                    className="absolute right-3.5 text-text-subtle"
                    aria-hidden="true"
                  />
                </div>
              )}
            </Field>
          </div>
        </fieldset>

        {user.role === 'teacher' && <TeacherProfileSummary account={user} />}

        {editing && (
          <div className={rowEnd}>
            <button type="button" className={button('secondary')} onClick={cancelEditing}>
              Cancel
            </button>
            <button
              type="submit"
              className={button('primary')}
              disabled={unchanged || save.isPending}
            >
              {save.isPending ? 'Saving…' : 'Save details'}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}

function ScopeCard({ user }) {
  const subjects = user.subjects ?? [];
  const permissions = user.permissions ?? [];
  const isStudent = user.role === 'student';

  return (
    <section className={card} aria-labelledby="scope-heading">
      <h2 id="scope-heading" className={sectionTitle}>
        {isStudent ? 'Exam Access' : 'Teaching Scope'}
      </h2>

      {isStudent && (
        <>
          <p className={cn(muted, small)}>
            Moderators assign exams to your batch. Ask an administrator if your batch code is wrong.
          </p>
          <div className={fieldGrid}>
            <div>
              <p className={fieldLabel}>Batch</p>
              <p className="mt-1.5 text-[14.5px] font-semibold text-text">
                {user.batch || 'Not set'}
              </p>
            </div>
          </div>
        </>
      )}

      {user.role === 'teacher' && (
        <>
          <p className={cn(muted, small)}>
            You can write questions for these subjects. Assignments are managed by your
            administrator.
          </p>
          {subjects.length === 0 ? (
            <p className={emptyInline}>No subjects assigned yet.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {subjects.map((subject) => (
                <li
                  key={subject.id ?? subject}
                  className="inline-flex items-center gap-2 border border-border bg-surface py-1.5 pr-3 pl-1.5"
                >
                  <span className={cn('px-2 py-0.5 text-xs font-bold', tone.blue)}>
                    {subject.code}
                  </span>
                  {subject.name}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <p className={cn(fieldLabel, 'mt-1')}>What your role allows</p>
      <ul className="grid grid-cols-2 gap-[8px_16px] max-sm:grid-cols-1">
        {permissions.map((permission) => (
          <li key={permission} className="flex items-center gap-2 text-text-muted">
            <ShieldCheck size={16} className="shrink-0 text-success" aria-hidden="true" />
            {PERMISSION_LABELS[permission] ?? permission}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PasswordCard() {
  const { endSession } = useAuth();
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});

  const change = useMutation({
    mutationFn: (payload) => authApi.changePassword(payload),
    // The server revokes every session, including this one.
    onSuccess: () => endSession('Password changed. Log in again with your new password.'),
    onError: (caught) => {
      if (caught instanceof ApiError && caught.code === 'INVALID_CREDENTIALS') {
        setErrors({ currentPassword: 'Current password is incorrect' });
      } else if (caught instanceof ApiError && caught.code === 'PASSWORD_REUSED') {
        setErrors({ newPassword: 'Choose a password different from your current one' });
      } else {
        setErrors({ form: caught.fieldErrors?.newPassword ?? caught.message });
      }
    },
  });

  const passed = PASSWORD_RULES.map((rule) => rule.test(values.newPassword));

  function set(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    const found = {};
    if (!values.currentPassword) found.currentPassword = 'Enter your current password';
    if (!passed.every(Boolean)) found.newPassword = 'Meet every requirement below';
    else if (values.newPassword === values.currentPassword) {
      found.newPassword = 'Choose a password different from your current one';
    }
    if (values.confirm !== values.newPassword) found.confirm = 'Passwords do not match';

    setErrors(found);
    if (Object.keys(found).length === 0) {
      change.mutate({ currentPassword: values.currentPassword, newPassword: values.newPassword });
    }
  }

  return (
    <section className={card} aria-labelledby="password-heading">
      <h2 id="password-heading" className={sectionTitle}>
        <KeyRound size={18} aria-hidden="true" />
        Password
      </h2>
      <p className={cn(muted, small)}>
        Changing it signs you out on every device, including this one.
      </p>

      <form className={stack} onSubmit={handleSubmit} noValidate>
        <Field label="Current password" error={errors.currentPassword}>
          {(props) => (
            <input
              {...props}
              className={input}
              type="password"
              autoComplete="current-password"
              value={values.currentPassword}
              onChange={(event) => set('currentPassword', event.target.value)}
            />
          )}
        </Field>

        <div className={fieldGrid}>
          <Field label="New password" error={errors.newPassword}>
            {(props) => (
              <input
                {...props}
                className={input}
                type="password"
                autoComplete="new-password"
                value={values.newPassword}
                onChange={(event) => set('newPassword', event.target.value)}
              />
            )}
          </Field>
          <Field label="Confirm new password" error={errors.confirm}>
            {(props) => (
              <input
                {...props}
                className={input}
                type="password"
                autoComplete="new-password"
                value={values.confirm}
                onChange={(event) => set('confirm', event.target.value)}
              />
            )}
          </Field>
        </div>

        <ul
          className="grid grid-cols-2 gap-[6px_16px] text-[12.5px] text-text-subtle max-sm:grid-cols-1"
          aria-label="Password requirements"
        >
          {PASSWORD_RULES.map((rule, index) => (
            <li
              key={rule.label}
              className={cn('flex items-center gap-1.5', passed[index] && 'text-success')}
            >
              <Check
                size={14}
                className={passed[index] ? undefined : 'opacity-35'}
                aria-hidden="true"
              />
              {rule.label}
            </li>
          ))}
        </ul>

        {errors.form && (
          <p className={fieldError} role="alert">
            {errors.form}
          </p>
        )}

        <div className={rowEnd}>
          <button type="submit" className={button('primary')} disabled={change.isPending}>
            {change.isPending ? 'Updating…' : 'Change password'}
          </button>
        </div>
      </form>
    </section>
  );
}

function SessionsCard() {
  const { endSession } = useAuth();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const currentSessionId = decodeTokenClaims(api.getAccessToken() ?? '').sid;

  const sessions = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: async () => (await authApi.sessions()).data,
  });

  const logoutAll = useMutation({
    mutationFn: () => authApi.logoutAll(),
    onSuccess: () => endSession('You have been signed out on every device.'),
    onError: (caught) => {
      setConfirm(false);
      toast.error('Could not sign out other devices', caught.message);
    },
  });

  const list = [...(sessions.data ?? [])].sort((a, b) => {
    if (a.sessionId === currentSessionId) return -1;
    if (b.sessionId === currentSessionId) return 1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  return (
    <section className={card} aria-labelledby="sessions-heading">
      <div className={cardHead}>
        <h2 id="sessions-heading" className={sectionTitle}>
          <Monitor size={18} aria-hidden="true" />
          Where You're Signed In
        </h2>
        {sessions.isFetching && <Spinner size={14} />}
      </div>

      <ErrorNotice
        error={sessions.error}
        title="Couldn't Load Sessions"
        onRetry={sessions.refetch}
      />

      <ul className="flex flex-col">
        {list.map((session) => (
          <li key={session.sessionId} className={cn('flex items-center gap-3 py-3', dividedRow)}>
            <Monitor size={18} className={muted} aria-hidden="true" />
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-semibold">
                {describeDevice(session.userAgent)}
                {session.sessionId === currentSessionId && (
                  <span className={cn(badge, tone.green)}>This device</span>
                )}
              </p>
              <p className={cn(muted, small)}>
                {session.ip ? `${session.ip} · ` : ''}Signed in{' '}
                {formatRelativeDay(session.createdAt)}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <div className={rowEnd}>
        <button
          type="button"
          className={button('secondary')}
          onClick={() => setConfirm(true)}
          disabled={list.length === 0}
        >
          <LogOut size={16} aria-hidden="true" />
          Sign out everywhere
        </button>
      </div>

      <ConfirmDialog
        open={confirm}
        title="Sign Out on Every Device?"
        description="All sessions end, including this one. You will need to log in again."
        confirmLabel="Sign out everywhere"
        tone="danger"
        busy={logoutAll.isPending}
        onConfirm={() => logoutAll.mutate()}
        onCancel={() => setConfirm(false)}
      />
    </section>
  );
}
