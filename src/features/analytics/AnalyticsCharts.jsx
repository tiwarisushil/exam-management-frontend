import { Pagination } from '../../components/Pagination.jsx';
import { formatPercent } from '../../lib/format.js';
import { card, cn } from '../../lib/ui.js';

const chartColors = ['bg-primary-lip', 'bg-teal-600'];

export function Metrics({ values }) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden border border-border bg-border gap-px lg:grid-cols-4">
      {values.map(([label, value]) => (
        <div key={label} className="min-w-0 bg-surface px-3 py-3 sm:px-5">
          <dt className="text-xs font-medium wrap-anywhere text-text-muted">{label}</dt>
          <dd className="mt-1.5 text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums">
            {typeof value === 'number' ? value.toLocaleString() : (value ?? '—')}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Rows({ title, columns, rows, pagination }) {
  return (
    <section className={card}>
      {title && <h2 className="font-semibold">{title}</h2>}
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                {columns.map((label) => (
                  <th scope="col" key={label} className="px-3 py-2">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ key, cells }) => (
                <tr key={key} className="border-b border-border last:border-0">
                  {cells.map((cell, index) => (
                    <td key={columns[index]} className="px-3 py-2.5">
                      {cell ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-text-muted">No data for this selection.</p>
      )}
      {pagination && <Pagination {...pagination} />}
    </section>
  );
}

export function BarChart({
  title,
  subtitle,
  buckets,
  labels,
  scores = false,
  children,
  className,
}) {
  const values = buckets.flatMap((bucket) => bucket.values);
  const hasActivity = values.some((value) => value != null);
  const step = Math.max(1, Math.ceil(Math.max(...values.map((value) => value ?? 0)) / 4));
  const top = scores ? 100 : step * 4;
  const ticks = [top, top * 0.75, top * 0.5, top * 0.25, 0];
  const tickLabel = (value) => (scores ? formatPercent(value) : value.toLocaleString());
  return (
    <section className={cn(card, 'min-w-0', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-0.5 text-xs text-text-muted">{subtitle}</p>
        </div>
        {children}
      </div>
      {labels && (
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-text-muted">
          {labels.map((label, index) => (
            <li key={label} className="flex items-center gap-1.5">
              <span className={'size-2.5 ' + chartColors[index]} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      )}
      {hasActivity ? (
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2 sm:grid-cols-[minmax(2.75rem,auto)_minmax(0,1fr)]">
          <div
            aria-hidden="true"
            className="-my-1.5 flex flex-col justify-between text-right text-[11px] whitespace-nowrap tabular-nums text-text-muted"
          >
            {ticks.map((tick) => (
              <span key={tick}>{tickLabel(tick)}</span>
            ))}
          </div>
          <div className="relative h-32 border-b border-border sm:h-40">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col justify-between"
            >
              {ticks.slice(0, -1).map((tick) => (
                <span key={tick} className="border-t border-border" />
              ))}
              <span />
            </div>
            <ol className="relative flex h-full items-end" aria-label={title}>
              {buckets.map(({ key, label, detail, values }) => {
                const counts = values.map((value, index) => {
                  const count = scores && value == null ? 'no grades' : tickLabel(value ?? 0);
                  return labels ? labels[index] + ' ' + count : count;
                });
                const summary = [detail ?? label, ...counts].join(' · ');
                return (
                  <li
                    key={key}
                    title={summary}
                    tabIndex={detail ? 0 : undefined}
                    className="group flex h-full min-w-0 flex-1 items-end justify-center gap-px focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="sr-only">{summary}</span>
                    {detail && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto hidden w-fit max-w-full border border-border bg-surface px-2 py-1 text-xs shadow-sm group-hover:block group-focus-visible:block"
                      >
                        {summary}
                      </span>
                    )}
                    {values.map((value, index) => (
                      <span
                        key={chartColors[index]}
                        aria-hidden="true"
                        className={'w-[70%] max-w-4 min-w-0 ' + chartColors[index]}
                        style={{ height: Math.min(100, ((value ?? 0) / top) * 100) + '%' }}
                      />
                    ))}
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="col-start-2 mt-2 flex flex-wrap justify-between gap-x-1 gap-y-0.5 text-[11px] tabular-nums text-text-muted">
            {[...new Set([0, Math.floor(buckets.length / 2), buckets.length - 1])].map((index) => (
              <span key={buckets[index].key}>{buckets[index].label}</span>
            ))}
          </div>
        </div>
      ) : (
        <p className="grid min-h-32 place-items-center border-t border-border text-sm text-text-muted">
          No activity in this period.
        </p>
      )}
    </section>
  );
}

const defaultBands = {
  0: '0–<20%',
  20: '20–<40%',
  40: '40–<60%',
  60: '60–<80%',
  80: '80–100%',
  Other: 'Outside range',
};

export function ScoreBar({ label, count, scale }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] items-center gap-2 text-sm sm:grid-cols-[7rem_minmax(0,1fr)_auto]">
      <span className="wrap-anywhere">{label}</span>
      <span className="h-3 bg-surface-muted" aria-hidden="true">
        <span
          className="block h-full bg-primary-lip"
          style={{ width: `${(100 * count) / scale}%` }}
        />
      </span>
      <span className="tabular-nums">{count.toLocaleString()}</span>
    </li>
  );
}

export function DefaultScoreBands({ distribution }) {
  if (!distribution.length) {
    return <p className="text-sm text-text-muted">No graded scores in this period.</p>;
  }
  const scale = Math.max(1, ...distribution.map(({ count }) => count));
  return (
    <ul className="space-y-2">
      {distribution.map(({ _id, count }) => (
        <ScoreBar key={_id} label={defaultBands[_id]} count={count} scale={scale} />
      ))}
    </ul>
  );
}
