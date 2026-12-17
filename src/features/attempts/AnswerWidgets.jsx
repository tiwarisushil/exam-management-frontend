import { checkLine, cn, control, input, textarea } from '../../lib/ui.js';

/** Renders the input for one question type. Values match backend grading shapes. */
export function AnswerWidget({ question, value, onChange, disabled }) {
  switch (question.type) {
    case 'true_false':
      return (
        <TrueFalse
          value={value}
          onChange={onChange}
          disabled={disabled}
          name={question.questionId}
        />
      );
    case 'mcq_single':
      return (
        <OptionList
          options={question.options ?? []}
          value={value}
          onChange={onChange}
          disabled={disabled}
          multiple={false}
          name={question.questionId}
        />
      );
    case 'mcq_multi':
      return (
        <OptionList
          options={question.options ?? []}
          value={Array.isArray(value) ? value : []}
          onChange={onChange}
          disabled={disabled}
          multiple
          name={question.questionId}
        />
      );
    case 'fill_blank':
      return (
        <input
          type="text"
          className={input}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          placeholder="Type your answer"
          autoComplete="off"
          maxLength={2000}
        />
      );
    default:
      return (
        <textarea
          className={textarea}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          rows={3}
        />
      );
  }
}

function TrueFalse({ value, onChange, disabled, name }) {
  const options = [
    { key: true, label: 'True' },
    { key: false, label: 'False' },
  ];
  return (
    <div
      className="exam-answer-options flex flex-col gap-2"
      role="radiogroup"
      aria-label="True or false"
    >
      {options.map((option) => {
        const on = value === option.key;
        return (
          <label
            key={String(option.key)}
            className={cn(
              checkLine,
              'cursor-pointer px-2 py-2.5',
              on ? 'bg-primary-soft' : 'hover:bg-surface-muted',
              disabled && 'opacity-60',
            )}
          >
            <input
              type="radio"
              name={`${name}-tf`}
              checked={on}
              disabled={disabled}
              onChange={() => onChange(option.key)}
            />
            <span className="font-medium text-text">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function OptionList({ options, value, onChange, disabled, multiple, name }) {
  function toggle(key) {
    if (multiple) {
      const set = new Set(value);
      if (set.has(key)) set.delete(key);
      else set.add(key);
      onChange([...set]);
      return;
    }
    onChange(key);
  }

  return (
    <ul className="exam-answer-options flex flex-col gap-2">
      {options.map((option) => {
        const on = multiple ? value.includes(option.key) : value === option.key;
        return (
          <li key={option.key}>
            <label
              className={cn(
                'flex cursor-pointer items-start gap-3 px-2 py-2.5',
                on ? 'bg-primary-soft' : 'hover:bg-surface-muted',
                disabled && 'pointer-events-none opacity-60',
              )}
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={multiple ? undefined : `${name}-opt`}
                className="mt-1"
                checked={on}
                disabled={disabled}
                onChange={() => toggle(option.key)}
              />
              <span className="flex min-w-0 flex-col gap-1.5">
                <span
                  className="text-[14.5px] leading-snug text-text"
                  data-lettered={Boolean(option.text && !/^\s*(?:[A-Z][.)]|\([A-Z]\))\s/i.test(option.text))}
                >
                  {option.text || option.key}
                </span>
                {option.image?.url && (
                  <img
                    src={option.image.url}
                    alt=""
                    className="max-h-40 max-w-full border border-border object-contain"
                  />
                )}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export function QuestionMedia({ media = [], optionsInImage = false, compact = false }) {
  if (!media.length) return null;
  return (
    <div
      className={cn(
        'exam-question-media flex flex-col gap-2',
        optionsInImage && 'exam-question-media--full',
      )}
    >
      {media.map((item, index) =>
        item?.url ? (
          <img
            key={item.fileId ?? item.url ?? index}
            src={item.url}
            alt={item.alt ?? ''}
            className={cn(
              'h-auto object-contain p-1',
              compact ? 'w-auto max-w-full self-start border border-border' : control,
              !optionsInImage && (compact ? 'max-h-44 sm:max-w-lg' : 'max-h-72 max-w-lg'),
            )}
          />
        ) : null,
      )}
    </div>
  );
}
