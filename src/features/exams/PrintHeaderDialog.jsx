import { useState } from 'react';

import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { RichTextEditor } from '../../components/RichTextEditor.jsx';
import { toPlainText } from '../../lib/rich-text.js';
import { fieldGrid, input } from '../../lib/ui.js';

function formatDuration(minutes) {
  if (!minutes) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [];
  if (hours) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (rest) parts.push(`${rest} ${rest === 1 ? 'minute' : 'minutes'}`);
  return parts.join(' ');
}

function names(list) {
  return (list ?? [])
    .map((item) => item?.name)
    .filter(Boolean)
    .join(', ');
}

/** Suggested values for a paper that has no print header yet. */
export function defaultPrintHeader(paper, listItem) {
  const source = paper.subjectIds?.some((item) => item?.name) ? paper : listItem;
  return {
    title: paper.title ?? '',
    subtitle: [names(source?.subjectIds), names(source?.classIds)].filter(Boolean).join(' - '),
    time: formatDuration(paper.durationMinutes),
    maxMarks: paper.totalMarks != null ? String(paper.totalMarks) : '',
    note: '',
  };
}

const LIMITS = { title: 150, subtitle: 150, time: 60, maxMarks: 30 };
const NOTE_LIMIT = 1000;

export function PrintHeaderDialog({ initial, firstTime, busy, error, onSubmit, onClose }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});

  function set(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function submit() {
    const trimmed = Object.fromEntries(
      Object.entries(values).map(([name, value]) => [name, value.trim()]),
    );
    const found = {};
    if (!trimmed.title) found.title = 'Enter the paper heading';
    if (!trimmed.time) found.time = 'Enter the time allowed';
    if (!trimmed.maxMarks) found.maxMarks = 'Enter the maximum marks';
    for (const [name, limit] of Object.entries(LIMITS)) {
      if (trimmed[name].length > limit) found[name] = `Use at most ${limit} characters`;
    }
    const noteText = toPlainText(trimmed.note).trim();
    if (noteText.length > NOTE_LIMIT) found.note = `Use at most ${NOTE_LIMIT} characters`;
    if (!noteText) trimmed.note = '';
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(trimmed);
  }

  return (
    <FormDialog
      open
      size="wide"
      title="Print header"
      description={
        firstTime
          ? 'Printed at the top of the offline paper. You only need to enter this once for this paper.'
          : 'Printed at the top of the offline paper.'
      }
      submitLabel="Save and continue"
      busy={busy}
      error={error}
      onSubmit={submit}
      onClose={onClose}
    >
      <Field label="Heading" error={errors.title}>
        {(props) => (
          <input
            {...props}
            className={input}
            value={values.title}
            maxLength={LIMITS.title}
            placeholder="Design of Question Paper"
            onChange={(event) => set('title', event.target.value)}
            autoFocus
          />
        )}
      </Field>
      <Field label="Subtitle" optional error={errors.subtitle}>
        {(props) => (
          <input
            {...props}
            className={input}
            value={values.subtitle}
            maxLength={LIMITS.subtitle}
            placeholder="Mathematics - Class X"
            onChange={(event) => set('subtitle', event.target.value)}
          />
        )}
      </Field>
      <div className={fieldGrid}>
        <Field label="Time" error={errors.time}>
          {(props) => (
            <input
              {...props}
              className={input}
              value={values.time}
              maxLength={LIMITS.time}
              placeholder="Three hours"
              onChange={(event) => set('time', event.target.value)}
            />
          )}
        </Field>
        <Field label="Max. marks" error={errors.maxMarks}>
          {(props) => (
            <input
              {...props}
              className={input}
              value={values.maxMarks}
              maxLength={LIMITS.maxMarks}
              placeholder="80"
              onChange={(event) => set('maxMarks', event.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Note" optional error={errors.note} hint="Shown below the time and marks.">
        {(props) => (
          <RichTextEditor
            {...props}
            label="Note"
            value={values.note}
            onChange={(html) => set('note', html)}
            minRows={3}
          />
        )}
      </Field>
    </FormDialog>
  );
}
