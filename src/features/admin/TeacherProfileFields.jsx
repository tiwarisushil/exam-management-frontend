import { Camera, UserRound } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { Field } from '../../components/Field.jsx';
import { UserAvatar } from '../../components/UserAvatar.jsx';
import { pluralize } from '../../lib/format.js';
import {
  avatar,
  button,
  fieldError,
  fieldGrid,
  fieldHint,
  fieldLabel,
  input,
} from '../../lib/ui.js';
import { prepareTeacherPhoto, teacherFields } from './teacher-profile.js';

function TeacherPhotoField({ name, photo, error, onChange, pending, setPending }) {
  const picker = useRef(null);
  const hintId = useId();
  const [fileError, setFileError] = useState(null);

  async function selectPhoto(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setPending(true);
    setFileError(null);
    try {
      const next = await prepareTeacherPhoto(file);
      if (picker.current) onChange('photo', next);
    } catch (caught) {
      setFileError(caught.message);
    } finally {
      if (picker.current) setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {name.trim() || photo ? (
        <UserAvatar name={name} photo={photo} />
      ) : (
        <span className={avatar.xl} aria-hidden="true">
          <UserRound size={28} />
        </span>
      )}
      <div className="flex min-w-0 flex-col gap-1.5">
        <input
          type="file"
          ref={picker}
          accept="image/jpeg,image/png,image/webp"
          aria-label="Teacher photo"
          hidden
          onChange={selectPhoto}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={button('secondary', 'sm')}
            onClick={() => picker.current.click()}
            aria-describedby={hintId}
            aria-invalid={error ? true : undefined}
            disabled={pending}
          >
            <Camera size={16} aria-hidden="true" />
            {pending ? 'Preparing…' : photo ? 'Change photo' : 'Upload photo'}
          </button>
          {photo && (
            <button
              type="button"
              className={button('dangerText', 'sm')}
              disabled={pending}
              onClick={() => {
                setFileError(null);
                onChange('photo', '');
              }}
            >
              Remove photo
            </button>
          )}
        </div>
        <p className={fieldHint} id={hintId}>
          Optional · JPG, PNG or WebP up to 5&nbsp;MB
        </p>
        {(fileError || error) && (
          <p className={fieldError} role="alert">
            {fileError || error}
          </p>
        )}
      </div>
    </div>
  );
}

export function TeacherProfileFields({
  name,
  values,
  onChange,
  errors,
  photoPending,
  setPhotoPending,
  children,
}) {
  return (
    <>
      <TeacherPhotoField
        name={name}
        photo={values.photo}
        error={errors.photo}
        onChange={onChange}
        pending={photoPending}
        setPending={setPhotoPending}
      />
      <div className={fieldGrid}>
        {children}
        {teacherFields.map(({ key, label, ...attributes }) => (
          <Field key={key} label={label} error={errors[key]} optional>
            {(props) => (
              <input
                {...props}
                {...attributes}
                name={key}
                className={input}
                autoComplete="off"
                value={values[key]}
                onChange={(event) => onChange(key, event.target.value)}
              />
            )}
          </Field>
        ))}
      </div>
    </>
  );
}

export function TeacherProfileSummary({ account }) {
  const entries = [
    ['Phone', account.phone],
    ['Designation', account.designation],
    ['Qualifications', account.qualifications],
    [
      'Teaching experience',
      account.experienceYears != null && pluralize(account.experienceYears, 'year'),
    ],
  ].filter(([, value]) => value);
  if (!entries.length) return null;
  return (
    <dl className={fieldGrid}>
      {entries.map(([label, value]) => (
        <div key={label}>
          <dt className={fieldLabel}>{label}</dt>
          <dd className="mt-1 wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
