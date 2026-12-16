import { Sparkles } from 'lucide-react';

import { badge, cn, tone } from '../../lib/ui.js';

export function AiGeneratedBadge() {
  return (
    <span className={cn(badge, tone.violet, 'gap-1')}>
      <Sparkles size={12} aria-hidden="true" />
      AI-generated
    </span>
  );
}
