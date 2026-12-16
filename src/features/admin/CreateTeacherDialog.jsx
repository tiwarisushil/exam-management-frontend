import { Copy, RefreshCw } from 'lucide-react';
import { useRef, useState } from 'react';

import { ApiError } from '../../api/client.js';
import { ChipSelect } from '../../components/ChipSelect.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { useToast } from '../../components/useToast.js';
import { generateTemporaryPassword, meetsPasswordPolicy } from '../../lib/password.js';
import {
  cn,
  field,
  fieldError,
  fieldHintInline,
  fieldLabel,
  iconButton,
  input,
  inputMono,
} from '../../lib/ui.js';
import { useClassCatalog, useCreateUser, useSubjectCatalog } from './queries.js';
import {
  teacherProfileChanges,
  teacherProfileErrors,
  teacherProfileValues,
} from './teacher-profile.js';
import { TeacherProfileFields } from './TeacherProfileFields.jsx';

const blank = () => ({
  ...teacherProfileValues(),
  fullName: '',
  email: '',
  password: generateTemporaryPassword(),
  subjects: [],
  classes: [],
});

export function CreateTeacherDialog({ open, onClose, onCreated }) {
  const toast = useToast();
  const subjects = useSubjectCatalog();
  const classes = useClassCatalog();
  const create = useCreateUser();
  const nameInput = useRef(null);
  const [values, setValues] = useState(blank);
  const [photoPending, setPhotoPending] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);

  function set(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function showErrors(found) {
    setErrors(found);
    // In a long dialog the invalid field may be above the visible area.
    requestAnimationFrame(() => {
      nameInput.current?.form?.querySelector('[aria-invalid="true"]')?.focus();
    });
  }

  function close() {
    setValues(blank());
    setPhotoPending(false);
    setErrors({});
    setFormError(null);
    onClose();
  }

  async function submit() {
    setFormError(null);
    const found = teacherProfileErrors(values);
    if (values.fullName.trim().length < 2) found.fullName = 'Enter the teacher’s full name';
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = 'Enter a valid email';
    if (!meetsPasswordPolicy(values.password)) {
      found.password = 'Use 10+ characters with upper and lower case letters and a number';
    }
    if (Object.keys(found).length > 0) return showErrors(found);
    setErrors({});

    try {
      const teacher = await create.mutateAsync({
        role: 'teacher',
        ...teacherProfileChanges(values),
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        subjects: values.subjects,
        classes: values.classes,
      });
      toast.success('Teacher account created', 'Share the temporary password with them securely.');
      setValues(blank());
      onCreated?.(teacher);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
        showErrors({ email: 'An account with this email already exists' });
      } else if (error instanceof ApiError && error.code === 'UNKNOWN_SUBJECT') {
        setErrors({ subjects: 'One of the subjects was archived. Refresh and try again.' });
      } else {
        showErrors(error.fieldErrors ?? {});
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
      size="wide"
      title="Add a Teacher"
      description="The teacher will sign in with their email and temporary password."
      initialFocusRef={nameInput}
      submitLabel="Create teacher"
      submitDisabled={photoPending}
      busy={create.isPending}
      error={formError}
      onSubmit={submit}
      onClose={close}
    >
      <TeacherProfileFields
        name={values.fullName}
        values={values}
        errors={errors}
        onChange={set}
        photoPending={photoPending}
        setPhotoPending={setPhotoPending}
      >
        <Field label="Full name" error={errors.fullName}>
          {(props) => (
            <input
              {...props}
              ref={nameInput}
              className={input}
              maxLength={120}
              value={values.fullName}
              onChange={(event) => set('fullName', event.target.value)}
              autoComplete="off"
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
      </TeacherProfileFields>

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

      <div className={field}>
        <span className={fieldLabel}>
          Subjects <span className={fieldHintInline}>They can author questions for these</span>
        </span>
        <ChipSelect
          label="Subjects"
          options={(subjects.data ?? []).map((subject) => ({
            value: subject.id,
            label: subject.code,
            title: subject.name,
          }))}
          value={values.subjects}
          onChange={(next) => set('subjects', next)}
          emptyText="No active subjects yet. Create one first, or assign subjects later."
        />
        {errors.subjects && <p className={fieldError}>{errors.subjects}</p>}
      </div>

      <div className={field}>
        <span className={fieldLabel}>
          Classes <span className={fieldHintInline}>They can tag questions with these</span>
        </span>
        <ChipSelect
          label="Classes"
          options={(classes.data ?? []).map((item) => ({
            value: item.id,
            label: item.code,
            title: item.name,
          }))}
          value={values.classes}
          onChange={(next) => set('classes', next)}
          emptyText="No classes yet. Create them under Classes, or assign them later."
        />
      </div>
    </FormDialog>
  );
}
