import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';

import { BRAND, SMARTTEST } from '../config/brand.js';
import { isIndividual, isPlatform } from '../config/organisation.js';
import { cn } from '../lib/ui.js';

const labelMotion =
  'overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none';

export function BrandMark({ role, compact = false, large = false, to = '/' }) {
  const brand = useQuery({ queryKey: ['branding'], enabled: false }).data ?? BRAND;
  const smartTest = isIndividual || isPlatform;
  const name = smartTest ? SMARTTEST.name : brand.name;

  return (
    <Link
      to={to}
      className={cn(
        'inline-flex min-w-0 flex-col items-center gap-1 font-bold',
        large ? 'text-base text-inherit' : 'text-sm text-text',
      )}
      aria-label={`${name} home`}
    >
      {smartTest ? (
        <span className="inline-flex items-center gap-1.5 text-[19px] font-extrabold tracking-[-0.045em] text-[#122a60] sm:text-[22px]">
          <img
            src={SMARTTEST.logoUrl}
            alt=""
            width="40"
            height="40"
            className={compact ? 'size-8' : 'size-8 sm:size-10'}
          />
          {!compact && (
            <span>
              Smart<span className="text-[#2158e5]">Test</span>
            </span>
          )}
        </span>
      ) : (
        <span className={cn('max-w-full truncate', compact && 'text-xs')}>
          {compact ? 'Home' : name}
        </span>
      )}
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
