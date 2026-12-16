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
import { AiGeneratedBadge } from './AiGeneratedBadge.jsx';
import { TYPE_META, hasImages, isChoiceType, refId } from './question-model.js';
import { QuestionInfoButton } from './QuestionInfo.jsx';
import { TypeIcon } from './TypeIcon.jsx';

const MAX_OPTION_PREVIEW = 4;

const OPTION_CHIP =
  'inline-flex min-w-0 max-w-[min(220px,100%)] items-center gap-1.5 border border-border py-0.5 pr-2 text-[12.5px] text-text-muted [&_svg]:shrink-0 [&_svg]:text-text-subtle';

export function QuestionRow({ question, currentUserId, onInspect, global = false }) {
  const author = question.createdBy;
  const authorLabel =
    refId(author) === currentUserId ? 'You' : (author?.fullName ?? 'Unknown author');
  const Content = global ? 'div' : Link;
  const options = isChoiceType(question.type) ? (question.options ?? []) : [];
  const thumb = question.media?.[0];
  const stemClass = cn(
    'line-clamp-2 text-[14.5px] font-[550] wrap-anywhere',
    !question.isActive && 'text-text-muted',
  );

  return (
    <li
      className={cn(
        'relative flex min-w-0 items-center gap-2 border border-border pr-3 hover:border-border-strong hover:shadow-sm max-md:block max-md:pr-0',
        question.isActive ? 'bg-surface' : 'bg-surface-muted',
      )}
    >
      <Content
        {...(!global && { to: `/question-bank/${refId(question)}` })}
        className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-start gap-3.5 p-4 max-md:grid-cols-[auto_minmax(0,1fr)] max-md:gap-2.5 max-md:p-3"
      >
        <TypeIcon type={question.type} />

        <div className="flex min-w-0 flex-col gap-2">
          <div className="min-w-0 max-md:min-h-9 max-md:pr-10">
            {question.stem ? (
              <RichText html={question.stem} className={cn(stemClass, '[&_p+p]:mt-0')} />
            ) : (
              <p className={cn(stemClass, muted)}>Image-only question</p>
            )}
          </div>

          {options.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Options">
              {options.slice(0, MAX_OPTION_PREVIEW).map((option) => (
                <li key={option.key} className={cn(OPTION_CHIP, 'pl-[3px]')}>
                  <span className="inline-flex size-[18px] shrink-0 items-center justify-center bg-surface-muted text-[10.5px] font-bold">
                    {option.key.toUpperCase()}
                  </span>
                  {option.image && <ImageIcon size={12} aria-label="Image" />}
                  {option.text && (
                    <RichText inline html={option.text} className="min-w-0 truncate" />
                  )}
                </li>
              ))}
              {options.length > MAX_OPTION_PREVIEW && (
                <li className={cn(OPTION_CHIP, 'pl-2')}>+{options.length - MAX_OPTION_PREVIEW}</li>
              )}
            </ul>
          )}

          <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] wrap-anywhere text-text-muted [&>span]:max-w-full">
            <span className="font-[650] text-text">{question.subjectId?.code ?? 'Subject'}</span>
            <span>
              {question.primaryTopicId
                ? [question.primaryTopicId, question.primarySubtopicId]
                    .filter(Boolean)
                    .map((id) => question.topicIds?.find((t) => t.id === id)?.name)
                    .join(' / ')
                : 'Needs classification'}
            </span>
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
            {global && <span className={cn(badge, tone.blue)}>Global</span>}
            {question.aiGenerated && <AiGeneratedBadge />}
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
            className="h-[54px] w-[72px] max-w-full border border-border bg-surface-muted object-contain max-md:col-start-2 max-md:w-24"
            src={imageUrl(thumb.url, 160)}
            alt={thumb.alt || ''}
            loading="lazy"
          />
        )}

        <div className="flex min-w-0 flex-col items-end gap-1 text-right whitespace-nowrap max-md:col-start-2 max-md:flex-row max-md:flex-wrap max-md:items-center max-md:gap-x-2 max-md:text-left max-md:wrap-anywhere max-md:whitespace-normal">
          {!question.isActive && <span className={cn(badge, badgeMuted)}>Deactivated</span>}
          {!global && <span className={cn(muted, small)}>{authorLabel}</span>}
          <span className={cn(muted, small)}>Edited {formatRelativeDay(question.updatedAt)}</span>
        </div>

        {!global && (
          <ChevronRight
            size={18}
            className="self-center text-text-subtle max-md:hidden"
            aria-hidden="true"
          />
        )}
      </Content>
      <QuestionInfoButton
        entry={{
          question,
          questionId: refId(question),
          ...(global && { source: 'global', library: true }),
        }}
        onInspect={onInspect}
        className="max-md:absolute max-md:top-1 max-md:right-1 max-md:size-11"
      />
    </li>
  );
}
