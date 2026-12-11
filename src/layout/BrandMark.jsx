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
      className={cn(
        'inline-flex min-w-0 flex-col items-center gap-1 font-bold',
        large ? 'text-base text-inherit' : 'text-sm text-text',
      )}
      aria-label={`${brand.name} home`}
    >
      <span className={cn('max-w-full truncate', compact && 'text-xs')}>
        {compact ? 'Home' : brand.name}
      </span>
      {role && (
        <span
          className={cn(
            labelMotion,
            'inline-flex items-center bg-hero px-[9px] py-0.5 text-[11px] font-semibold text-hero-text',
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
