import { Copy, KeyRound, LogOut, Monitor, RefreshCw, Trash2, UserX } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { useAuth } from '../../auth/useAuth.js';
import { ChipSelect } from '../../components/ChipSelect.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DetailEditToggle } from '../../components/DetailEditToggle.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { UserAvatar } from '../../components/UserAvatar.jsx';
import { useToast } from '../../components/useToast.js';
import { ROLE_LABELS } from '../../config/brand.js';
import {
  useClassCatalog,
  useDeleteUser,
  useRevokeUserSessions,
  useSubjectCatalog,
  useUpdateUser,
  useUser,
  useUserSessions,
} from '../../features/admin/queries.js';
import {
  teacherProfileChanges,
  teacherProfileErrors,
  teacherProfileValues,
} from '../../features/admin/teacher-profile.js';
import {
  TeacherProfileFields,
  TeacherProfileSummary,
} from '../../features/admin/TeacherProfileFields.jsx';
import { describeDevice, formatDate, formatRelativeDay } from '../../lib/format.js';
import { generateTemporaryPassword } from '../../lib/password.js';
import {
  button,
  card,
  cn,
  emptyInline,
  field,
  fieldHint,
  fieldHintInline,
  fieldLabel,
  input,
  muted,
  notice,
  noticeTitle,
  page,
  rowEnd,
  sectionTitle,
  small,
  strong,
} from '../../lib/ui.js';

export function TeacherDetailPage() {
  const { id } = useParams();
  const user = useUser(id);
  useBreadcrumbTitle(user.data?.fullName);

  if (user.isPending) return <FullPageState loading title="Loading Teacher" />;

  if (user.error) {
    return (
      <div className={page}>
        <div className={card}>
          <EmptyState
            icon={UserX}
            title={user.error.status === 404 ? 'Teacher Not Found' : 'Could Not Load This Account'}
            description={
              user.error.status === 404 ? 'The account may have been removed.' : user.error.message
            }
          />
        </div>
      </div>
    );
  }

  return <TeacherDetail key={id} account={user.data} />;
}

function TeacherDetail({ account }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const subjects = useSubjectCatalog({ includeArchived: true });
  const classes = useClassCatalog({ includeArchived: true });
  const update = useUpdateUser(account.id);
  const remove = useDeleteUser();
  const navigate = useNavigate();
  const isSelf = account.id === me.id;
  const isTeacher = account.role === 'teacher';

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(account.fullName);
  const [profile, setProfile] = useState(() => teacherProfileValues(account));
  const [profileErrors, setProfileErrors] = useState({});
  const [photoPending, setPhotoPending] = useState(false);
  const [subjectIds, setSubjectIds] = useState(
    (account.subjects ?? []).map((subject) => subject.id ?? subject),
  );
  const [classIds, setClassIds] = useState((account.classes ?? []).map((item) => item.id ?? item));
  const [confirm, setConfirm] = useState(null);
  const [newPassword, setNewPassword] = useState(null);

  function resetDetails() {
    setFullName(account.fullName);
    setProfile(teacherProfileValues(account));
    setProfileErrors({});
    setPhotoPending(false);
    setSubjectIds((account.subjects ?? []).map((subject) => subject.id ?? subject));
    setClassIds((account.classes ?? []).map((item) => item.id ?? item));
  }

  function cancelEditing() {
    resetDetails();
    setEditing(false);
  }

  const activeIds = new Set(
    (subjects.data ?? []).filter((subject) => subject.isActive).map((subject) => subject.id),
  );
  const hasArchived = subjectIds.some((subjectId) => subjects.data && !activeIds.has(subjectId));
  const originalSubjects = (account.subjects ?? [])
    .map((subject) => subject.id ?? subject)
    .sort()
    .join();
  const subjectsChanged = [...subjectIds].sort().join() !== originalSubjects;
  const nameChanged = fullName.trim() !== account.fullName;
  const profileChanges = isTeacher ? teacherProfileChanges(profile, account) : {};
  const profileChanged = Object.keys(profileChanges).length > 0;

  const activeClassIds = new Set(
    (classes.data ?? []).filter((item) => item.isActive).map((item) => item.id),
  );
  const originalClasses = (account.classes ?? [])
    .map((item) => item.id ?? item)
    .sort()
    .join();
  const classesChanged = [...classIds].sort().join() !== originalClasses;

  async function saveDetails() {
    const errors = teacherProfileErrors(profile);
    setProfileErrors(errors);
    if (Object.keys(errors).length) return;

    const payload = { ...profileChanges };
    if (nameChanged) payload.fullName = fullName.trim();
    // The API only accepts active subjects; archived ones cannot be authored in anyway.
    if (subjectsChanged)
      payload.subjects = subjectIds.filter((subjectId) => activeIds.has(subjectId));
    if (classesChanged) payload.classes = classIds.filter((classId) => activeClassIds.has(classId));

    try {
      await update.mutateAsync(payload);
      toast.success(
        'Teacher updated',
        subjectsChanged
          ? 'Their sessions were signed out so the new subjects apply immediately.'
          : undefined,
      );
      setEditing(false);
    } catch (error) {
      setProfileErrors(error.fieldErrors ?? {});
      toast.error('Could not save changes', error.message);
    }
  }

  async function runConfirmed() {
    try {
      if (confirm === 'disable') {
        await update.mutateAsync({ status: 'disabled' });
        toast.success('Account disabled', 'They were signed out everywhere.');
      } else if (confirm === 'enable') {
        await update.mutateAsync({ status: 'active' });
        toast.success('Account re-enabled');
      } else if (confirm === 'password') {
        const password = generateTemporaryPassword();
        await update.mutateAsync({ password });
        setNewPassword(password);
      } else if (confirm === 'delete') {
        await remove.mutateAsync(account.id);
        toast.success('Account moved to the recycle bin', 'You can restore it from there.');
        navigate('/admin/teachers');
      }
    } catch (error) {
      toast.error('Action failed', error.message);
    } finally {
      setConfirm(null);
    }
  }

  const disabled = account.status === 'disabled';
  const nameField = (
    <Field label="Full name" error={profileErrors.fullName}>
      {(props) => (
        <input
          {...props}
          className={input}
          value={editing ? fullName : account.fullName}
          onChange={(event) => setFullName(event.target.value)}
          maxLength={120}
        />
      )}
    </Field>
  );

  // What the confirmation dialog says for each action; an empty object while it is closed.
  const copy =
    {
      disable: {
        title: `Disable ${account.fullName}?`,
        description: 'They are signed out immediately and cannot log in until re-enabled.',
        label: 'Disable',
        danger: true,
      },
      enable: {
        title: `Re-enable ${account.fullName}?`,
        description: 'They will be able to log in again.',
        label: 'Enable',
      },
      password: {
        title: `Reset ${account.fullName}'s Password?`,
        description:
          'A new temporary password is generated and shown once. Their current sessions end.',
        label: 'Reset password',
      },
      delete: {
        title: `Delete ${account.fullName}?`,
        description:
          'They are signed out and the account moves to the recycle bin. Their questions and exams stay where they are, and restoring the account brings it all back. To only block their login, disable the account instead.',
        label: 'Move to recycle bin',
        danger: true,
      },
    }[confirm] ?? {};

  return (
    <div className={page}>
      <section className="flex flex-row items-center gap-[18px] border border-border bg-surface p-5">
        <UserAvatar name={account.fullName} photo={account.photo} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-lg font-[650]">{account.fullName}</p>
          <p className={muted}>{account.email}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <span className="inline-flex items-center bg-hero px-[9px] py-0.5 text-[11px] font-semibold whitespace-nowrap text-hero-text">
              {ROLE_LABELS[account.role] ?? account.role}
            </span>
            <StatusBadge status={account.status} />
            <span className={cn(muted, small)}>Joined {formatDate(account.createdAt)}</span>
            <span className={cn(muted, small)}>
              Last login {account.lastLoginAt ? formatRelativeDay(account.lastLoginAt) : 'never'}
            </span>
          </p>
        </div>
      </section>

      <section className={card} aria-labelledby="details-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="details-heading" className={sectionTitle}>
            Details and Subjects
          </h2>
          <DetailEditToggle
            editing={editing}
            onEdit={() => {
              resetDetails();
              setEditing(true);
            }}
            onCancel={cancelEditing}
          />
        </div>

        <fieldset
          className="flex min-w-0 flex-col gap-4 border-0 p-0"
          disabled={!editing || update.isPending}
        >
          {isTeacher && editing ? (
            <TeacherProfileFields
              name={fullName}
              values={profile}
              errors={profileErrors}
              photoPending={photoPending}
              setPhotoPending={setPhotoPending}
              onChange={(field, value) => {
                setProfile((current) => ({ ...current, [field]: value }));
                setProfileErrors((current) => ({ ...current, [field]: undefined }));
              }}
            >
              {nameField}
              <Field label="Email">
                {(props) => <input {...props} className={input} value={account.email} readOnly />}
              </Field>
            </TeacherProfileFields>
          ) : (
            <>
              {nameField}
              {isTeacher && <TeacherProfileSummary account={account} />}
            </>
          )}

          {isTeacher && (
            <div className={field}>
              <span className={fieldLabel}>
                Subjects{' '}
                <span className={fieldHintInline}>Questions can only be authored in these</span>
              </span>
              <ChipSelect
                label="Subjects"
                disabled={!editing}
                options={(subjects.data ?? [])
                  .filter((subject) => subject.isActive || subjectIds.includes(subject.id))
                  .map((subject) => ({
                    value: subject.id,
                    label: subject.code,
                    title: subject.isActive ? subject.name : `${subject.name} (archived)`,
                    disabled: !subject.isActive && !subjectIds.includes(subject.id),
                  }))}
                value={subjectIds}
                onChange={setSubjectIds}
                emptyText="No subjects exist yet."
              />
              {editing && subjectsChanged && (
                <p className={fieldHint}>
                  Saving signs this teacher out so the change applies straight away.
                  {hasArchived && ' Archived subjects are dropped from their assignments.'}
                </p>
              )}
            </div>
          )}

          {isTeacher && (
            <div className={field}>
              <span className={fieldLabel}>
                Classes{' '}
                <span className={fieldHintInline}>Questions can only be tagged with these</span>
              </span>
              <ChipSelect
                label="Classes"
                disabled={!editing}
                options={(classes.data ?? [])
                  .filter((item) => item.isActive || classIds.includes(item.id))
                  .map((item) => ({
                    value: item.id,
                    label: item.code,
                    title: item.isActive ? item.name : `${item.name} (archived)`,
                    disabled: !item.isActive && !classIds.includes(item.id),
                  }))}
                value={classIds}
                onChange={setClassIds}
                emptyText="No classes exist yet. Create them under Classes."
              />
            </div>
          )}
        </fieldset>

        {editing && (
          <div className={rowEnd}>
            <button type="button" className={button('secondary')} onClick={cancelEditing}>
              Cancel
            </button>
            <button
              type="button"
              className={button('primary')}
              onClick={saveDetails}
              disabled={
                update.isPending ||
                photoPending ||
                (!nameChanged && !profileChanged && !subjectsChanged && !classesChanged) ||
                fullName.trim().length < 2
              }
            >
              {update.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        )}
      </section>

      <section className={card} aria-labelledby="security-heading">
        <h2 id="security-heading" className={sectionTitle}>
          <KeyRound size={18} aria-hidden="true" />
          Access
        </h2>

        {newPassword && (
          <NewPasswordNotice password={newPassword} onDismiss={() => setNewPassword(null)} />
        )}

        <div className="flex flex-col">
          <ActionRow
            title="Reset Password"
            detail="Sets a new temporary password and signs them out everywhere."
            label="Reset password"
            icon={RefreshCw}
            onClick={() => setConfirm('password')}
            disabled={isSelf}
          />
          {disabled ? (
            <ActionRow
              title="Re-enable Account"
              detail="They can log in again with their current password."
              label="Enable"
              onClick={() => setConfirm('enable')}
            />
          ) : (
            <ActionRow
              title="Disable Account"
              detail="Blocks login and signs them out. Their questions stay in the bank."
              label="Disable"
              danger
              onClick={() => setConfirm('disable')}
              disabled={isSelf}
            />
          )}
          <ActionRow
            title="Delete Account"
            detail="Signs them out and moves the account to the recycle bin. You can restore it."
            label="Delete"
            icon={Trash2}
            danger
            onClick={() => setConfirm('delete')}
            disabled={isSelf}
          />
        </div>
        {isSelf && (
          <p className={cn(muted, small)}>
            You can’t reset, disable or delete your own account here.
          </p>
        )}
      </section>

      <SessionsCard userId={account.id} />

      <ConfirmDialog
        open={confirm !== null}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.label}
        tone={copy.danger ? 'danger' : 'primary'}
        busy={update.isPending || remove.isPending}
        onConfirm={runConfirmed}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}

function NewPasswordNotice({ password, onDismiss }) {
  const toast = useToast();

  return (
    <div className={notice.info} role="status">
      <KeyRound size={18} aria-hidden="true" />
      <div>
        <p className={noticeTitle}>New Temporary Password</p>
        <p className="flex-1">
          Share it securely. It is shown only once:{' '}
          <code className="border border-info-border bg-surface px-1.5 py-0.5 select-all">
            {password}
          </code>
        </p>
      </div>
      <button
        type="button"
        className={button('secondary', 'sm')}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(password);
            toast.success('Password copied');
          } catch {
            toast.error('Could not copy', 'Select the password and copy it manually.');
          }
        }}
      >
        <Copy size={14} aria-hidden="true" />
        Copy
      </button>
      <button type="button" className={button('secondary', 'sm')} onClick={onDismiss}>
        Done
      </button>
    </div>
  );
}

function ActionRow({
  title,
  detail,
  label,
  icon: Icon,
  onClick,
  danger = false,
  disabled = false,
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border py-3 first:border-t-0 first:pt-0 max-sm:flex-wrap">
      <div>
        <p className={strong}>{title}</p>
        <p className={cn(muted, small)}>{detail}</p>
      </div>
      <button
        type="button"
        className={button(danger ? 'danger' : 'secondary', 'sm')}
        onClick={onClick}
        disabled={disabled}
      >
        {Icon && <Icon size={14} aria-hidden="true" />}
        {label}
      </button>
    </div>
  );
}

function SessionsCard({ userId }) {
  const toast = useToast();
  const sessions = useUserSessions(userId);
  const revoke = useRevokeUserSessions(userId);
  const [confirm, setConfirm] = useState(false);
  const list = sessions.data ?? [];

  return (
    <section className={card} aria-labelledby="sessions-heading">
      <h2 id="sessions-heading" className={sectionTitle}>
        <Monitor size={18} aria-hidden="true" />
        Active Sessions
      </h2>

      <ErrorNotice
        error={sessions.error}
        title="Couldn't Load Sessions"
        onRetry={sessions.refetch}
      />

      {list.length === 0 && !sessions.isPending ? (
        <p className={emptyInline}>Not signed in anywhere.</p>
      ) : (
        <ul className="flex flex-col">
          {list.map((session) => (
            <li
              key={session.sessionId}
              className="flex items-center gap-3 border-t border-border py-3 first:border-t-0 first:pt-0"
            >
              <Monitor size={18} className={muted} aria-hidden="true" />
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold">
                  {describeDevice(session.userAgent)}
                </p>
                <p className={cn(muted, small)}>
                  {session.ip ? `${session.ip} · ` : ''}Signed in{' '}
                  {formatRelativeDay(session.createdAt)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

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
        title="Sign This Teacher Out Everywhere?"
        description="Their sessions end now. An access token already issued keeps working until it expires (15 minutes by default)."
        confirmLabel="Sign out"
        tone="danger"
        busy={revoke.isPending}
        onConfirm={async () => {
          try {
            const result = await revoke.mutateAsync();
            toast.success(
              `Signed out of ${result.revoked} session${result.revoked === 1 ? '' : 's'}`,
            );
          } catch (error) {
            toast.error('Could not sign out', error.message);
          } finally {
            setConfirm(false);
          }
        }}
        onCancel={() => setConfirm(false)}
      />
    </section>
  );
}
