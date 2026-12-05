import { Check, Plus, Trash2 } from 'lucide-react';

import { RichTextEditor } from '../../components/RichTextEditor.jsx';
import {
  button,
  cn,
  fieldError,
  fieldHint,
  fieldHintInline,
  fieldLabel,
  iconButton,
  input,
  muted,
  segmented,
  small,
} from '../../lib/ui.js';
import { ImageField } from '../media/ImageField.jsx';

import {
  LIMITS,
  QUESTION_TYPES,
  isChoiceType,
  newBlank,
  newOption,
  normalizedBlanks,
} from './question-model.js';

const letter = (index) => String.fromCharCode(65 + index);

const ANSWER_BLOCK = 'flex flex-col gap-2.5';
const OPTION_ROW =
  'flex items-start gap-2.5 rounded-md border py-1 pr-1 pl-2 transition-[background-color] duration-[120ms]';

function bigSegment(on) {
  return cn(
    'h-10 min-w-[120px] rounded-sm border px-4 font-semibold in-disabled:cursor-default',
    on
      ? 'border-border-strong bg-surface text-text shadow-xs'
      : 'border-transparent bg-transparent text-text-muted hover:not-disabled:text-text',
  );
}

/** Answer section of the editor; the controls change with the question type. */
export function AnswerEditor({ form, setForm, errors, readOnly, mediaEnabled = false }) {
  if (isChoiceType(form.type)) {
    return (
      <ChoiceEditor
        form={form}
        setForm={setForm}
        errors={errors}
        readOnly={readOnly}
        mediaEnabled={mediaEnabled}
      />
    );
  }
  if (form.type === QUESTION_TYPES.TRUE_FALSE) {
    return <TrueFalseEditor form={form} setForm={setForm} errors={errors} readOnly={readOnly} />;
  }
  return <BlankEditor form={form} setForm={setForm} errors={errors} readOnly={readOnly} />;
}

function ChoiceEditor({ form, setForm, errors, readOnly, mediaEnabled }) {
  const single = form.type === QUESTION_TYPES.MCQ_SINGLE;
  const hideKey = form.answerVisible === false;

  function updateOption(uid, changes) {
    setForm((current) => ({
      ...current,
      options: current.options.map((option) =>
        option.uid === uid ? { ...option, ...changes } : option,
      ),
    }));
  }

  function toggleCorrect(uid) {
    setForm((current) => ({
      ...current,
      options: current.options.map((option) => {
        if (single) return { ...option, correct: option.uid === uid };
        return option.uid === uid ? { ...option, correct: !option.correct } : option;
      }),
    }));
  }

  function removeOption(uid) {
    setForm((current) => ({
      ...current,
      options: current.options.filter((option) => option.uid !== uid),
    }));
  }

  function addOption() {
    setForm((current) => ({ ...current, options: [...current.options, newOption()] }));
  }

  return (
    <fieldset className={ANSWER_BLOCK} disabled={readOnly}>
      <legend className={fieldLabel}>
        Options
        <span className={fieldHintInline}>
          {hideKey
            ? 'Answer key hidden for your role'
            : single
              ? 'Tick the one correct option. Each option can be text, an image, or both.'
              : 'Tick every correct option. Each option can be text, an image, or both.'}
        </span>
      </legend>

      <ol className="flex flex-col gap-2">
        {form.options.map((option, index) => (
          <li
            key={option.uid}
            className={cn(
              OPTION_ROW,
              option.correct ? 'border-success-border bg-success-soft' : 'border-transparent',
            )}
          >
            <button
              type="button"
              className={cn(
                'mt-2 inline-flex size-[22px] shrink-0 items-center justify-center border-[1.5px] p-0 text-white',
                single ? 'rounded-full' : 'rounded-[6px]',
                option.correct
                  ? 'border-success bg-success'
                  : 'border-border-strong bg-surface hover:not-disabled:border-success',
              )}
              onClick={() => toggleCorrect(option.uid)}
              aria-pressed={option.correct}
              aria-label={`Mark option ${letter(index)} as ${option.correct ? 'incorrect' : 'correct'}`}
              disabled={readOnly || hideKey}
            >
              {option.correct && <Check size={14} strokeWidth={3} aria-hidden="true" />}
            </button>
            <span
              className="mt-2 w-4 shrink-0 text-center font-bold text-text-muted"
              aria-hidden="true"
            >
              {letter(index)}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <RichTextEditor
                inline
                value={option.text}
                onChange={(html) => updateOption(option.uid, { text: html })}
                placeholder={option.image ? 'Caption (optional)' : `Option ${letter(index)}`}
                label={`Option ${letter(index)} text`}
                readOnly={readOnly}
              />
              {(mediaEnabled || option.image) && (
                <ImageField
                  compact
                  images={option.image ? [option.image] : []}
                  onChange={(images) => updateOption(option.uid, { image: images[0] ?? null })}
                  subjectId={form.subjectId}
                  disabled={readOnly || !mediaEnabled}
                  accessibleLabel={`Attach image to option ${letter(index)}`}
                  collapseDescription
                />
              )}
            </div>
            {!readOnly && (
              <button
                type="button"
                className={iconButton}
                onClick={() => removeOption(option.uid)}
                disabled={form.options.length <= LIMITS.minOptions}
                aria-label={`Remove option ${letter(index)}`}
                title="Remove option"
              >
                <Trash2 size={16} />
              </button>
            )}
          </li>
        ))}
      </ol>

      {!readOnly && form.options.length < LIMITS.maxOptions && (
        <button type="button" className={button('dashed', 'sm')} onClick={addOption}>
          <Plus size={14} aria-hidden="true" />
          Add option
        </button>
      )}

      {errors.options && <p className={fieldError}>{errors.options}</p>}
      {errors.correctAnswer && <p className={fieldError}>{errors.correctAnswer}</p>}
    </fieldset>
  );
}

function TrueFalseEditor({ form, setForm, errors, readOnly }) {
  const hideKey = form.answerVisible === false;

  return (
    <fieldset className={ANSWER_BLOCK} disabled={readOnly || hideKey}>
      <legend className={fieldLabel}>
        Correct answer
        {hideKey && <span className={fieldHintInline}>Answer key hidden for your role</span>}
      </legend>
      <div className={segmented} role="radiogroup" aria-label="Correct answer">
        {[true, false].map((value) => (
          <button
            key={String(value)}
            type="button"
            role="radio"
            aria-checked={form.trueFalseAnswer === value}
            className={bigSegment(form.trueFalseAnswer === value)}
            onClick={() => setForm((current) => ({ ...current, trueFalseAnswer: value }))}
          >
            {value ? 'True' : 'False'}
          </button>
        ))}
      </div>
      {errors.correctAnswer && <p className={fieldError}>{errors.correctAnswer}</p>}
    </fieldset>
  );
}

function BlankEditor({ form, setForm, errors, readOnly }) {
  const hideKey = form.answerVisible === false;
  const stored = normalizedBlanks(form.blanks);

  function updateBlank(uid, value) {
    setForm((current) => ({
      ...current,
      blanks: current.blanks.map((blank) => (blank.uid === uid ? { ...blank, value } : blank)),
    }));
  }

  if (hideKey) {
    return (
      <div className={ANSWER_BLOCK}>
        <p className={fieldLabel}>Accepted answers</p>
        <p className={cn(muted, small)}>Answer key hidden for your role.</p>
      </div>
    );
  }

  return (
    <fieldset className={ANSWER_BLOCK} disabled={readOnly}>
      <legend className={fieldLabel}>
        Accepted answers
        <span className={fieldHintInline}>
          Matched without regard to case or surrounding spaces
        </span>
      </legend>

      <ul className="flex flex-col gap-2">
        {form.blanks.map((blank, index) => (
          <li key={blank.uid} className={cn(OPTION_ROW, 'border-transparent')}>
            <input
              className={input}
              value={blank.value}
              onChange={(event) => updateBlank(blank.uid, event.target.value)}
              placeholder={index === 0 ? 'e.g. photosynthesis' : 'Another accepted spelling'}
              aria-label={`Accepted answer ${index + 1}`}
              maxLength={LIMITS.blankLength}
            />
            {!readOnly && (
              <button
                type="button"
                className={iconButton}
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    blanks: current.blanks.filter((item) => item.uid !== blank.uid),
                  }))
                }
                disabled={form.blanks.length <= 1}
                aria-label={`Remove accepted answer ${index + 1}`}
              >
                <Trash2 size={16} />
              </button>
            )}
          </li>
        ))}
      </ul>

      {!readOnly && form.blanks.length < LIMITS.maxBlanks && (
        <button
          type="button"
          className={button('dashed', 'sm')}
          onClick={() =>
            setForm((current) => ({ ...current, blanks: [...current.blanks, newBlank()] }))
          }
        >
          <Plus size={14} aria-hidden="true" />
          Add accepted answer
        </button>
      )}

      {stored.length > 0 && (
        <p className={fieldHint}>Stored as: {stored.map((value) => `“${value}”`).join(', ')}</p>
      )}
      {errors.correctAnswer && <p className={fieldError}>{errors.correctAnswer}</p>}
    </fieldset>
  );
}
