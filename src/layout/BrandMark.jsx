import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';

import { BRAND } from '../config/brand.js';
import { cn } from '../lib/ui.js';

const labelMotion =
  'overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none';

export function BrandMark({ role, compact = false, large = false, to = '/' }) {
  const brand = useQuery({queryKey:['branding'],enabled:false}).data ?? BRAND;
  const logoSize = large ? 28 : compact ? 26 : 22;

  return (
    <Link
      to={to}
      className="inline-flex items-center justify-center gap-2 text-text"
      aria-label={`${brand.name} home`}
    >
      <span className="inline-flex shrink-0 text-primary" aria-hidden="true">
        {brand.logoUrl ? <img src={brand.logoUrl} alt="" style={{height:logoSize,maxWidth:logoSize*3,objectFit:"contain"}} /> : <svg viewBox="0 0 32 32" width={logoSize} height={logoSize}>
          <rect width="32" height="32" rx="9" fill="currentColor" />
          <path
            d="M9.5 16.5l4.2 4.2 8.8-9.4"
            fill="none"
            stroke="#fff"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>}
      </span>
      <span
        className={cn(
          labelMotion,
          'font-bold tracking-[-0.02em]',
          large ? 'text-lg' : 'text-base',
          compact ? 'max-w-0 opacity-0' : 'max-w-[10rem] opacity-100',
        )}
        aria-hidden={compact || undefined}
      >
        {brand.name}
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
