import { Copy, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { ApiError } from '../../api/client.js';
import { ChipSelect } from '../../components/ChipSelect.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { useToast } from '../../components/Toast.jsx';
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
import { useClassCatalog, useCreateUser, useOrgBatches } from './queries.js';

const blank = () => ({
  fullName: '',
  email: '',
  password: generateTemporaryPassword(),
  batch: '',
  classes: [],
  newBatch: '',
});

export function CreateStudentDialog({ open, onClose, onCreated }) {
  const toast = useToast();
  const batches = useOrgBatches({ enabled: open });
  const classes = useClassCatalog();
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
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = 'Enter a valid email';
    if (!meetsPasswordPolicy(values.password)) {
      found.password = 'Use 10+ characters with upper and lower case letters and a number';
    }
    const batch = resolvedBatch();
    if (values.batch === '__new' && !batch) found.batch = 'Enter a new batch name';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      const student = await create.mutateAsync({
        role: 'student',
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        batch,
        classes: values.classes,
      });
      toast.success('Student account created', 'Share the temporary password securely.');
      setValues(blank());
      onCreated?.(student);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
        setErrors({ email: 'An account with this email already exists' });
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
      title="Add a student"
      description="They take exams in the student app. Batch membership controls which exams they can be assigned."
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
        <Field label="Email" error={errors.email}>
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

      <Field
        label="Temporary password"
        error={errors.password}
        hint="Generated for you. Copy it before creating the account."
      >
        {(props) => (
          <div className="flex items-center gap-1">
            <input
              {...props}
              className={cn(input, inputMono)}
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
      </Field>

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

      <div>
        <p className={fieldLabel}>Classes</p>
        <ChipSelect
          label="Classes"
          options={(classes.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
          value={values.classes}
          onChange={(ids) => set('classes', ids)}
          emptyText="No active classes."
        />
        {errors.classes && <p className={fieldError}>{errors.classes}</p>}
      </div>
    </FormDialog>
  );
}
