import { Link } from 'react-router';

import { card, cn } from '../../lib/ui.js';
import { PaperThumbnail } from './PaperThumbnail.jsx';

export function PaperCard({
  title,
  thumbnailUrl,
  to,
  heading: Heading = 'h3',
  children,
  actions,
  compactOnMobile = false,
}) {
  const compactHeader = compactOnMobile && Boolean(to);
  const header = (
    <>
      <PaperThumbnail
        url={thumbnailUrl}
        className={compactHeader ? 'max-sm:w-24 max-sm:shrink-0' : undefined}
      />
      <Heading className="min-w-0 text-base font-semibold wrap-anywhere">{title}</Heading>
    </>
  );

  return (
    <article className={cn(card, 'h-full min-w-0 gap-3', compactOnMobile && 'max-sm:p-3')}>
      {to ? (
        <Link
          to={to}
          className={cn(
            'flex min-w-0 flex-col gap-3 hover:text-primary-ink hover:underline',
            compactHeader && 'max-sm:flex-row max-sm:items-center',
          )}
        >
          {header}
        </Link>
      ) : (
        header
      )}
      {children}
      {actions && <div className="mt-auto pt-1">{actions}</div>}
    </article>
  );
}
