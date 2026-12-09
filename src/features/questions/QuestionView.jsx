import { Check, Image as ImageIcon } from 'lucide-react';

import { RichText } from '../../components/RichText.jsx';
import { toPlainText } from '../../lib/rich-text.js';
import {
  badge,
  badgeMuted,
  card,
  cn,
  codeChip,
  levelText,
  muted,
  sectionTitle,
  small,
  tag,
  tagList,
  tone,
} from '../../lib/ui.js';
import { imageUrl } from '../media/upload.js';
import { QUESTION_TYPES, TYPE_META, isChoiceType, parseTags } from './question-model.js';
import { TypeIcon } from './TypeIcon.jsx';

/**
 * Read-only presentation of a bank question — how it looks to a student,
 * with the answer key highlighted when the caller is allowed to see it.
 */
export function QuestionView({
  form,
  subject,
  boardLabels = [],
  topicLabels = [],
  classLabels = [],
}) {
  const meta = TYPE_META[form.type];
  const tags = parseTags(form.tags);

  return (
    <div className="flex flex-col gap-4">
      <section className={cn(card, 'gap-4')} aria-labelledby="question-meta-heading">
        <h2 id="question-meta-heading" className={sectionTitle}>
          Details
        </h2>

        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 text-[14px] sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Meta label="Type">
            <span className="inline-flex items-center gap-2 font-medium">
              <TypeIcon type={form.type} size={14} tile="xs" />
              {meta?.label ?? form.type}
            </span>
          </Meta>
          <Meta label="Subject">
            <span className="font-medium">
              {subject?.code ? `${subject.code} · ${subject.name}` : '—'}
            </span>
          </Meta>
          <Meta label="Difficulty">
            <span className={levelText[form.difficulty] ?? 'font-medium capitalize'}>
              {form.difficulty}
            </span>
          </Meta>
          <Meta label="Status">
            {form.isActive === false ? (
              <span className={cn(badge, badgeMuted)}>Deactivated</span>
            ) : (
              <span className={cn(badge, tone.green)}>Active</span>
            )}
          </Meta>
        </dl>

        {(boardLabels.length > 0 || topicLabels.length > 0 || classLabels.length > 0) && (
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            {boardLabels.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className={cn(muted, small)}>Boards</span>
                <ul className="flex flex-wrap gap-1.5">
                  {boardLabels.map((item) => (
                    <li
                      key={item.id ?? item.label}
                      className={cn(codeChip, 'bg-surface-muted text-text-muted')}
                    >
                      {item.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {topicLabels.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className={cn(muted, small)}>Topics</span>
                <ul className="flex flex-wrap gap-1.5">
                  {topicLabels.map((item) => (
                    <li key={item.id ?? item.label} className={cn(codeChip, tone.blue)}>
                      {item.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {classLabels.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className={cn(muted, small)}>Classes</span>
                <ul className="flex flex-wrap gap-1.5">
                  {classLabels.map((item) => (
                    <li key={item.id ?? item.label} className={cn(codeChip, tone.blue)}>
                      {item.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tags.length > 0 && (
          <ul className={cn(tagList, 'border-t border-border pt-4')} aria-label="Tags">
            {tags.map((item) => (
              <li key={item} className={tag}>
                #{item}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cn(card, 'gap-4')} aria-labelledby="question-preview-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="question-preview-heading" className={sectionTitle}>
            Preview
          </h2>
          <p className={cn(muted, small)}>As students see it during an exam</p>
        </div>

        <QuestionContentPreview form={form} />
      </section>
    </div>
  );
}

/**
 * Stem, options (correct answer marked), and explanation — used in the editor
 * preview and in the paper-builder question detail modal.
 */
export function QuestionContentPreview({ form }) {
  const meta = TYPE_META[form.type];
  const showKey = form.answerVisible !== false;
  const hasStem = Boolean(toPlainText(form.stem));

  return (
    <div className="flex flex-col gap-4">
      <p className={cn(muted, small)}>
        <span className="font-semibold text-text">{meta?.label ?? form.type}</span>
        {form.difficulty ? (
          <>
            <span className="mx-1.5">·</span>
            <span className={levelText[form.difficulty] ?? 'capitalize'}>{form.difficulty}</span>
          </>
        ) : null}
        {showKey ? (
          <>
            <span className="mx-1.5">·</span>
            Answer key visible to you
          </>
        ) : null}
      </p>

      {hasStem ? (
        <RichText html={form.stem} className="text-[15px] leading-relaxed text-text" />
      ) : (
        <p className={cn(muted, 'inline-flex items-center gap-1.5 text-[14.5px]')}>
          <ImageIcon size={14} aria-hidden="true" />
          Image-only question
        </p>
      )}

      <StemMedia media={form.media} />

      {isChoiceType(form.type) && (
        <ChoicePreview
          optionsInImage={form.optionsInImage}
          options={form.options}
          multiple={form.type === QUESTION_TYPES.MCQ_MULTI}
          showKey={showKey}
        />
      )}

      {form.type === QUESTION_TYPES.TRUE_FALSE && (
        <TrueFalsePreview answer={form.trueFalseAnswer} showKey={showKey} />
      )}

      {form.type === QUESTION_TYPES.FILL_BLANK && (
        <BlankPreview blanks={form.blanks} showKey={showKey} />
      )}

      {showKey && (form.explanation.html || form.explanation.media.length > 0) && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <h3 className={sectionTitle}>Answer explanation</h3>
          {form.explanation.html && <RichText html={form.explanation.html} />}
          <StemMedia media={form.explanation.media} />
        </div>
      )}

      {showKey && !form.explanation.html && form.explanation.media.length === 0 && (
        <p className={cn(muted, small, 'border-t border-border pt-3')}>No explanation provided.</p>
      )}
    </div>
  );
}

function Meta({ label, children }) {
  return (
    <>
      <dt className={cn(muted, small)}>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function StemMedia({ media = [] }) {
  if (!media.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {media.map((item) =>
        item?.url ? (
          <img
            key={item.uid ?? item.fileId ?? item.url}
            src={imageUrl(item.url, 720)}
            alt={item.alt || ''}
            className="h-auto max-h-80 w-full max-w-xl rounded-sm border border-border bg-surface-muted object-contain p-2"
          />
        ) : null,
      )}
    </div>
  );
}

function ChoicePreview({ options, optionsInImage, multiple, showKey }) {
  return (
    <ul
      className="flex flex-col gap-2"
      aria-label={multiple ? 'Options (multi correct)' : 'Options'}
    >
      {options.map((option, index) => {
        const key = String.fromCharCode(97 + index);
        const correct = showKey && option.correct;
        const hasText = Boolean(toPlainText(option.text));
        return (
          <li
            key={option.uid ?? key}
            className={cn(
              'flex items-start gap-3 rounded-md border px-3 py-2.5',
              correct ? 'border-tone-green-fg/35 bg-tone-green-bg' : 'border-border bg-surface',
            )}
          >
            <span
              className={cn(
                'mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                correct ? 'bg-tone-green-fg text-on-primary' : 'bg-surface-muted text-text-muted',
              )}
              aria-hidden="true"
            >
              {correct ? <Check size={14} strokeWidth={3} /> : key.toUpperCase()}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {hasText && (
                <RichText inline html={option.text} className="text-[14.5px] leading-snug" />
              )}
              {option.image?.url && (
                <img
                  src={imageUrl(option.image.url, 360)}
                  alt={option.image.alt || ''}
                  className="max-h-44 max-w-full rounded-sm border border-border bg-surface-muted object-contain p-1"
                />
              )}
              {!hasText && !option.image?.url && (
                <span className={muted}>
                  {optionsInImage ? 'Option ' + key.toUpperCase() : 'Empty option'}
                </span>
              )}
            </div>
            {correct && (
              <span className={cn(badge, tone.green, 'shrink-0 self-center')}>Correct</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function TrueFalsePreview({ answer, showKey }) {
  const options = [
    { key: true, label: 'True' },
    { key: false, label: 'False' },
  ];
  return (
    <ul className="flex flex-col gap-2" aria-label="True or false">
      {options.map((option) => {
        const correct = showKey && answer === option.key;
        return (
          <li
            key={String(option.key)}
            className={cn(
              'flex items-center gap-3 rounded-md border px-3 py-2.5',
              correct ? 'border-tone-green-fg/35 bg-tone-green-bg' : 'border-border bg-surface',
            )}
          >
            <span
              className={cn(
                'inline-flex size-6 items-center justify-center rounded-full text-[11px] font-bold',
                correct ? 'bg-tone-green-fg text-on-primary' : 'bg-surface-muted text-text-muted',
              )}
            >
              {correct ? <Check size={14} strokeWidth={3} /> : option.key ? 'T' : 'F'}
            </span>
            <span className="font-medium">{option.label}</span>
            {correct && <span className={cn(badge, tone.green, 'ml-auto')}>Correct</span>}
          </li>
        );
      })}
    </ul>
  );
}

function BlankPreview({ blanks, showKey }) {
  if (!showKey) {
    return (
      <p
        className={cn(muted, 'rounded-md border border-dashed border-border px-3 py-3 text-[14px]')}
      >
        Students type their answer into a blank field. Accepted answers are hidden from you.
      </p>
    );
  }

  const answers = (blanks ?? []).map((item) => item.value?.trim()).filter(Boolean);
  if (answers.length === 0) {
    return <p className={muted}>No accepted answers stored.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      <p className={cn(muted, small)}>Accepted answers (case-insensitive)</p>
      <ul className="flex flex-wrap gap-1.5">
        {answers.map((value) => (
          <li key={value} className={cn(badge, tone.green)}>
            {value}
          </li>
        ))}
      </ul>
    </div>
  );
}
