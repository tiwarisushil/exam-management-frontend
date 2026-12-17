/**
 * Tailwind class recipes for primitives repeated across many screens
 * (buttons, inputs, cards, badges...). One-off layout lives inline in JSX.
 */

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

/* ---------- Buttons ---------- */

export const buttonBase =
  'inline-flex items-center justify-center gap-2 border border-transparent font-semibold leading-none whitespace-nowrap transition-[background-color,border-color,transform] duration-[120ms] active:not-disabled:translate-y-px disabled:opacity-55';

const BUTTON_SIZES = {
  md: 'h-[38px] px-4',
  sm: 'h-8 px-3 text-[13px]',
  lg: 'h-11 px-4 text-[15px]',
};

export const buttonVariants = {
  primary:
    'bg-primary border-primary-lip text-on-primary shadow-[0_2px_0_var(--color-primary-lip)] hover:not-disabled:bg-primary-hover',
  secondary:
    'bg-surface border-border-strong text-text shadow-xs hover:not-disabled:bg-surface-muted',
  accent: 'bg-accent text-on-accent hover:not-disabled:bg-accent-hover',
  danger: 'bg-danger text-white hover:not-disabled:bg-danger-hover',
  dangerText:
    'bg-surface border-border-strong text-danger shadow-xs hover:not-disabled:bg-danger-soft hover:not-disabled:border-danger-border',
  ghostDark: 'bg-transparent border-hero-ghost-border text-hero-text hover:bg-white/8',
  dashed:
    'self-start bg-transparent border-dashed border-border-strong text-text-muted hover:not-disabled:border-primary hover:not-disabled:bg-primary-soft hover:not-disabled:text-primary-ink',
};

/**
 * button('primary', 'sm') → class string for a <button> or <Link>. For a
 * one-off size, compose buttonBase + buttonVariants[variant] + your own h/px.
 */
export function button(variant = 'secondary', size = 'md') {
  return cn(buttonBase, BUTTON_SIZES[size], buttonVariants[variant]);
}

export const iconButton =
  'inline-flex size-[34px] shrink-0 items-center justify-center border-0 bg-transparent text-text-muted hover:not-disabled:bg-surface-muted hover:not-disabled:text-text disabled:opacity-35';

export const iconButtonSm =
  'inline-flex size-7 shrink-0 items-center justify-center border-0 bg-transparent text-text-muted hover:not-disabled:bg-surface-muted hover:not-disabled:text-text disabled:opacity-35';

export const linkQuiet =
  'inline-flex items-center gap-1 border-0 bg-transparent p-0 font-medium text-text-muted hover:text-accent-text';

/* ---------- Page scaffolding ---------- */

export const page =
  'flex w-full flex-col gap-5 px-10 pt-8 pb-14 max-[860px]:px-4 max-[860px]:pt-5 max-[860px]:pb-10';
export const pageHead = 'flex items-start justify-between gap-4 max-[860px]:flex-wrap';
export const pageTitle = 'text-2xl font-[650] tracking-[-0.02em]';
export const pageSubtitle = 'mt-0.5 text-text-muted';

export const card = 'flex flex-col gap-4 border border-border bg-surface p-5';
export const cardFlush = 'flex flex-col gap-4 overflow-hidden border border-border bg-surface';
export const paperGrid = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3';
export const cardHead = 'flex items-center justify-between gap-3';
export const cardTitle = 'text-base font-semibold';
export const sectionTitle =
  'flex items-center gap-2 text-[15px] font-[650] [&_svg]:text-text-muted';

export const stack = 'flex flex-col gap-4';
export const rowEnd = 'flex justify-end gap-2';
export const rowBetween = 'flex flex-wrap items-center justify-between gap-3';

export const eyebrowBase = 'text-[11px] font-semibold uppercase';
export const eyebrow = cn(eyebrowBase, 'tracking-[0.08em] text-text-muted');
export const muted = 'text-text-muted';
export const small = 'text-[12.5px]';
export const strong = 'font-semibold text-text';
export const clamp2 = 'line-clamp-2';

/* ---------- Avatars, badges, tones ---------- */

const AVATAR_BASE =
  'inline-flex shrink-0 items-center justify-center border border-primary-soft-border bg-primary-soft font-[650] text-primary-ink';

export const avatar = {
  sm: cn(AVATAR_BASE, 'size-8 text-xs'),
  lg: cn(AVATAR_BASE, 'size-11 text-base'),
  xl: cn(AVATAR_BASE, 'size-16 text-[22px]'),
};

export const badge =
  'inline-flex h-[22px] items-center px-2 text-[11.5px] font-semibold whitespace-nowrap';
export const badgeMuted = 'border border-border bg-surface-muted text-text-muted';

/** Soft tone pairs for question types and status badges. */
export const tone = {
  blue: 'bg-tone-blue-bg text-tone-blue-fg',
  violet: 'bg-tone-violet-bg text-tone-violet-fg',
  amber: 'bg-tone-amber-bg text-tone-amber-fg',
  green: 'bg-tone-green-bg text-tone-green-fg',
  peach: 'bg-primary-soft text-primary-ink',
};

export const activeNavLink =
  'bg-primary-soft font-semibold text-text shadow-[inset_3px_0_var(--color-primary-lip)]';

/** Solid fills for the same tones (bars and segments). */
export const toneSolid = {
  blue: 'bg-tone-blue-fg',
  violet: 'bg-tone-violet-fg',
  amber: 'bg-level-medium',
  green: 'bg-tone-green-fg',
};

export const typeIcon = 'inline-flex size-7 shrink-0 items-center justify-center';

export const tag =
  'inline-flex border border-border bg-surface-muted px-2 py-px text-xs text-text-muted';
export const tagList = 'flex flex-wrap gap-1.5';

export const levelText = {
  easy: 'font-semibold capitalize text-level-easy',
  medium: 'font-semibold capitalize text-level-medium-text',
  hard: 'font-semibold capitalize text-level-hard',
};

export const levelFill = {
  easy: 'bg-level-easy',
  medium: 'bg-level-medium',
  hard: 'bg-level-hard',
};

export const codeChip = 'inline-flex px-[7px] py-px text-[11.5px] font-bold';

/* ---------- Forms ---------- */

export const field = 'flex min-w-0 flex-col gap-1.5';
export const fieldLabel = 'flex flex-wrap items-baseline gap-2 text-[13px] font-semibold text-text';
export const fieldHint = 'text-[12.5px] text-text-subtle';
export const fieldHintInline = 'text-[12.5px] font-normal text-text-subtle';
export const fieldError = 'text-[12.5px] font-medium text-danger';
export const fieldGrid = 'grid grid-cols-2 gap-4 max-sm:grid-cols-1';
export const fieldGrid3 = 'grid grid-cols-3 gap-4 max-sm:grid-cols-1';

/** Border, focus and invalid states shared by every text control; add height and padding. */
export const control =
  'w-full border border-border-strong bg-surface transition-[border-color,box-shadow] duration-[120ms] hover:border-border-hover focus:border-primary focus:shadow-focus focus:outline-none aria-invalid:border-danger read-only:bg-surface-muted read-only:text-text-muted';

export const input = cn(control, 'h-10 px-3');
export const inputSm = cn(control, 'h-[30px] px-2 text-[12.5px]');
export const inputNarrow = cn(control, 'h-[34px] w-[88px] px-2');
export const select = cn(
  control,
  'h-10 cursor-pointer appearance-none bg-(image:--image-select-chevron) bg-[position:right_10px_center] bg-no-repeat pr-[34px] pl-3',
);
export const textarea = cn(control, 'min-h-24 resize-y px-3 py-2.5 leading-[1.55]');
export const inputMono = 'font-mono tracking-[0.02em]';

/** Search box: wrap with this, then an absolutely placed icon and the input. */
export const searchInput = 'relative flex items-center';
export const searchIcon = 'pointer-events-none absolute left-3 text-text-subtle';
export const searchField = cn(control, 'h-10 pr-3 pl-9');

export const checkLine = 'inline-flex cursor-pointer items-center gap-2 text-text-muted';

export const segmented =
  'inline-flex gap-[3px] self-start border border-border bg-surface-muted p-[3px]';

export function segment(on, extra = '') {
  return cn(
    'h-8 border px-4 font-semibold in-disabled:cursor-default',
    on
      ? 'border-border-strong bg-surface text-text shadow-xs'
      : 'border-transparent bg-transparent text-text-muted hover:not-disabled:text-text',
    extra,
  );
}

/* ---------- Notices, empty and loading ---------- */

const NOTICE_BASE = 'flex items-start gap-2.5 border px-3.5 py-3 [&>svg]:mt-px [&>svg]:shrink-0';

export const notice = {
  error: cn(NOTICE_BASE, 'border-danger-border bg-danger-soft text-danger-ink'),
  info: cn(NOTICE_BASE, 'border-info-border bg-info-soft text-info-ink'),
  warning: cn(NOTICE_BASE, 'border-warning-border bg-warning-soft text-warning-ink'),
};
export const noticeTitle = 'font-semibold';

export const emptyInline =
  'border border-dashed border-border-strong p-3 text-center text-text-muted';

export const skeleton =
  'block animate-shimmer bg-[linear-gradient(90deg,var(--color-skeleton-a)_25%,var(--color-skeleton-b)_50%,var(--color-skeleton-a)_75%)] bg-size-[200%_100%]';

/* ---------- Dialogs ---------- */

const dialogSurface =
  'm-auto border border-border bg-surface p-[22px] text-text shadow-lg backdrop:bg-scrim';
export const dialog = cn(dialogSurface, 'w-[min(440px,calc(100vw-32px))]');
export const dialogWide = cn(dialogSurface, 'w-[min(620px,calc(100vw-32px))]');
const detailDialogSurface = cn(dialogSurface, 'max-h-[calc(100dvh-24px)] max-sm:p-4');
export const dialogLarge = cn(detailDialogSurface, 'w-[min(1024px,calc(100vw-24px))]');
export const dialogExtraWide = cn(detailDialogSurface, 'w-[min(1440px,calc(100vw-24px))]');
export const dialogTitle = 'text-[17px] font-[650] wrap-anywhere';
export const dialogDescription = 'mt-1.5 text-text-muted';
export const dialogActions = 'mt-1 flex justify-end gap-2 max-sm:flex-wrap';

/* ---------- Tables and lists ---------- */

export function accessRow(suspended, expired = false) {
  if (expired) return 'bg-gray-100 text-gray-600 grayscale hover:bg-gray-200';
  if (suspended) return 'bg-danger-soft hover:bg-red-100';
  return 'hover:bg-surface-muted/50';
}

export const table =
  'w-full min-w-[36rem] border-collapse text-[13.5px] [&_td]:border-b [&_td]:border-border [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle [&_th]:border-b [&_th]:border-border [&_th]:bg-surface-muted [&_th]:px-4 [&_th]:py-2.5 [&_th:not([class*=text-center])]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:whitespace-nowrap [&_th]:text-text-muted [&_tr:last-child_td]:border-b-0';
export const num = 'text-center tabular-nums';
export const rowLink =
  'cursor-pointer transition-colors duration-100 hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:shadow-none';

export const person = 'flex min-w-0 items-center gap-2.5';
export const personText = 'flex min-w-0 flex-col gap-0.5';
export const personName = 'truncate font-semibold';

/** Rows separated by a top border; the first row has none. */
export const dividedRow = 'border-t border-border first:border-t-0 first:pt-0';

export const filterBar = 'grid gap-2.5 border border-border bg-surface p-3';

/** People/item picker rows with a checkbox square. */
export const pickList =
  'flex max-h-[360px] flex-col overflow-y-auto border border-border [&>li+li]:border-t [&>li+li]:border-border';

export function pickRow(on) {
  return cn(
    'flex w-full items-center gap-2.5 border-0 px-3 py-2.5 text-left',
    on ? 'bg-primary-soft' : 'bg-surface hover:not-disabled:bg-surface-muted',
  );
}

export function pickCheck(on) {
  return cn(
    'inline-flex size-5 shrink-0 items-center justify-center border-[1.5px] text-on-primary',
    on ? 'border-primary bg-primary' : 'border-border-strong',
  );
}
