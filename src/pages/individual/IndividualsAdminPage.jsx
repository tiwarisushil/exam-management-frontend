import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';

import { api } from '../../api/client.js';
import { AccessStatusButton } from '../../components/AccessStatusButton.jsx';
import { AccessStatusFilter } from '../../components/AccessStatusFilter.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { useToast } from '../../components/useToast.js';
import {
  accessRow,
  cardFlush,
  cardTitle,
  cn,
  iconButton,
  input,
  page,
  pageTitle,
  select,
  table,
} from '../../lib/ui.js';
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
  const [status, setStatus] = useState('');
  const search = useDebouncedValue(filter.trim(), 300);
  const accounts = useQuery({
    queryKey: [...accountsKey, currentPage, pageSize, search, status, dates],
    queryFn: () =>
      api.get('/accounts', {
        query: { page: currentPage, limit: pageSize, search, status, ...dates },
      }),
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

  const changeStatus = useMutation({
    mutationFn: ({ id, status }) => api.patch('/accounts/' + id + '/status', { status }),
    onSuccess: async ({ data }, { name }) => {
      if (status && accounts.data?.data.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
      await client.invalidateQueries({ queryKey: accountsKey });
      toast.success(name + (data.status === 'active' ? ' enabled' : ' suspended'));
    },
  });

  const meta = accounts.data?.meta;
  const [selected, setSelected] = useState(null);
  const remove = useMutation({
    mutationFn: (id) => api.delete('/accounts/' + id),
    onSuccess: async () => {
      setSelected(null);
      if (accounts.data?.data.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
      await client.invalidateQueries();
      toast.success('Individual account permanently deleted');
    },
  });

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
          actions={
            <AccessStatusFilter
              value={status}
              onChange={(value) => {
                setStatus(value);
                setCurrentPage(1);
              }}
            />
          }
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
        <ErrorNotice error={changeStatus.error} title="Could Not Update Individual Status" />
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
                'min-w-[58rem]! table-fixed [&_td]:px-3! [&_td]:py-2! [&_th]:px-3!',
              )}
            >
              <thead>
                <tr>
                  <th scope="col" className="w-1/5">
                    Name
                  </th>
                  <th scope="col" className="w-[27%]">
                    Email
                  </th>
                  <th scope="col" className="w-32">
                    Status
                  </th>
                  <th scope="col" className="w-28">
                    Joined
                  </th>
                  <th scope="col">AI allowance</th>
                  <th scope="col" className="w-20 text-center">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {accounts.isPending && (
                  <tr>
                    <td colSpan={6} className="text-center text-text-muted">
                      <span role="status">Loading accounts…</span>
                    </td>
                  </tr>
                )}
                {accounts.data?.data.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-text-muted">
                      {search || status || dates.dateFrom || dates.dateTo
                        ? 'No matching individuals.'
                        : 'No registered individuals yet.'}
                    </td>
                  </tr>
                )}
                {accounts.data?.data.map((account) => {
                  const suspended = account.status === 'disabled';
                  const saving =
                    assignPlan.isPending && assignPlan.variables.accountId === account._id;
                  const planId = saving
                    ? assignPlan.variables.planId
                    : account.aiQuotaId === undefined
                      ? account.individualPlanId
                      : account.aiQuotaId;
                  return (
                    <tr key={account._id} className={accessRow(suspended)}>
                      <td className="font-semibold wrap-anywhere">
                        <Link
                          className="text-primary-ink hover:underline"
                          to={'/individuals/' + account._id}
                        >
                          {account.fullName}
                        </Link>
                      </td>
                      <td className="text-text-muted wrap-anywhere">{account.email}</td>
                      <td>
                        <AccessStatusButton
                          name={account.fullName}
                          suspended={suspended}
                          disabled={changeStatus.isPending || remove.isPending}
                          onClick={() =>
                            changeStatus.mutate({
                              id: account._id,
                              name: account.fullName,
                              status: suspended ? 'active' : 'disabled',
                            })
                          }
                        />
                      </td>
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
                          className={cn(
                            select,
                            'h-8! max-w-60 pl-2! text-[13px] disabled:opacity-60',
                          )}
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
                      <td className="text-center">
                        <button
                          type="button"
                          className={cn(iconButton, 'text-danger! hover:bg-danger-soft!')}
                          title="Delete individual"
                          aria-label={'Delete ' + account.fullName}
                          disabled={saving || remove.isPending || changeStatus.isPending}
                          onClick={() => {
                            remove.reset();
                            setSelected(account);
                          }}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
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
      <ConfirmDialog
        open={Boolean(selected)}
        title="Delete individual?"
        description={
          selected &&
          `This will sign out ${selected.fullName} (${selected.email}) and permanently delete their account. This cannot be undone.`
        }
        tone="danger"
        confirmLabel="Delete permanently"
        busy={remove.isPending}
        onCancel={() => setSelected(null)}
        onConfirm={() => remove.mutate(selected._id)}
      >
        <ErrorNotice error={remove.error} title="Could Not Delete Individual" />
      </ConfirmDialog>
    </div>
  );
}
