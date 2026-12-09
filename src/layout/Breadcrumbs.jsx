import { ChevronRight } from 'lucide-react';
import { useContext, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { isIndividual } from '../config/organisation.js';
import { cn } from '../lib/ui.js';
import { buildBreadcrumbs } from './breadcrumb-routes.js';
import { BreadcrumbTitleContext } from './breadcrumb-title.js';

const crumbLink =
  'inline-block max-w-full truncate rounded-sm hover:text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2';

export function BreadcrumbTitleProvider({ children }) {
  const [title, setTitle] = useState(null);
  const value = useMemo(() => ({ title, setTitle }), [title]);
  return (
    <BreadcrumbTitleContext.Provider value={value}>{children}</BreadcrumbTitleContext.Provider>
  );
}

export function Breadcrumbs({ area, homePath, workspace = false, interactive = true }) {
  const { pathname, search } = useLocation();
  const title = useContext(BreadcrumbTitleContext)?.title;
  const crumbs = buildBreadcrumbs({
    area,
    pathname,
    search,
    homePath,
    individual: isIndividual,
    title: title?.pathname === pathname ? title.label : undefined,
    parentTitle: title?.pathname === pathname ? title.parentTitle : undefined,
  });
  if (!crumbs.length) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn(
        'min-w-0 text-[13px] font-medium text-text-muted',
        workspace && 'px-10 pt-5 -mb-3 max-[860px]:px-4 max-[860px]:pt-3 max-[860px]:-mb-2',
      )}
    >
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {crumbs.map(({ label, to, href }, index) => {
          const current = index === crumbs.length - 1;
          return (
            <li key={to ?? href ?? index} className="flex min-w-0 max-w-full items-center gap-2">
              {index > 0 && (
                <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-text-subtle" />
              )}
              {current ? (
                <span
                  aria-current="page"
                  title={label}
                  className="truncate font-semibold text-text"
                >
                  {label}
                </span>
              ) : interactive && to ? (
                <Link to={to} className={crumbLink}>
                  {label}
                </Link>
              ) : interactive && href ? (
                <a href={href} className={crumbLink}>
                  {label}
                </a>
              ) : (
                <span className="truncate">{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
