import { Trash2 } from 'lucide-react';
import { SectionQuestionLimitField } from './SectionQuestionLimitField.jsx';

import { button, cn, fieldError, iconButtonSm, muted, input, sectionTitle } from '../../lib/ui.js';
import {
  MARKING_MODE_LABELS,
  changeMarkingScheme,
  newSection,
  sectionLimitTotal,
  sectionTotal,
  validatePaper,
} from './exam-form.js';

const total = (paper) =>
  paper.sections.reduce((sum, section) => sum + sectionTotal(paper, section), 0);

export function MarkingRulesFields({
  draft,
  setDraft,
  saving,
  dirty,
  onSave,
  onCancel,
  actionLabel,
  showActions = true,
  configureSections = false,
  subjectTotal,
}) {
  const errors = validatePaper(draft, subjectTotal);
  const invalid = Object.keys(errors).length > 0;

  function fields(rule, prefix, update) {
    return (
      <div className={prefix ? 'contents' : 'grid max-w-lg grid-cols-2 gap-x-4 gap-y-1'}>
        {[
          ['marksPerQuestion', 'Correct answer'],
          ['negativeMarksPerQuestion', 'Wrong-answer penalty'],
        ].map(([key, label]) => (
          <label
            key={key}
            className={cn(
              'row-span-3 grid min-w-0 grid-rows-subgrid text-sm',
              prefix &&
                (key === 'marksPerQuestion'
                  ? 'col-start-1 row-start-4 md:col-start-2 md:row-start-1'
                  : 'col-start-2 row-start-4 md:col-start-3 md:row-start-1'),
            )}
          >
            <span className="self-end">{label}</span>
            <input
              type="number"
              min="0"
              max="100"
              step="any"
              className={input}
              value={rule[key]}
              placeholder="Enter value"
              aria-invalid={!!errors[prefix + key]}
              onChange={(event) => update({ [key]: event.target.value })}
            />
            {errors[prefix + key] && <span className={fieldError}>{errors[prefix + key]}</span>}
          </label>
        ))}
      </div>
    );
  }

  function updateSection(index, transform) {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((s, i) => (i === index ? transform(s) : s)),
    }));
  }

  return (
    <fieldset disabled={saving} className="flex min-w-0 flex-col gap-4 border-t border-border pt-4">
      <legend className="sr-only">Marking Rules</legend>
      <h3 className={sectionTitle}>Marking Rules</h3>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Marking Mode</legend>
        {Object.entries(MARKING_MODE_LABELS).map(([mode, label]) => (
          <label
            key={mode}
            className={cn(
              'flex items-center gap-2 border px-3 py-2',
              mode === draft.markingScheme ? 'border-primary bg-primary-soft' : 'border-border',
            )}
          >
            <input
              type="radio"
              name="marking-mode"
              checked={mode === draft.markingScheme}
              onChange={() => setDraft((current) => changeMarkingScheme(current, mode))}
            />
            <span className="self-end">{label}</span>
          </label>
        ))}
      </fieldset>
      <p className={muted}>
        Enter the points awarded for a correct answer and the points deducted for a wrong answer.
        Unanswered questions score zero.
      </p>
      {draft.markingScheme === 'paper' &&
        fields(draft, '', (changes) => setDraft((current) => ({ ...current, ...changes })))}
      {(configureSections || draft.markingScheme !== 'paper') && (
        <>
          {configureSections && subjectTotal != null && (
            <p className={errors.sectionQuestionLimits ? fieldError : muted} role="status">
              {errors.sectionQuestionLimits ??
                `${sectionLimitTotal(draft.sections)} of ${subjectTotal} questions allocated to sections.`}
            </p>
          )}
          {draft.sections.map((section, i) => (
            <fieldset key={section.uid} className="min-w-0 border-t border-border py-3">
              <legend className="sr-only">Section {i + 1}</legend>
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-x-3 gap-y-1 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                <label className="col-span-2 row-span-3 grid min-w-0 grid-rows-subgrid text-sm md:col-span-1">
                  <span className="self-end">Section {i + 1} name</span>
                  <input
                    className={input}
                    value={section.title}
                    required
                    maxLength={120}
                    aria-invalid={!!errors[`sections.${i}.title`]}
                    onChange={(event) => {
                      const title = event.target.value;
                      updateSection(i, (s) => ({ ...s, title }));
                    }}
                  />
                  {errors[`sections.${i}.title`] && (
                    <span className={fieldError}>Enter a section name.</span>
                  )}
                </label>
                {draft.markingScheme !== 'paper' &&
                  fields(section, `sections.${i}.`, (changes) =>
                    updateSection(i, (s) => ({ ...s, ...changes })),
                  )}
                <button
                  type="button"
                  className={cn(
                    iconButtonSm,
                    'col-start-3 row-start-2 self-center justify-self-end text-danger md:col-start-4',
                  )}
                  disabled={saving || draft.sections.length === 1}
                  title={
                    draft.sections.length === 1
                      ? 'Keep at least one section in the paper'
                      : 'Remove section'
                  }
                  aria-label={`Remove ${section.title.trim() || 'section ' + (i + 1)}`}
                  onClick={() => {
                    const count = section.questions.length;
                    if (
                      count &&
                      !window.confirm(
                        `Remove ${section.title || 'this section'} and its ${count} ${count === 1 ? 'question' : 'questions'} from this paper?`,
                      )
                    )
                      return;
                    setDraft((current) => ({
                      ...current,
                      sections: current.sections.filter((item) => item.uid !== section.uid),
                    }));
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
              {configureSections && (
                <SectionQuestionLimitField
                  section={section}
                  error={errors[`sections.${i}.questionLimit`]}
                  onChange={(questionLimit) =>
                    updateSection(i, (current) => ({ ...current, questionLimit }))
                  }
                />
              )}
            </fieldset>
          ))}
          <button
            type="button"
            className={cn(button('secondary', 'sm'), 'self-start')}
            disabled={saving || draft.sections.length >= 20}
            onClick={() =>
              setDraft((current) => ({
                ...current,
                sections: [...current.sections, newSection(current.sections.length)],
              }))
            }
          >
            Add section
          </button>
        </>
      )}
      {showActions && onSave && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <span role="status">
            {invalid
              ? 'Complete the marking rules to calculate the total.'
              : `Total: ${total(draft)} marks`}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className={button('secondary')}
              disabled={!dirty}
              onClick={onCancel}
            >
              Discard paper changes
            </button>
            <button
              type="button"
              className={button('primary')}
              disabled={!dirty || invalid || saving}
              onClick={onSave}
            >
              {saving ? 'Saving…' : actionLabel}
            </button>
          </div>
        </div>
      )}
    </fieldset>
  );
}
