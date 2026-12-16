import { lazy, Suspense } from 'react';
import { RichText } from '../../components/RichText.jsx';
import { SelectionPicker } from '../../components/SelectionPicker.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { Switch } from '../../components/Switch.jsx';
import { useBoardCatalog } from '../admin/queries.js';
import { formatDuration } from '../../lib/format.js';
import {
  cn,
  field,
  fieldError,
  fieldHint,
  fieldHintInline,
  fieldLabel,
  input,
  inputNarrow,
  inputSm,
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
  batches,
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
  const boards = useBoardCatalog({ includeArchived: true });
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

      {scheduled && (
        <fieldset className="flex flex-col gap-2 border border-border p-3" disabled={readOnly}>
          <legend className={fieldLabel}>Student Access</legend>
          <label className="flex items-start gap-2">
            <input type="radio" name="exam-access-mode" checked={(form.accessMode ?? 'platform') === 'platform'} onChange={() => set('accessMode', 'platform')} />
            <span><strong>Platform exam</strong><span className={cn(muted, small, 'block')}>Students open it from their exam list after signing in.</span></span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name="exam-access-mode" checked={form.accessMode === 'direct_link'} onChange={() => set('accessMode', 'direct_link')} />
            <span><strong>Direct link</strong><span className={cn(muted, small, 'block')}>Assigned students enter with registration number and date of birth.</span></span>
          </label>
        </fieldset>
      )}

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
                minRows={9}
                value={form.description}
                onChange={(html) => set('description', html)}
              />
            </Suspense>
          )
        }
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={field}>
          <span className={fieldLabel}>Subjects</span>
          <SelectionPicker
            label="Subjects"
            options={subjects.map((subject) => ({
              value: subject.id,
              label: subject.name || subject.code,
              title: subject.name ? subject.code : undefined,
            }))}
            value={form.subjectIds}
            onChange={(next) =>
              setForm((current) => ({
                ...current,
                subjectIds: next,
                subjectQuestionCounts: Object.fromEntries(
                  next.map((id) => [id, current.subjectQuestionCounts[id] ?? '']),
                ),
              }))
            }
            disabled={readOnly}
            emptyText={
              form.batches
                ? 'Ask an admin to assign you an active subject.'
                : 'No active subjects. An admin needs to create one first.'
            }
          />
          <p className={fieldHint}>The paper can only use questions from these subjects.</p>
          {errors.subjectIds && <p className={fieldError}>{errors.subjectIds}</p>}
          {form.subjectIds.length > 0 && (!readOnly || form.requireSubjectQuestionCounts) && (
            <div className="mt-1 space-y-1.5 border border-border px-3 py-2">
              <p className={strong}>Questions per subject</p>
              {!form.requireSubjectQuestionCounts && (
                <p className={fieldHint}>
                  Optional for this paper. If you set a count, enter one for each subject.
                </p>
              )}
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-x-4 gap-y-1.5">
                {form.subjectIds.map((id) => {
                  const subject = subjects.find((item) => item.id === id);
                  return (
                    <Field
                      key={id}
                      label={subject?.name || subject?.code || 'Subject'}
                      error={errors[`subjectQuestionCounts.${id}`]}
                      className="grid! grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-2 gap-y-1 [&>p]:col-span-2"
                    >
                      {(props) => (
                        <input
                          {...props}
                          className={inputSm}
                          type="number"
                          min="1"
                          max="10000"
                          step="1"
                          placeholder="Count"
                          value={form.subjectQuestionCounts[id] ?? ''}
                          onChange={(event) =>
                            set('subjectQuestionCounts', {
                              ...form.subjectQuestionCounts,
                              [id]: event.target.value,
                            })
                          }
                        />
                      )}
                    </Field>
                  );
                })}
              </div>
              {errors.subjectQuestionCounts && (
                <p className={fieldError}>{errors.subjectQuestionCounts}</p>
              )}
            </div>
          )}
        </div>

        <div className={stack}>
          {form.batches && (
            <div className={field}>
              <span className={fieldLabel}>Batches</span>
              <ErrorNotice
                error={batches.error}
                title="Could Not Load Batches"
                onRetry={batches.refetch}
              />
              <SelectionPicker
                label="Batches"
                options={(batches.data ?? []).map((name) => ({ value: name, label: name }))}
                value={form.batches}
                onChange={(next) => set('batches', next)}
                disabled={readOnly}
                loading={batches.isPending}
                emptyText="No batches assigned. Ask your admin to assign you a batch."
              />
              <p className={fieldHint}>
                Only students in the selected batches can enrol after you publish.
              </p>
              {errors.batches && (
                <p className={fieldError} role="alert">
                  {errors.batches}
                </p>
              )}
            </div>
          )}
          <div className={field}>
            <span className={fieldLabel}>
              Classes/Courses{' '}
              <span className={fieldHintInline}>
                {form.batches ? 'Optional question filter' : 'Who this exam is for'}
              </span>
            </span>
            <SelectionPicker
              label="Classes/Courses"
              options={classes.map((item) => ({
                value: item.id,
                label: item.name || item.code,
                title: item.name ? item.code : undefined,
              }))}
              value={form.classIds}
              onChange={(next) => set('classIds', next)}
              disabled={readOnly}
              emptyText={
                form.batches
                  ? 'No classes or courses assigned.'
                  : 'No classes or courses yet. An admin can create them under Classes/Courses.'
              }
            />
            <p className={fieldHint}>
              When set, the paper can only use questions tagged with at least one of these classes.
            </p>
            {errors.classIds && <p className={fieldError}>{errors.classIds}</p>}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={field}>
          <span className={fieldLabel}>
            Boards <span className={fieldHintInline}>Optional</span>
          </span>
          <SelectionPicker
            label="Boards"
            options={(boards.data ?? [])
              .filter((board) => board.isActive || form.boardIds.includes(board.id))
              .map((board) => ({ value: board.id, label: board.name }))}
            value={form.boardIds}
            onChange={(next) => set('boardIds', next)}
            disabled={readOnly}
            loading={boards.isPending}
            emptyText="No boards available."
          />
          <p className={fieldHint}>
            Questions can match any selected board. Leave empty to allow all boards.
          </p>
          {errors.boardIds && <p className={fieldError}>{errors.boardIds}</p>}
        </div>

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

      {scheduled && (
        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>
      )}

      <div className={field}>
        <span className={fieldLabel}>Rules</span>
        <ul className="flex flex-col border border-border">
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
