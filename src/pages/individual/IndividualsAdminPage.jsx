import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';

import { api } from '../../api/client.js';
import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { useToast } from '../../components/useToast.js';
import { cardFlush, cardTitle, cn, input, page, pageTitle, select, table } from '../../lib/ui.js';
import { formatDate, pluralize } from '../../lib/format.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { applyDateRange, DATE_OPTIONS, readDateRange } from '../../lib/date-range.js';

import { individualPlansQuery } from './individual-plans-query.js';

const PlatformEntityAnalytics = lazy(() =>
  import('../admin/AnalyticsPage.jsx').then((module) => ({
    default: module.PlatformEntityAnalytics,
  })),
);

const accountsKey = ['individual-accounts'];

export function IndividualsAdminPage() {
  const client = useQueryClient();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const dates = readDateRange(params);
  const { id: analyticsId } = useParams();
  const previousAnalyticsId = params.get('analytics');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filter, setFilter] = useState('');
  const search = useDebouncedValue(filter.trim(), 300);
  const accounts = useQuery({
    queryKey: [...accountsKey, currentPage, pageSize, search, dates],
    queryFn: () =>
      api.get('/accounts', { query: { page: currentPage, limit: pageSize, search, ...dates } }),
    enabled: !analyticsId && !previousAnalyticsId,
  });
  const plans = useQuery({
    ...individualPlansQuery,
    enabled: !analyticsId && !previousAnalyticsId,
  });
  const assignPlan = useMutation({
    mutationFn: ({ accountId, planId }) =>
      api.patch('/accounts/' + accountId + '/ai-quota', { planId }),
    onSuccess: async ({ data }) => {
      await client.invalidateQueries({ queryKey: accountsKey });
      toast.success(data.planId ? 'AI allowance assigned' : 'AI allowance removed');
    },
  });

  const meta = accounts.data?.meta;

  if (analyticsId) {
    return (
      <div className={page}>
        <Suspense fallback={<FullPageState loading title="Loading Individual Analytics" />}>
          <PlatformEntityAnalytics view="individuals" id={analyticsId} />
        </Suspense>
      </div>
    );
  }

  if (previousAnalyticsId) {
    return <Navigate replace to={'/individuals/' + encodeURIComponent(previousAnalyticsId)} />;
  }

  return (
    <div className={page}>
      <h1 className={pageTitle}>Individuals</h1>

      <section className="grid gap-3" aria-labelledby="registered-individuals-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="registered-individuals-title" className={cardTitle}>
            Registered Individuals
          </h2>
          {meta && <p className="text-sm text-text-muted">{pluralize(meta.total, 'account')}</p>}
        </div>
        <DateRangeFilter
          label="Filter individuals"
          applied={dates}
          options={DATE_OPTIONS.accounts}
          onChange={(range) => {
            setCurrentPage(1);
            setParams((current) => applyDateRange(current, range), { replace: true });
          }}
        >
          <input
            type="search"
            aria-label="Search individual names"
            placeholder="Find an individual"
            className={cn(input, 'max-w-xs')}
            maxLength={120}
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setCurrentPage(1);
            }}
          />
        </DateRangeFilter>
        <ErrorNotice
          error={accounts.error}
          title="Could Not Load Accounts"
          onRetry={accounts.refetch}
        />
        <ErrorNotice
          error={plans.error}
          title="Could Not Load AI allowances"
          onRetry={plans.refetch}
        />
        <ErrorNotice error={assignPlan.error} title="Could Not Update the AI allowance" />
        <div className={cardFlush}>
          <div
            className="min-w-0 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-labelledby="registered-individuals-title"
          >
            <table
              aria-labelledby="registered-individuals-title"
              className={cn(
                table,
                'min-w-[36rem] table-fixed max-sm:[&_td]:px-2 max-sm:[&_th]:px-2',
              )}
            >
              <thead>
                <tr>
                  <th scope="col" className="w-1/4">
                    Name
                  </th>
                  <th scope="col" className="w-1/3">
                    Email
                  </th>
                  <th scope="col" className="w-28">
                    Joined
                  </th>
                  <th scope="col">AI allowance</th>
                </tr>
              </thead>
              <tbody>
                {accounts.isPending && (
                  <tr>
                    <td colSpan={4} className="text-center text-text-muted">
                      <span role="status">Loading accounts…</span>
                    </td>
                  </tr>
                )}
                {accounts.data?.data.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-text-muted">
                      {search ? 'No matching individuals.' : 'No registered individuals yet.'}
                    </td>
                  </tr>
                )}
                {accounts.data?.data.map((account) => {
                  const saving =
                    assignPlan.isPending && assignPlan.variables.accountId === account._id;
                  const planId = saving
                    ? assignPlan.variables.planId
                    : account.aiQuotaId === undefined
                      ? account.individualPlanId
                      : account.aiQuotaId;
                  return (
                    <tr key={account._id}>
                      <td className="font-semibold wrap-anywhere">
                        <Link
                          className="text-primary-ink hover:underline"
                          to={'/individuals/' + account._id}
                        >
                          {account.fullName}
                        </Link>
                      </td>
                      <td className="text-text-muted wrap-anywhere">{account.email}</td>
                      <td className="whitespace-nowrap text-text-muted">
                        {account.createdAt ? (
                          <time dateTime={account.createdAt}>{formatDate(account.createdAt)}</time>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <select
                          aria-label={'AI allowance for ' + account.fullName}
                          aria-busy={saving}
                          className={cn(select, 'max-w-60 disabled:opacity-60 max-sm:pl-2')}
                          value={planId ?? ''}
                          disabled={assignPlan.isPending || !plans.data}
                          onChange={(event) =>
                            assignPlan.mutate({
                              accountId: account._id,
                              planId: event.target.value || null,
                            })
                          }
                        >
                          <option value="">No allowance</option>
                          {(plans.data ?? [])
                            .filter((plan) => plan.available || plan._id === planId)
                            .map((plan) => (
                              <option key={plan._id} value={plan._id} disabled={!plan.available}>
                                {plan.name}
                                {plan.available ? '' : ' (archived)'}
                              </option>
                            ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <Pagination
          page={currentPage}
          totalPages={meta?.totalPages}
          pageSize={pageSize}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          onChange={setCurrentPage}
        />
      </section>
    </div>
  );
}
