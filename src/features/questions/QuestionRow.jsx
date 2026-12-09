import { ChevronRight, Image as ImageIcon } from 'lucide-react';
import { Link } from 'react-router';

import { RichText } from '../../components/RichText.jsx';
import { formatRelativeDay } from '../../lib/format.js';
import {
  badge,
  badgeMuted,
  cn,
  codeChip,
  levelText,
  muted,
  small,
  tag,
  tone,
} from '../../lib/ui.js';
import { imageUrl } from '../media/upload.js';
import { TYPE_META, hasImages, isChoiceType, refId } from './question-model.js';
import { QuestionInfoButton } from './QuestionInfo.jsx';
import { TypeIcon } from './TypeIcon.jsx';

const MAX_OPTION_PREVIEW = 4;

const OPTION_CHIP =
  'inline-flex max-w-[220px] items-center gap-1.5 rounded-full border border-border py-0.5 pr-2 text-[12.5px] text-text-muted [&_svg]:shrink-0 [&_svg]:text-text-subtle';

export function QuestionRow({ question, currentUserId, onInspect }) {
  const author = question.createdBy;
  const authorLabel =
    refId(author) === currentUserId ? 'You' : (author?.fullName ?? 'Unknown author');
  const options = isChoiceType(question.type) ? (question.options ?? []) : [];
  const thumb = question.media?.[0];
  const stemClass = cn(
    'line-clamp-2 text-[14.5px] font-[550]',
    !question.isActive && 'text-text-muted',
  );

  return (
    <li
      className={cn(
        'flex items-center gap-2 rounded-lg border border-border pr-3 hover:border-border-strong hover:shadow-sm',
        question.isActive ? 'bg-surface' : 'bg-surface-muted',
      )}
    >
      <Link
        to={`/question-bank/${refId(question)}`}
        className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-start gap-3.5 rounded-lg p-4 max-sm:grid-cols-[auto_minmax(0,1fr)]"
      >
        <TypeIcon type={question.type} />

        <div className="flex min-w-0 flex-col gap-2">
          {question.stem ? (
            <RichText html={question.stem} className={cn(stemClass, '[&_p+p]:mt-0')} />
          ) : (
            <p className={cn(stemClass, muted)}>Image-only question</p>
          )}

          {options.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Options">
              {options.slice(0, MAX_OPTION_PREVIEW).map((option) => (
                <li key={option.key} className={cn(OPTION_CHIP, 'pl-[3px]')}>
                  <span className="inline-flex size-[18px] items-center justify-center rounded-full bg-surface-muted text-[10.5px] font-bold">
                    {option.key.toUpperCase()}
                  </span>
                  {option.image && <ImageIcon size={12} aria-label="Image" />}
                  {option.text && <RichText inline html={option.text} className="truncate" />}
                </li>
              ))}
              {options.length > MAX_OPTION_PREVIEW && (
                <li className={cn(OPTION_CHIP, 'pl-2')}>+{options.length - MAX_OPTION_PREVIEW}</li>
              )}
            </ul>
          )}

          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-text-muted">
            <span className="font-[650] text-text">{question.subjectId?.code ?? 'Subject'}</span>
            {question.boardIds?.map((item) =>
              item?.name ? (
                <span key={item.id} className={cn(codeChip, 'bg-surface-muted text-text-muted')}>
                  {item.name}
                </span>
              ) : null,
            )}
            {question.topicIds?.map((item) =>
              item?.name ? (
                <span key={item.id} className={cn(codeChip, tone.blue)}>
                  {item.name}
                </span>
              ) : null,
            )}
            {question.classIds?.map((item) =>
              item?.code ? (
                <span key={item.id} className={cn(codeChip, tone.blue)}>
                  {item.code}
                </span>
              ) : null,
            )}
            <span>{TYPE_META[question.type]?.label}</span>
            <span className={levelText[question.difficulty]}>{question.difficulty}</span>
            {hasImages(question) && (
              <span className="inline-flex items-center gap-1">
                <ImageIcon size={12} aria-hidden="true" /> Has images
              </span>
            )}
            {question.tags?.slice(0, 3).map((item) => (
              <span key={item} className={tag}>
                #{item}
              </span>
            ))}
          </p>
        </div>

        {thumb && (
          <img
            className="h-[54px] w-[72px] rounded-[6px] border border-border bg-surface-muted object-contain max-sm:hidden"
            src={imageUrl(thumb.url, 160)}
            alt={thumb.alt || ''}
            loading="lazy"
          />
        )}

        <div className="flex flex-col items-end gap-1 text-right whitespace-nowrap max-sm:col-start-2 max-sm:flex-row max-sm:flex-wrap max-sm:items-center">
          {!question.isActive && <span className={cn(badge, badgeMuted)}>Deactivated</span>}
          <span className={cn(muted, small)}>{authorLabel}</span>
          <span className={cn(muted, small)}>Edited {formatRelativeDay(question.updatedAt)}</span>
        </div>

        <ChevronRight
          size={18}
          className="self-center text-text-subtle max-sm:hidden"
          aria-hidden="true"
        />
      </Link>
      <QuestionInfoButton entry={{ question, questionId: refId(question) }} onInspect={onInspect} />
    </li>
  );
}
