import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';

import { BRAND } from '../config/brand.js';
import { cn } from '../lib/ui.js';

const labelMotion =
  'overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none';

export function BrandMark({ role, compact = false, large = false, to = '/' }) {
  const brand = useQuery({ queryKey: ['branding'], enabled: false }).data ?? BRAND;

  return (
    <Link
      to={to}
      className="inline-flex items-center justify-center gap-2 text-text"
      aria-label={`${brand.name} home`}
    >
      <span className={cn('flex min-w-0 items-center', brand.logoUrl ? 'gap-2' : 'flex-col')}>
        <img
          src={brand.logoUrl || (compact ? BRAND.icon : BRAND.wordmark)}
          alt=""
          className={cn(
            'shrink-0 object-contain',
            compact
              ? 'size-8'
              : brand.logoUrl
                ? 'h-8 max-w-20'
                : large
                  ? 'h-14 rounded-md bg-white'
                  : 'h-11 rounded-md bg-white',
          )}
        />
        {!compact && brand.name !== BRAND.name && (
          <span className="max-w-36 truncate text-xs font-semibold">{brand.name}</span>
        )}
      </span>
      {role && (
        <span
          className={cn(
            labelMotion,
            'inline-flex items-center rounded-full bg-hero px-[9px] py-0.5 text-[11px] font-semibold text-hero-text',
            compact ? 'max-w-0 opacity-0' : 'max-w-[8rem] opacity-100',
          )}
          aria-hidden={compact || undefined}
        >
          {role}
        </span>
      )}
    </Link>
  );
}
