import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Info, Minus } from 'lucide-react';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';

import { card, cn, segment, segmented, select, table } from '../../lib/ui.js';

/* ---------- Formatting ---------- */

export const pct = (value) => (value == null ? '—' : `${Math.round(value * 10) / 10}%`);
export const num = (value) => (value == null ? '—' : Number(value).toLocaleString());
export const signed = (value, unit = ' pts') =>
  value == null ? '—' : `${value > 0 ? '+' : ''}${Math.round(value * 10) / 10}${unit}`;
const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const day = (value) => (value ? dateFormat.format(new Date(value)) : '—');
export const shortDay = (value) =>
  value ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(new Date(value)) : '';

/* ---------- Colour meaning ---------- */

export const TONES = {
  good: { text: 'text-success', soft: 'bg-success-soft border-success-border text-success', fill: 'bg-success' },
  watch: { text: 'text-warning', soft: 'bg-warning-soft border-warning-border text-warning-ink', fill: 'bg-level-medium' },
  bad: { text: 'text-danger', soft: 'bg-danger-soft border-danger-border text-danger-ink', fill: 'bg-danger' },
  info: { text: 'text-info', soft: 'bg-info-soft border-info-border text-info-ink', fill: 'bg-info' },
  muted: { text: 'text-text-muted', soft: 'bg-surface-muted border-border text-text-muted', fill: 'bg-border-strong' },
};

export const BANDS = {
  strong: { label: 'Strong', tone: 'good' },
  good: { label: 'Good', tone: 'good' },
  fair: { label: 'Fair', tone: 'watch' },
  needs_help: { label: 'Needs help', tone: 'bad' },
  limited: { label: 'Not enough data', tone: 'muted' },
};

export const BAND_HELP =
  'Based on the share of questions answered correctly: Strong 85%+, Good 70–84%, Fair 50–69%, Needs help below 50%. Fewer than 3 questions shows "Not enough data".';

/** Tone for a score compared with the pass mark. */
export function scoreTone(value, passPercent) {
  if (value == null) return 'muted';
  if (value >= Math.max(passPercent + 20, 70)) return 'good';
  if (value >= passPercent) return 'watch';
  return 'bad';
}

/* ---------- Primitives ---------- */

export function InfoTip({ text, label = 'What does this mean?' }) {
  const id = useId();
  const trigger = useRef(null);
  const tip = useRef(null);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    if (!open) return;
    // Table scroll containers clip descendants, so anchor the portal in viewport coordinates.
    const position = () => {
      const rect = trigger.current.getBoundingClientRect();
      const { width, height } = tip.current.getBoundingClientRect();
      const left = Math.min(rect.left + (rect.width - width) / 2, document.documentElement.clientWidth - width - 8);
      const above = rect.top - height - 6;
      tip.current.style.left = Math.max(8, left) + 'px';
      tip.current.style.top = (above >= 8 ? above : rect.bottom + 6) + 'px';
    };
    const dismiss = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    position();
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    window.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('keydown', dismiss);
    };
  }, [open, text]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="inline-flex size-5 items-center justify-center align-middle text-text-subtle hover:text-text focus-visible:text-text"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={(event) => { if (event.currentTarget !== document.activeElement) setOpen(false); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <Info size={14} aria-hidden="true" />
      </button>
      {open && createPortal(
        <span
          ref={tip}
          id={id}
          role="tooltip"
          className="pointer-events-none fixed z-50 w-64 max-w-[calc(100vw-1rem)] border border-border bg-text px-3 py-2 text-left text-xs leading-relaxed font-normal whitespace-normal text-surface shadow-lg"
        >
          {text}
        </span>,
        document.body,
      )}
    </>
  );
}

export function Badge({ tone = 'muted', children }) {
  return (
    <span className={cn('inline-flex h-[22px] items-center border px-2 text-[11.5px] font-semibold whitespace-nowrap', TONES[tone].soft)}>
      {children}
    </span>
  );
}

export function BandBadge({ band }) {
  const meta = BANDS[band] ?? BANDS.limited;
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function Change({ value, unit = ' pts' }) {
  if (value == null) return <span className="text-text-muted">—</span>;
  const Icon = value > 0 ? ArrowUp : value < 0 ? ArrowDown : Minus;
  const tone = value > 0 ? 'text-success' : value < 0 ? 'text-danger' : 'text-text-muted';
  return (
    <span className={cn('inline-flex items-center gap-0.5 font-semibold tabular-nums', tone)}>
      <Icon size={13} aria-hidden="true" />
      {signed(value, unit)}
    </span>
  );
}

export function Stat({ label, value, hint, info, tone }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border border-border bg-surface p-4">
      <p className="flex items-center gap-1 text-xs font-semibold text-text-muted">
        {label}
        {info && <InfoTip text={info} />}
      </p>
      <p className={cn('text-[26px] leading-tight font-[650] tabular-nums', tone && TONES[tone].text)}>{value}</p>
      {hint && <p className="text-xs text-text-muted">{hint}</p>}
    </div>
  );
}

export function StatGrid({ children }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;
}

export function Section({ title, description, info, actions, children, className }) {
  return (
    <section className={cn(card, 'min-w-0', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1 text-base font-semibold">
            {title}
            {info && <InfoTip text={info} />}
          </h2>
          {description && <p className="mt-0.5 text-sm text-text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Insights({ items }) {
  if (!items?.length) return null;
  return (
    <section className={cn(card, 'gap-3')} aria-labelledby="insights-title">
      <h2 id="insights-title" className="text-base font-semibold">
        Key insights
      </h2>
      <ul className="grid gap-2">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-2.5 text-sm">
            <span aria-hidden="true" className={cn('mt-1.5 size-2 shrink-0 rounded-full', TONES[item.tone]?.fill ?? TONES.info.fill)} />
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Empty({ children }) {
  return <p className="border border-dashed border-border-strong p-4 text-center text-sm text-text-muted">{children}</p>;
}

/** Horizontal bar 0–100 with a coloured fill. */
export function Bar({ value, tone = 'info', label }) {
  const width = Math.max(0, Math.min(100, value ?? 0));
  return (
    <div className="h-2 w-full bg-surface-muted" role="img" aria-label={label ?? pct(value)}>
      <div className={cn('h-full', TONES[tone].fill)} style={{ width: width + '%' }} />
    </div>
  );
}

/** Stacked correct / wrong / skipped bar with a legend. */
export function OutcomeBar({ correct = 0, wrong = 0, skipped = 0 }) {
  const total = correct + wrong + skipped;
  if (!total) return <Empty>No answers recorded.</Empty>;
  const parts = [
    ['Correct', correct, 'bg-success'],
    ['Wrong', wrong, 'bg-danger'],
    ['Skipped', skipped, 'bg-border-strong'],
  ];
  return (
    <div className="grid gap-2">
      <div className="flex h-3 w-full overflow-hidden" role="img" aria-label={parts.map(([l, v]) => `${l} ${v}`).join(', ')}>
        {parts.map(([label, value, fill]) =>
          value ? <div key={label} className={fill} style={{ width: (100 * value) / total + '%' }} /> : null,
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        {parts.map(([label, value, fill]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn('size-2.5', fill)} />
            {label} <strong className="text-text tabular-nums">{num(value)}</strong> ({pct((100 * value) / total)})
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One row per item with a bar. Used for subjects, topics and difficulty. */
export function BarList({ items, empty = 'No data yet.' }) {
  if (!items.length) return <Empty>{empty}</Empty>;
  return (
    <ul className="grid gap-3">
      {items.map((item) => (
        <li key={item.key} className="grid gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
            <span className="min-w-0 font-medium wrap-anywhere">
              {item.label}
              {item.sub && <span className="ml-1.5 text-xs font-normal text-text-muted">{item.sub}</span>}
            </span>
            <span className="flex items-center gap-2 text-xs text-text-muted">
              {item.detail}
              {item.band && <BandBadge band={item.band} />}
            </span>
          </div>
          <Bar value={item.value} tone={BANDS[item.band]?.tone ?? item.tone ?? 'info'} label={`${item.label} ${pct(item.value)}`} />
          {item.children}
        </li>
      ))}
    </ul>
  );
}

/** Topic list with expandable subtopics. */
export function TopicList({ topics, empty }) {
  return (
    <BarList
      empty={empty}
      items={topics.map((t) => ({
        key: t.topicId,
        label: t.name,
        sub: t.subjectName,
        value: t.correctPercent,
        band: t.band,
        detail: `${t.correct} of ${t.questions} right · ${pct(t.correctPercent)}`,
        children:
          t.subtopics?.length > 1 ? (
            <details className="text-xs">
              <summary className="cursor-pointer text-text-muted hover:text-text">Subtopics ({t.subtopics.length})</summary>
              <ul className="mt-2 grid gap-1.5 border-l-2 border-border pl-3">
                {t.subtopics.map((s) => (
                  <li key={s.subtopicId} className="flex flex-wrap justify-between gap-2">
                    <span>{s.name}</span>
                    <span className="flex items-center gap-2 text-text-muted">
                      {s.correct} of {s.questions} right · {pct(s.correctPercent)} <BandBadge band={s.band} />
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null,
      }))}
    />
  );
}

export function DifficultyList({ rows }) {
  return (
    <BarList
      empty="No difficulty data yet."
      items={rows.map((d) => ({
        key: d.difficulty,
        label: d.difficulty[0].toUpperCase() + d.difficulty.slice(1),
        value: d.correctPercent,
        tone: d.correctPercent >= 70 ? 'good' : d.correctPercent >= 50 ? 'watch' : 'bad',
        detail: `${d.correct} of ${d.questions} right · ${pct(d.correctPercent)}`,
      }))}
    />
  );
}

/* ---------- Filters ---------- */

export function Segmented({ value, onChange, options, label }) {
  return (
    <div className={segmented} role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" className={segment(value === key, 'text-[13px]')} aria-pressed={value === key} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export const PERIODS = [
  [30, 'Last 30 days'],
  [90, 'Last 90 days'],
  [365, 'Last 12 months'],
  [0, 'All time'],
];

export function PeriodSelect({ value, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm text-text-muted">
      <span className="sr-only">Period</span>
      <select className={select + ' h-[38px] w-auto'} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {PERIODS.map(([days, label]) => (
          <option key={days} value={days}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function KindToggle({ value, onChange }) {
  return (
    <Segmented
      label="Paper type"
      value={value}
      onChange={onChange}
      options={[
        ['all', 'All'],
        ['exam', 'Exams'],
        ['mock', 'Mocks'],
      ]}
    />
  );
}

export function PageHeader({ eyebrow, title, subtitle, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold tracking-[0.08em] text-text-muted uppercase">{eyebrow}</p>}
        <h1 className="text-2xl font-[650] tracking-[-0.02em] wrap-anywhere">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/* ---------- Sortable table ---------- */

/**
 * columns: [{ key, label, render(row), sort(row) => comparable, align: 'right', info }]
 */
export function DataTable({ columns, rows, rowKey, initialSort, empty = 'Nothing to show.', pageSize = 25, label }) {
  const [sort, setSort] = useState(initialSort ?? null);
  const [limit, setLimit] = useState(pageSize);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((c) => c.key === sort.key);
    if (!column?.sort) return rows;
    return [...rows].sort((a, b) => {
      const x = column.sort(a);
      const y = column.sort(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      const order = typeof x === 'string' ? x.localeCompare(y) : x - y;
      return sort.dir === 'asc' ? order : -order;
    });
  }, [rows, sort, columns]);
  if (!rows.length) return <Empty>{empty}</Empty>;
  const visible = sorted.slice(0, limit);
  return (
    <div className="grid gap-3">
      <div className="overflow-x-auto border border-border" role="region" aria-label={label} tabIndex={0}>
        <table className={table}>
          <thead>
            <tr>
              {columns.map((column) => {
                const active = sort?.key === column.key;
                return (
                  <th key={column.key} scope="col" className={column.align === 'right' ? 'text-right!' : undefined} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    <span className="inline-flex items-center gap-1">
                      {column.sort ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 hover:text-text"
                          onClick={() => setSort({ key: column.key, dir: active && sort.dir === 'desc' ? 'asc' : 'desc' })}
                        >
                          {column.label}
                          {active && (sort.dir === 'asc' ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />)}
                        </button>
                      ) : (
                        column.label
                      )}
                      {column.info && <InfoTip text={column.info} />}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column) => (
                  <td key={column.key} className={column.align === 'right' ? 'text-right tabular-nums' : undefined}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length > limit && (
        <button type="button" className="self-start text-sm font-medium text-primary-ink hover:underline" onClick={() => setLimit(limit + pageSize)}>
          Show more ({sorted.length - limit} remaining)
        </button>
      )}
    </div>
  );
}

export function NameLink({ to, children }) {
  return (
    <Link to={to} className="font-medium text-primary-ink hover:underline">
      {children}
    </Link>
  );
}

export function LoadingBlock({ label = 'Loading analytics' }) {
  return (
    <div className="grid gap-3" aria-busy="true" aria-label={label}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[104px] animate-pulse border border-border bg-surface-muted" />
        ))}
      </div>
      <div className="h-64 animate-pulse border border-border bg-surface-muted" />
    </div>
  );
}
