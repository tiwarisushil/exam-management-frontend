import { ChevronDown, Copy, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { ApiError } from '../../api/client.js';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { useToast } from '../../components/useToast.js';
import { generateTemporaryPassword, meetsPasswordPolicy } from '../../lib/password.js';
import {
  cn,
  fieldError,
  fieldGrid,
  fieldLabel,
  iconButton,
  input,
  inputMono,
  select,
} from '../../lib/ui.js';
import { useBoardCatalog, useClassCatalog, useCreateUser, useOrgBatches } from './queries.js';

const blank = () => ({
  fullName: '',
  email: '',
  password: generateTemporaryPassword(),
  batch: '',
  boardId: '',
  classes: [],
  newBatch: '',
  registrationNumber: '',
  dateOfBirth: '',
});

export function CreateStudentDialog({ open, onClose, onCreated }) {
  const toast = useToast();
  const batches = useOrgBatches({ enabled: open });
  const classes = useClassCatalog();
  const boards = useBoardCatalog({ enabled: open });
  const create = useCreateUser();
  const [values, setValues] = useState(blank);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);

  function set(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function close() {
    setValues(blank());
    setErrors({});
    setFormError(null);
    onClose();
  }

  function resolvedBatch() {
    if (values.batch === '__new') return values.newBatch.trim();
    return values.batch.trim();
  }

  async function submit() {
    const found = {};
    if (values.fullName.trim().length < 2) found.fullName = 'Enter the student’s full name';
    if (values.email.trim() && !/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = 'Enter a valid email';
    if (values.email.trim() && !meetsPasswordPolicy(values.password)) {
      found.password = 'Use 10+ characters with upper and lower case letters and a number';
    }
    if (!values.email.trim() && !(values.registrationNumber.trim() && values.dateOfBirth)) {
      found.email = 'Add email for platform sign-in, or registration number and date of birth for direct exams';
    }
    if (values.dateOfBirth && !values.registrationNumber.trim()) found.registrationNumber = 'Required when date of birth is set';
    const batch = resolvedBatch();
    if (values.batch === '__new' && !batch) found.batch = 'Enter a new batch name';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      const student = await create.mutateAsync({
        role: 'student',
        fullName: values.fullName.trim(),
        ...(values.email.trim() && { email: values.email.trim().toLowerCase(), password: values.password }),
        batch,
        classes: values.classes,
        ...(values.registrationNumber.trim() && { registrationNumber: values.registrationNumber.trim() }),
        ...(values.dateOfBirth && { dateOfBirth: values.dateOfBirth }),
        ...(values.boardId && { boardId: values.boardId }),
      });
      toast.success('Student account created', values.email.trim() ? 'Share the temporary password securely.' : 'This account can enter assigned direct-link exams.');
      setValues(blank());
      onCreated?.(student);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
        setErrors({ email: 'An account with this email already exists' });
      } else if (error instanceof ApiError && error.code === 'REGISTRATION_NUMBER_TAKEN') {
        setErrors({ registrationNumber: 'This registration number already exists' });
      } else {
        setErrors(error.fieldErrors ?? {});
        setFormError(error.message);
      }
    }
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(values.password);
      toast.success('Password copied');
    } catch {
      toast.error('Could not copy', 'Select the password and copy it manually.');
    }
  }

  const batchOptions = batches.data ?? [];

  return (
    <FormDialog
      open={open}
      title="Add a Student"
      size="wide"
      description="Email and password are needed for platform sign-in. Registration number and date of birth enable direct-link exams."
      submitLabel="Create student"
      busy={create.isPending}
      error={formError}
      onSubmit={submit}
      onClose={close}
    >
      <div className={fieldGrid}>
        <Field label="Full name" error={errors.fullName}>
          {(props) => (
            <input
              {...props}
              className={input}
              value={values.fullName}
              onChange={(event) => set('fullName', event.target.value)}
              autoComplete="off"
              autoFocus
            />
          )}
        </Field>
        <Field label="Email" optional error={errors.email}>
          {(props) => (
            <input
              {...props}
              className={input}
              type="email"
              value={values.email}
              onChange={(event) => set('email', event.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
      </div>

      <div className={fieldGrid}>
        <Field label="Registration number" optional error={errors.registrationNumber}>
          {(props) => <input {...props} className={input} value={values.registrationNumber} onChange={(event) => set('registrationNumber', event.target.value)} maxLength={40} />}
        </Field>
        <Field label="Date of birth" optional error={errors.dateOfBirth} hint="Used only to verify direct-link exam access.">
          {(props) => <input {...props} className={input} type="date" value={values.dateOfBirth} onChange={(event) => set('dateOfBirth', event.target.value)} />}
        </Field>
      </div>

      {values.email.trim() && <Field
        label="Temporary password"
        error={errors.password}
        hint="Generated for you. Copy it before creating the account."
      >
        {(props) => (
          <div className="flex items-center gap-1">
            <input
              {...props}
              className={cn(input, inputMono, 'min-w-0')}
              value={values.password}
              onChange={(event) => set('password', event.target.value)}
              autoComplete="new-password"
            />
            <button
              type="button"
              className={iconButton}
              onClick={copyPassword}
              aria-label="Copy password"
              title="Copy"
            >
              <Copy size={16} />
            </button>
            <button
              type="button"
              className={iconButton}
              onClick={() => set('password', generateTemporaryPassword())}
              aria-label="Generate a new password"
              title="Generate another"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        )}
      </Field>}

      <Field label="Board" optional error={errors.boardId || boards.error?.message}>
        {(props) => (
          <select
            {...props}
            className={select}
            value={values.boardId}
            disabled={boards.isPending || boards.isError}
            onChange={(event) => set('boardId', event.target.value)}
          >
            <option value="">{boards.isPending ? 'Loading boards…' : 'Unassigned'}</option>
            {(boards.data ?? []).map((board) => (
              <option key={board.id} value={board.id}>
                {board.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <div>
        <p className={fieldLabel}>Classes</p>
        <details className="relative">
          <summary
            aria-label="Classes"
            className={cn(
              input,
              'flex cursor-pointer list-none items-center justify-between gap-2',
            )}
          >
            <span className="truncate">
              {(classes.data ?? [])
                .filter((item) => values.classes.includes(item.id))
                .map((item) => item.name)
                .join(', ') || 'Select classes'}
            </span>
            <ChevronDown size={16} className="shrink-0" aria-hidden="true" />
          </summary>
          <div className="mt-1 grid max-h-40 gap-2 overflow-y-auto border border-border bg-surface p-3">
            {(classes.data ?? []).map((item) => (
              <label key={item.id} className="flex min-w-0 items-start gap-2 wrap-anywhere">
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={values.classes.includes(item.id)}
                  onChange={(event) =>
                    set(
                      'classes',
                      event.target.checked
                        ? [...values.classes, item.id]
                        : values.classes.filter((id) => id !== item.id),
                    )
                  }
                />
                {item.name}
              </label>
            ))}
            {!classes.data?.length && (
              <p className="text-sm text-text-muted">
                {classes.isPending
                  ? 'Loading classes…'
                  : classes.isError
                    ? 'Could not load classes.'
                    : 'No active classes.'}
              </p>
            )}
          </div>
        </details>
        {errors.classes && <p className={fieldError}>{errors.classes}</p>}
      </div>

      <Field
        label="Batch"
        optional
        hint="Select a Class/Course to make matching restricted batches available."
        error={values.batch === '__new' ? undefined : errors.batch}
      >
        {(props) => (
          <select
            {...props}
            className={select}
            value={values.batch}
            onChange={(event) => set('batch', event.target.value)}
          >
            <option value="">Unassigned</option>
            {batchOptions.map((entry) => (
              <option
                key={entry.name}
                value={entry.name}
                disabled={Boolean(
                  entry.classIds?.length &&
                  !entry.classIds.some((id) => values.classes.includes(id)),
                )}
              >
                {entry.name} · {entry.studentCount} student
                {entry.studentCount === 1 ? '' : 's'}
              </option>
            ))}
            <option value="__new">Create a new batch…</option>
          </select>
        )}
      </Field>

      {values.batch === '__new' && (
        <Field label="New batch name" error={errors.batch} hint="e.g. 2026-A or NEET-May">
          {(props) => (
            <input
              {...props}
              className={input}
              value={values.newBatch}
              onChange={(event) => set('newBatch', event.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
      )}
    </FormDialog>
  );
}
