import { cn } from '../../lib/ui.js';

const quotaNumber = new Intl.NumberFormat('en-IN');
const quotaResetDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function QuestionGenerationQuota({
  quota,
  className,
  showTitle = false,
  compact = false,
  plannedCount,
  plannedLabel = 'This paper',
  projectedLabel = 'Left after this paper',
}) {
  if (!quota) return '—';
  const forecasting = plannedCount != null;
  const projected = forecasting && quota.remaining != null ? quota.remaining - plannedCount : null;
  return (
    <div className={cn('grid gap-1.5 text-xs', className)}>
      {showTitle && (
        <div className="flex flex-wrap items-center justify-between gap-1 font-semibold">
          <p>Monthly AI questions</p>
          {compact && (
            <span className="text-primary-ink tabular-nums">
              {quota.limit == null
                ? 'Unlimited'
                : `${quotaNumber.format(quota.remaining)} of ${quotaNumber.format(quota.limit)} left`}
            </span>
          )}
        </div>
      )}
      {compact && quota.limit > 0 && (
        <div aria-hidden="true" className="my-1 flex h-1.5 overflow-hidden rounded-full bg-border">
          <div
            className="shrink-0 bg-primary"
            style={{ width: `${(100 * (quota.limit - quota.remaining)) / quota.limit}%` }}
          />
          {forecasting && (
            <div
              className="shrink-0 bg-primary opacity-40"
              style={{ width: `${(100 * plannedCount) / quota.limit}%` }}
            />
          )}
        </div>
      )}
      <dl
        aria-live={forecasting ? 'polite' : undefined}
        className={cn(
          'grid grid-cols-3 gap-x-3 gap-y-2',
          compact ? 'items-end' : forecasting ? 'sm:grid-cols-5' : 'whitespace-nowrap',
        )}
      >
        {!compact && (
          <div>
            <dt className="text-text-muted">Limit</dt>
            <dd className="font-semibold tabular-nums">
              {quota.limit == null ? 'Unlimited' : quotaNumber.format(quota.limit)}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-text-muted">Used</dt>
          <dd className="font-semibold tabular-nums">{quotaNumber.format(quota.used)}</dd>
        </div>
        {!compact && (
          <div>
            <dt className="text-text-muted">{forecasting ? 'Left now' : 'Left'}</dt>
            <dd className="font-semibold tabular-nums">
              {quota.remaining == null ? 'Unlimited' : quotaNumber.format(quota.remaining)}
            </dd>
          </div>
        )}
        {forecasting && (
          <>
            <div>
              <dt className="text-text-muted">{plannedLabel}</dt>
              <dd className="font-semibold tabular-nums">{quotaNumber.format(plannedCount)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{projectedLabel}</dt>
              <dd className="font-semibold tabular-nums">
                {projected == null
                  ? 'Unlimited'
                  : projected < 0
                    ? 'Over limit'
                    : quotaNumber.format(projected)}
              </dd>
            </div>
          </>
        )}
      </dl>
      {quota.reserved > 0 && (
        <p className="text-text-muted">
          {quotaNumber.format(quota.reserved)} reserved by active jobs
        </p>
      )}
      <p className="text-text-muted">
        Resets{' '}
        <time dateTime={quota.resetsAt}>
          {quotaResetDate.format(new Date(quota.resetsAt))}, 00:00 UTC
        </time>
      </p>
    </div>
  );
}
