import { lazy, Suspense } from 'react';
import { RichText } from '../../components/RichText.jsx';
import { ChipSelect } from '../../components/ChipSelect.jsx';
import { Field } from '../../components/Field.jsx';
import { Switch } from '../../components/Switch.jsx';
import { formatDuration } from '../../lib/format.js';
import {
  cn,
  field,
  fieldError,
  fieldGrid3,
  fieldHint,
  fieldHintInline,
  fieldLabel,
  input,
  inputNarrow,
  muted,
  small,
  stack,
  strong,
} from '../../lib/ui.js';
import { examWindowMinutes, MAX_EXAM_DURATION_MINUTES, updateExamWindow } from './exam-form.js';

const TOGGLES = [
  {
    key: 'shuffleQuestions',
    label: 'Shuffle questions',
    hint: 'Each student gets a different order',
  },
  { key: 'shuffleOptions', label: 'Shuffle options', hint: 'Option order varies per student' },
  { key: 'allowReview', label: 'Allow review', hint: 'Students may revisit answered questions' },
];

const InstructionsEditor = lazy(() =>
  import('../../components/RichTextEditor.jsx').then(({ RichTextEditor }) => ({
    default: RichTextEditor,
  })),
);

const toggleRow =
  'flex items-center justify-between gap-3 border-t border-border px-3.5 py-3 first:border-t-0';

/** Controlled form for exam details; used by create and edit. */
export function ExamDetailsForm({
  form,
  setForm,
  errors,
  subjects,
  classes = [],
  readOnly = false,
}) {
  function set(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function setWindow(field, value) {
    setForm((current) => updateExamWindow(current, { [field]: value }));
  }

  function setSetting(key, value) {
    setForm((current) => ({ ...current, settings: { ...current.settings, [key]: value } }));
  }

  const scheduled = 'scheduleStart' in form;
  const windowMinutes = examWindowMinutes(form.scheduleStart, form.scheduleEnd);

  return (
    <fieldset className={stack} disabled={readOnly}>
      <Field label="Title" error={errors.title}>
        {(props) => (
          <input
            {...props}
            className={input}
            value={form.title}
            onChange={(event) => set('title', event.target.value)}
            placeholder="Term 1 Mathematics"
            maxLength={200}
          />
        )}
      </Field>

      <Field
        label="Instructions"
        optional
        error={errors.description}
        hint="Shown to students before they start"
      >
        {(props) =>
          readOnly ? (
            <RichText html={form.description || '—'} className="whitespace-pre-line" />
          ) : (
            <Suspense fallback={<p className={muted}>Loading editor…</p>}>
              <InstructionsEditor
                {...props}
                label="Instructions"
                minRows={3}
                value={form.description}
                onChange={(html) => set('description', html)}
              />
            </Suspense>
          )
        }
      </Field>

      <div className={field}>
        <span className={fieldLabel}>Subjects</span>
        <ChipSelect
          label="Subjects"
          options={subjects.map((subject) => ({
            value: subject.id,
            label: subject.code,
            title: subject.name,
          }))}
          value={form.subjectIds}
          onChange={(next) => set('subjectIds', next)}
          disabled={readOnly}
          emptyText="No active subjects. An admin needs to create one first."
        />
        <p className={fieldHint}>The paper can only use questions from these subjects.</p>
        {errors.subjectIds && <p className={fieldError}>{errors.subjectIds}</p>}
      </div>

      <div className={field}>
        <span className={fieldLabel}>
          Classes <span className={fieldHintInline}>Who this exam is for</span>
        </span>
        <ChipSelect
          label="Classes"
          options={classes.map((item) => ({ value: item.id, label: item.code, title: item.name }))}
          value={form.classIds}
          onChange={(next) => set('classIds', next)}
          disabled={readOnly}
          emptyText="No classes yet. An admin can create them under Classes."
        />
        <p className={fieldHint}>
          When set, the paper can only use questions tagged with at least one of these classes.
        </p>
        {errors.classIds && <p className={fieldError}>{errors.classIds}</p>}
      </div>

      <div className={scheduled ? fieldGrid3 : 'max-w-xs'}>
        {scheduled && (
          <>
            <Field label="Window opens" error={errors.scheduleStart}>
              {(props) => (
                <input
                  {...props}
                  className={input}
                  type="datetime-local"
                  value={form.scheduleStart}
                  onChange={(event) => setWindow('scheduleStart', event.target.value)}
                />
              )}
            </Field>
            <Field label="Window closes" error={errors.scheduleEnd}>
              {(props) => (
                <input
                  {...props}
                  className={input}
                  type="datetime-local"
                  value={form.scheduleEnd}
                  onChange={(event) => setWindow('scheduleEnd', event.target.value)}
                />
              )}
            </Field>
          </>
        )}
        <Field
          label="Duration (minutes)"
          error={errors.durationMinutes}
          hint={
            scheduled
              ? windowMinutes
                ? `Window is ${formatDuration(windowMinutes)}. ${windowMinutes > MAX_EXAM_DURATION_MINUTES ? `Maximum duration is ${MAX_EXAM_DURATION_MINUTES} minutes.` : 'You can enter a shorter duration.'}`
                : undefined
              : 'The timer starts when the student begins.'
          }
        >
          {(props) => (
            <input
              {...props}
              className={input}
              type="number"
              min="1"
              max={MAX_EXAM_DURATION_MINUTES}
              inputMode="numeric"
              value={form.durationMinutes}
              onChange={(event) => set('durationMinutes', event.target.value)}
            />
          )}
        </Field>
      </div>

      <div className={field}>
        <span className={fieldLabel}>Rules</span>
        <ul className="flex flex-col rounded-md border border-border">
          {TOGGLES.map((toggle) => (
            <li key={toggle.key} className={toggleRow}>
              <div>
                <p className={strong}>{toggle.label}</p>
                <p className={cn(muted, small)}>{toggle.hint}</p>
              </div>
              <Switch
                checked={Boolean(form.settings[toggle.key])}
                onChange={(value) => setSetting(toggle.key, value)}
                label={toggle.label}
                disabled={readOnly}
              />
            </li>
          ))}
          {scheduled && (
            <li className={toggleRow}>
              <div>
                <p className={strong}>Grace period</p>
                <p className={cn(muted, small)}>Extra seconds to auto-submit after time runs out</p>
              </div>
              <input
                className={inputNarrow}
                type="number"
                min="0"
                max="600"
                value={form.settings.graceSeconds}
                onChange={(event) => setSetting('graceSeconds', event.target.value)}
                aria-label="Grace period in seconds"
              />
            </li>
          )}
        </ul>
        {errors.graceSeconds && <p className={fieldError}>{errors.graceSeconds}</p>}
      </div>
    </fieldset>
  );
}
