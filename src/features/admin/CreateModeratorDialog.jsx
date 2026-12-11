import { Copy, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { ApiError } from '../../api/client.js';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { useToast } from '../../components/useToast.js';
import { generateTemporaryPassword, meetsPasswordPolicy } from '../../lib/password.js';
import { cn, fieldGrid, iconButton, input, inputMono } from '../../lib/ui.js';
import { useCreateUser } from './queries.js';

const blank = () => ({
  fullName: '',
  email: '',
  password: generateTemporaryPassword(),
});

export function CreateModeratorDialog({ open, onClose, onCreated }) {
  const toast = useToast();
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

  async function submit() {
    const found = {};
    if (values.fullName.trim().length < 2) found.fullName = 'Enter the moderator’s full name';
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = 'Enter a valid email';
    if (!meetsPasswordPolicy(values.password)) {
      found.password = 'Use 10+ characters with upper and lower case letters and a number';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      const moderator = await create.mutateAsync({
        role: 'moderator',
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      toast.success('Moderator account created', 'Share the temporary password securely.');
      setValues(blank());
      onCreated?.(moderator);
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

  return (
    <FormDialog
      open={open}
      title="Add a moderator"
      description="Moderators assemble exams from the question bank, assign cohorts, and publish papers and results."
      submitLabel="Create moderator"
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
      </Field>
    </FormDialog>
  );
}
