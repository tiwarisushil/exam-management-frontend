import { Copy, KeyRound, LogOut, Monitor, RefreshCw, Trash2, UserX } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { ChipSelect } from '../../components/ChipSelect.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DetailEditToggle } from '../../components/DetailEditToggle.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useToast } from '../../components/useToast.js';
import { ROLE_LABELS } from '../../config/brand.js';
import { StudentAttemptHistory } from '../../features/admin/StudentAttemptHistory.jsx';
import {
  useClassCatalog,
  useDeleteUser,
  useOrgBatches,
  useRevokeUserSessions,
  useUpdateUser,
  useUser,
  useUserSessions,
} from '../../features/admin/queries.js';
import { describeDevice, formatDate, formatRelativeDay, initials } from '../../lib/format.js';
import { generateTemporaryPassword } from '../../lib/password.js';
import {
  avatar,
  button,
  card,
  cn,
  emptyInline,
  fieldHint,
  fieldLabel,
  input,
  muted,
  notice,
  noticeTitle,
  page,
  rowEnd,
  sectionTitle,
  select,
  small,
  strong,
} from '../../lib/ui.js';

/**
 * Shared detail page for students and moderators (teachers keep their own page
 * with subject/class assignment).
 */
export function StaffAccountDetailPage({ role, listPath }) {
  const { id } = useParams();
  const user = useUser(id);
  useBreadcrumbTitle(user.data?.role === role ? user.data.fullName : undefined);

  if (user.isPending) {
    return <FullPageState loading title={`Loading ${ROLE_LABELS[role] ?? role}`} />;
  }

  if (user.error || (user.data && user.data.role !== role)) {
    const missing = user.error?.status === 404 || (user.data && user.data.role !== role);
    return (
      <div className={page}>
        <div className={card}>
          <EmptyState
            icon={UserX}
            title={missing ? 'Account Not Found' : 'Could Not Load This Account'}
            description={
              missing
                ? 'The account may have been removed or is a different role.'
                : user.error?.message
            }
          />
        </div>
      </div>
    );
  }

  return <AccountDetail key={id} account={user.data} listPath={listPath} role={role} />;
}

function AccountDetail({ account, listPath, role }) {
  const toast = useToast();
  const update = useUpdateUser(account.id);
  const remove = useDeleteUser();
  const navigate = useNavigate();
  const batches = useOrgBatches({ enabled: role === 'student' });
  const classes = useClassCatalog({ includeArchived: true, enabled: role === 'student' });

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(account.fullName);
  const [batch, setBatch] = useState(account.batch ?? '');
  const [classIds, setClassIds] = useState(() => account.classes?.map(({ id }) => id) ?? []);
  const [registrationNumber, setRegistrationNumber] = useState(account.registrationNumber ?? '');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [clearDateOfBirth, setClearDateOfBirth] = useState(false);
  const [newBatch, setNewBatch] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [newPassword, setNewPassword] = useState(null);

  const nameChanged = fullName.trim() !== account.fullName;
  const resolvedBatch = batch === '__new' ? newBatch.trim() : batch.trim();
  const batchChanged = role === 'student' && resolvedBatch !== (account.batch ?? '');
  const currentClasses = account.classes?.map(({ id }) => id) ?? [];
  const classesChanged =
    role === 'student' &&
    (classIds.length !== currentClasses.length ||
      classIds.some((id) => !currentClasses.includes(id)));
  const registrationChanged = role === 'student' && registrationNumber.trim() !== (account.registrationNumber ?? '');
  const directIdentityChanged = registrationChanged || Boolean(dateOfBirth) || clearDateOfBirth;

  function cancelEditing() {
    setFullName(account.fullName);
    setBatch(account.batch ?? '');
    setClassIds(currentClasses);
    setRegistrationNumber(account.registrationNumber ?? '');
    setDateOfBirth('');
    setClearDateOfBirth(false);
    setNewBatch('');
    setEditing(false);
  }

  async function saveDetails() {
    const payload = {};
    if (nameChanged) payload.fullName = fullName.trim();
    if (batchChanged) payload.batch = resolvedBatch;
    if (classesChanged) payload.classes = classIds;
    if (registrationChanged) payload.registrationNumber = registrationNumber.trim() || null;
    if (dateOfBirth) payload.dateOfBirth = dateOfBirth;
    if (clearDateOfBirth) payload.dateOfBirth = null;

    try {
      await update.mutateAsync(payload);
      toast.success('Account updated');
      if (batch === '__new') {
        setBatch(resolvedBatch);
        setNewBatch('');
      }
      setEditing(false);
    } catch (error) {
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
        toast.success('Account moved to the recycle bin');
        navigate(listPath);
      }
    } catch (error) {
      toast.error('Action failed', error.message);
    } finally {
      setConfirm(null);
    }
  }

  const disabled = account.status === 'disabled';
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
          'They are signed out and the account moves to the recycle bin. You can restore it later.',
        label: 'Move to recycle bin',
        danger: true,
      },
    }[confirm] ?? {};

  const batchOptions = [...(batches.data ?? [])];
  const knownBatches = new Set(batchOptions.map((entry) => entry.name));
  if (account.batch && !knownBatches.has(account.batch)) {
    batchOptions.unshift({ name: account.batch });
  }
  const classOptions = new Map(
    (account.classes ?? []).map((item) => [item.id, { value: item.id, label: item.name }]),
  );
  for (const item of classes.data ?? []) {
    classOptions.set(item.id, {
      value: item.id,
      label: item.name,
      disabled: !item.isActive && !classIds.includes(item.id),
    });
  }

  return (
    <div className={page}>
      <section className="flex flex-row items-center gap-[18px] border border-border bg-surface p-5">
        <span className={avatar.xl} aria-hidden="true">
          {initials(account.fullName)}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-lg font-[650]">{account.fullName}</p>
          <p className={muted}>{account.email || 'Direct-link account · no platform sign-in'}</p>
          {role === 'student' && account.registrationNumber && (
            <p className={muted}>Registration number {account.registrationNumber}</p>
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <span className="inline-flex items-center bg-hero px-[9px] py-0.5 text-[11px] font-semibold whitespace-nowrap text-hero-text">
              {ROLE_LABELS[account.role] ?? account.role}
            </span>
            <StatusBadge status={account.status} />
            {account.batch && <span className={cn(muted, small)}>Batch {account.batch}</span>}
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
            Details
          </h2>
          <DetailEditToggle
            editing={editing}
            onEdit={() => setEditing(true)}
            onCancel={cancelEditing}
            editLabel={role === 'student' ? 'Edit student details' : 'Edit'}
          />
        </div>

        <fieldset className="flex flex-col gap-4 border-0 p-0" disabled={!editing}>
          <Field label="Full name">
            {(props) => (
              <input
                {...props}
                className={input}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                maxLength={120}
              />
            )}
          </Field>

          {role === 'student' && (
            <>
              <Field label="Registration number" optional>
                {(props) => <input {...props} className={input} value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} maxLength={40} />}
              </Field>
              <Field label="Date of birth" optional hint={account.hasDateOfBirth ? 'A date of birth is already saved. Leave blank to keep it.' : 'Used to verify direct-link exams.'}>
                {(props) => <input {...props} className={input} type="date" value={dateOfBirth} onChange={(event) => { setDateOfBirth(event.target.value); setClearDateOfBirth(false); }} />}
              </Field>
              {account.hasDateOfBirth && <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={clearDateOfBirth} onChange={(event) => { setClearDateOfBirth(event.target.checked); setDateOfBirth(''); }} />
                Clear saved date of birth
              </label>}
              <Field
                label="Batch"
                hint="Restricted batches are available when the student has a matching Class/Course."
              >
                {(props) => (
                  <select
                    {...props}
                    className={select}
                    value={batch}
                    onChange={(event) => setBatch(event.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {batchOptions.map((entry) => (
                      <option
                        key={entry.name}
                        value={entry.name}
                        disabled={Boolean(
                          entry.classIds?.length &&
                          !entry.classIds.some((id) => classIds.includes(id)),
                        )}
                      >
                        {entry.name}
                      </option>
                    ))}
                    <option value="__new">Create a new batch…</option>
                  </select>
                )}
              </Field>
              {batch === '__new' && (
                <Field label="New batch name">
                  {(props) => (
                    <input
                      {...props}
                      className={input}
                      value={newBatch}
                      onChange={(event) => setNewBatch(event.target.value)}
                      maxLength={50}
                    />
                  )}
                </Field>
              )}
              <div>
                <p className={fieldLabel}>Classes</p>
                <ChipSelect
                  label="Classes"
                  options={[...classOptions.values()]}
                  value={classIds}
                  onChange={setClassIds}
                  emptyText="No classes available."
                />
              </div>
            </>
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
                (!nameChanged && !batchChanged && !classesChanged && !directIdentityChanged) ||
                (batch === '__new' && !resolvedBatch) ||
                fullName.trim().length < 2
              }
            >
              {update.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        )}
      </section>

      {role === 'student' && <StudentAttemptHistory studentId={account.id} />}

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
              detail="Blocks login and signs them out."
              label="Disable"
              danger
              onClick={() => setConfirm('disable')}
            />
          )}
          <ActionRow
            title="Delete Account"
            detail="Signs them out and moves the account to the recycle bin."
            label="Delete"
            icon={Trash2}
            danger
            onClick={() => setConfirm('delete')}
          />
        </div>
        {role === 'student' && (
          <p className={cn(fieldHint, 'mt-2')}>
            Students with exam attempts or results cannot be purged from the recycle bin.
          </p>
        )}
      </section>

      <SessionsCard userId={account.id} label={ROLE_LABELS[role] ?? role} />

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

function SessionsCard({ userId, label }) {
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
        title={`Sign This ${label} Out Everywhere?`}
        description="Their sessions end now. An access token already issued keeps working until it expires."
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

export function StudentDetailPage() {
  return <StaffAccountDetailPage role="student" listPath="/admin/students" />;
}

export function ModeratorDetailPage() {
  return <StaffAccountDetailPage role="moderator" listPath="/admin/moderators" />;
}
