import { formatDateTime, formatDuration } from '../../lib/format.js';
import { toPlainText } from '../../lib/rich-text.js';
import { badge, card, cn, codeChip, muted, small, tone } from '../../lib/ui.js';
import { PaperThumbnail } from './PaperThumbnail.jsx';

export function CatalogPaperCard({ paper, isMock, showPrice, actions }) {
  return (
    <article className={cn(card, 'h-full min-w-0 gap-3')}>
      <PaperThumbnail url={paper.thumbnailUrl} />
      <div className="flex flex-1 flex-col justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[16px] font-[650] wrap-anywhere">{paper.title}</h3>
            {isMock && paper.personal && (
              <span className={cn(badge, tone.blue)}>Private practice</span>
            )}
            {isMock && paper.listedOnLanding && (
              <span className={cn(badge, tone.green)}>On landing</span>
            )}
          </div>
          {paper.description && (
            <p className={cn(muted, small, 'mt-1 line-clamp-2')}>
              {toPlainText(paper.description)}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(paper.subjectIds ?? []).map((subject) => (
              <span key={subject.id} className={cn(codeChip, tone.blue)}>
                {subject.code}
              </span>
            ))}
          </div>
          <p className={cn(muted, small, 'mt-2')}>
            {isMock
              ? 'Start any time'
              : `${formatDateTime(paper.scheduleStart)} → ${formatDateTime(paper.scheduleEnd)}`}
            {' · '}
            {formatDuration(paper.durationMinutes)}
            {paper.totalMarks ? ` · ${paper.totalMarks} marks` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showPrice && paper.price && (
            <span className={cn(muted, small)}>Listed price {formatPrice(paper.price)}</span>
          )}
          {actions}
        </div>
      </div>
    </article>
  );
}

function formatPrice({ amountMinor, currency }) {
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits;
  return formatter.format(amountMinor / 10 ** digits);
}
