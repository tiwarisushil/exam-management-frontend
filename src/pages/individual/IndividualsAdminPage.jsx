import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { useToast } from '../../components/Toast.jsx';
import {
  button,
  card,
  cardFlush,
  cardTitle,
  cn,
  input,
  page,
  pageTitle,
  select,
  table,
  tag,
} from '../../lib/ui.js';
import { pluralize } from '../../lib/format.js';

const accountsKey = ['individual-accounts'];
const plansKey = ['individual-plans'];

export function IndividualsAdminPage() {
  const client = useQueryClient();
  const toast = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [draftPlanName, setDraftPlanName] = useState(null);
  const planNameInput = useRef(null);
  const accounts = useQuery({
    queryKey: [...accountsKey, currentPage, pageSize],
    queryFn: () => api.get('/accounts', { query: { page: currentPage, limit: pageSize } }),
  });
  const plans = useQuery({
    queryKey: plansKey,
    queryFn: async () => (await api.get('/plans')).data,
  });
  const savePlan = useMutation({
    mutationFn: ({ plan, name }) =>
      plan
        ? api.patch('/plans/' + plan._id, { available: !plan.available })
        : api.post('/plans', { name }),
    onSuccess: async (_result, { plan }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: plansKey }),
        client.invalidateQueries({ queryKey: ['mock-plans'] }),
      ]);
      toast.success(plan ? 'Individual plans updated' : 'Plan created');
    },
  });
  const assignPlan = useMutation({
    mutationFn: ({ accountId, planId }) =>
      api.patch('/accounts/' + accountId + '/plan', { planId }),
    onSuccess: async ({ data }) => {
      await client.invalidateQueries({ queryKey: accountsKey });
      toast.success(data.planId ? 'Plan assigned' : 'Plan removed');
    },
  });

  const meta = accounts.data?.meta;
  const busy = savePlan.isPending || assignPlan.isPending;
  const planName = draftPlanName?.trim() ?? '';

  return (
    <div className={page}>
      <h1 className={pageTitle}>Individuals</h1>

      <section className="grid gap-3" aria-labelledby="registered-individuals-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="registered-individuals-title" className={cardTitle}>
            Registered individuals
          </h2>
          {meta && <p className="text-sm text-text-muted">{pluralize(meta.total, 'account')}</p>}
        </div>
        <ErrorNotice
          error={accounts.error}
          title="Could not load accounts"
          onRetry={accounts.refetch}
        />
        <ErrorNotice error={assignPlan.error} title="Could not update the assigned plan" />
        <div className={cardFlush}>
          <div
            className="min-w-0 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-labelledby="registered-individuals-title"
          >
            <table
              aria-labelledby="registered-individuals-title"
              className={cn(table, 'table-fixed max-sm:[&_td]:px-2 max-sm:[&_th]:px-2')}
            >
              <thead>
                <tr>
                  <th scope="col" className="w-[28%]">
                    Name
                  </th>
                  <th scope="col" className="w-[38%]">
                    Email
                  </th>
                  <th scope="col">Plan</th>
                </tr>
              </thead>
              <tbody>
                {accounts.isPending && (
                  <tr>
                    <td colSpan={3} className="text-center text-text-muted">
                      <span role="status">Loading accounts…</span>
                    </td>
                  </tr>
                )}
                {accounts.data?.data.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center text-text-muted">
                      No registered individuals yet.
                    </td>
                  </tr>
                )}
                {accounts.data?.data.map((account) => {
                  const saving =
                    assignPlan.isPending && assignPlan.variables.accountId === account._id;
                  const planId = saving ? assignPlan.variables.planId : account.individualPlanId;
                  return (
                    <tr key={account._id}>
                      <td className="font-semibold wrap-anywhere">{account.fullName}</td>
                      <td className="text-text-muted wrap-anywhere">{account.email}</td>
                      <td>
                        <select
                          aria-label={'Plan for ' + account.fullName}
                          aria-busy={saving}
                          className={cn(select, 'max-w-60 disabled:opacity-60 max-sm:pl-2')}
                          value={planId ?? ''}
                          disabled={busy || !plans.data}
                          onChange={(event) =>
                            assignPlan.mutate({
                              accountId: account._id,
                              planId: event.target.value || null,
                            })
                          }
                        >
                          <option value="">No plan</option>
                          {(plans.data ?? [])
                            .filter(
                              (plan) => plan.available || plan._id === account.individualPlanId,
                            )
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

      <section className={card} aria-labelledby="individual-plans-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="individual-plans-title" className={cardTitle}>
              Individual plans
            </h2>
            <p className="mt-0.5 text-sm text-text-muted">
              Plans control access to platform mocks that require a plan.
            </p>
          </div>
          <button
            type="button"
            className={button('primary')}
            disabled={busy}
            onClick={() => {
              savePlan.reset();
              setDraftPlanName('');
            }}
          >
            <Plus size={18} aria-hidden="true" />
            Create plan
          </button>
        </div>
        <ErrorNotice
          error={plans.error}
          title="Could not load Individual plans"
          onRetry={plans.refetch}
        />
        {savePlan.variables?.plan && (
          <ErrorNotice error={savePlan.error} title="Could not update the plan" />
        )}
        {plans.data?.length > 0 && (
          <ul className="divide-y divide-border border-t border-border">
            {plans.data.map((plan) => (
              <li
                key={plan._id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {plan.name}
                  {!plan.available && <span className={tag}>Archived</span>}
                </span>
                <button
                  type="button"
                  className={button('secondary', 'sm')}
                  aria-label={(plan.available ? 'Archive ' : 'Restore ') + plan.name}
                  disabled={busy}
                  onClick={() => savePlan.mutate({ plan })}
                >
                  {plan.available ? 'Archive' : 'Restore'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <FormDialog
        open={draftPlanName !== null}
        title="Create plan"
        initialFocusRef={planNameInput}
        submitLabel="Create plan"
        submitDisabled={planName.length < 2}
        busy={savePlan.isPending}
        error={savePlan.error?.message}
        onClose={() => setDraftPlanName(null)}
        onSubmit={() =>
          savePlan.mutate({ name: planName }, { onSuccess: () => setDraftPlanName(null) })
        }
      >
        <Field label="Plan name" hint="Use 2 to 80 characters.">
          {(props) => (
            <input
              {...props}
              ref={planNameInput}
              className={input}
              value={draftPlanName ?? ''}
              onChange={(event) => setDraftPlanName(event.target.value)}
              disabled={savePlan.isPending}
              required
              maxLength={80}
            />
          )}
        </Field>
      </FormDialog>
    </div>
  );
}
