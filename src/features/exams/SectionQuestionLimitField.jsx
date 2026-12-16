import { Field } from '../../components/Field.jsx';
import { inputSm } from '../../lib/ui.js';
import { MAX_SECTION_QUESTIONS } from './exam-form.js';

export function SectionQuestionLimitField({ section, error, disabled, onChange }) {
  return (
    <Field label="Question limit" error={error} className="max-w-64">
      {(props) => (
        <input
          {...props}
          className={inputSm}
          type="number"
          min={1}
          max={MAX_SECTION_QUESTIONS}
          step={1}
          required
          placeholder="Enter question limit"
          value={section.questionLimit ?? ''}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}
