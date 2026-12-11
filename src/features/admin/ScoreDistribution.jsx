import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { button, card, cn, control, fieldError, select } from '../../lib/ui.js';

import { DefaultScoreBands, ScoreBar } from '../analytics/AnalyticsCharts.jsx';

export function ScoreDistribution({ results, scope, range, onRangeChange, children, className }) {
  const [mode, setMode] = useState(range ? (range.min === range.max ? 'exact' : 'range') : 'bands');
  const [minimum, setMinimum] = useState(range?.min ?? '');
  const [maximum, setMaximum] = useState(range?.max ?? '');
  const [invalidRange, setInvalidRange] = useState(false);
  const custom = useQuery({
    queryKey: ['analytics', 'score-range', scope, range],
    queryFn: async () =>
      (await api.get('/admin/analytics/score-range', { query: { ...scope, ...range } })).data,
    enabled: Boolean(range),
  });

  function apply(event) {
    event.preventDefault();
    const min = Number(minimum);
    const max = mode === 'exact' ? min : Number(maximum);
    if (min > max) {
      setInvalidRange(true);
      return;
    }
    onRangeChange({ min, max });
  }

  const appliedLabel =
    range && (range.min === range.max ? `${range.min}%` : `${range.min}–${range.max}%`);
  return (
    <section className={cn(card, 'min-w-0', className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="font-semibold">Score distribution</h2>
        <form
          className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 max-sm:grid max-sm:w-full max-sm:grid-cols-[repeat(2,minmax(0,1fr))_auto] max-sm:items-end"
          onSubmit={apply}
          onInput={() => setInvalidRange(false)}
        >
          <select
            aria-label="Score view"
            className={cn(
              select,
              'h-8! w-auto! max-w-full pr-8! pl-2! text-[13px] max-sm:col-span-3 max-sm:h-11! max-sm:w-full! max-sm:text-base',
            )}
            value={mode}
            onChange={(event) => {
              setMode(event.target.value);
              setInvalidRange(false);
              if (event.target.value === 'bands') onRangeChange(null);
            }}
          >
            <option value="bands">Default bands</option>
            <option value="exact">Exact percentage</option>
            <option value="range">Percentage range</option>
          </select>
          {mode !== 'bands' && (
            <>
              <label className="flex min-w-0 items-center gap-1.5 text-xs font-medium max-sm:grid">
                <span aria-hidden="true">{mode === 'exact' ? 'Score %' : 'Min %'}</span>
                <input
                  aria-label={mode === 'exact' ? 'Percentage' : 'Minimum percentage'}
                  className={cn(
                    control,
                    'h-8 w-18! px-2 text-[13px] max-sm:h-11 max-sm:w-full! max-sm:text-base',
                  )}
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  value={minimum}
                  onChange={(event) => setMinimum(event.target.value)}
                />
              </label>
              {mode === 'range' && (
                <label className="flex min-w-0 items-center gap-1.5 text-xs font-medium max-sm:grid">
                  <span aria-hidden="true">Max %</span>
                  <input
                    aria-label="Maximum percentage"
                    className={cn(
                      control,
                      'h-8 w-18! px-2 text-[13px] max-sm:h-11 max-sm:w-full! max-sm:text-base',
                    )}
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    required
                    value={maximum}
                    onChange={(event) => setMaximum(event.target.value)}
                    aria-invalid={invalidRange}
                  />
                </label>
              )}
              <button
                className={button('secondary', 'sm') + ' max-sm:col-start-3 max-sm:h-11'}
                type="submit"
              >
                Apply
              </button>
            </>
          )}
        </form>
      </div>
      {children}
      {mode !== 'bands' && (
        <p className="text-xs text-text-muted">
          Scores are rounded to two decimal places.
          {mode === 'range' && ' Both endpoints are included.'}
        </p>
      )}
      {invalidRange && (
        <p className={fieldError} role="alert">
          Maximum percentage must be at least the minimum.
        </p>
      )}
      {range ? (
        <div className="grid gap-2" aria-live="polite" aria-busy={custom.isFetching}>
          <ErrorNotice
            error={custom.error}
            title="Could not load score range"
            onRetry={custom.refetch}
          />
          {custom.isPending && <Spinner label="Loading matching scores" />}
          {custom.data && (
            <>
              <ul aria-label="Matching scores">
                <ScoreBar
                  label={appliedLabel}
                  count={custom.data.count}
                  scale={Math.max(1, custom.data.total)}
                />
              </ul>
              <p className="text-xs text-text-muted">
                {custom.data.count.toLocaleString()} of {custom.data.total.toLocaleString()} graded
                scores match.
              </p>
            </>
          )}
        </div>
      ) : (
        <DefaultScoreBands distribution={results.distribution} />
      )}
    </section>
  );
}
