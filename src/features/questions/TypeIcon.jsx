import { ListChecks, TextCursorInput } from 'lucide-react';

import { SquareDot, SquareSplit } from '../../components/SquareIcons.jsx';
import { badge, cn, tone as TONE } from '../../lib/ui.js';
import { QUESTION_TYPES, TYPE_META } from './question-model.js';

const ICONS = {
  [QUESTION_TYPES.MCQ_SINGLE]: SquareDot,
  [QUESTION_TYPES.MCQ_MULTI]: ListChecks,
  [QUESTION_TYPES.TRUE_FALSE]: SquareSplit,
  [QUESTION_TYPES.FILL_BLANK]: TextCursorInput,
};

const TILES = {
  md: 'size-7',
  sm: 'size-6',
  xs: 'size-[22px]',
};

/** Small tinted tile with the type's icon, as used in the reference content cards. */
export function TypeIcon({ type, size = 16, tile = 'md' }) {
  const Icon = ICONS[type] ?? SquareDot;
  const tone = TYPE_META[type]?.tone ?? 'blue';

  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', TILES[tile], TONE[tone])}
      aria-hidden="true"
    >
      <Icon size={size} />
    </span>
  );
}

export function TypeBadge({ type }) {
  const meta = TYPE_META[type];
  return <span className={cn(badge, TONE[meta?.tone ?? 'blue'])}>{meta?.label ?? type}</span>;
}
