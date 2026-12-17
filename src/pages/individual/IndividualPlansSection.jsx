import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { useToast } from '../../components/useToast.js';
import { button, card, cardTitle, input, tag } from '../../lib/ui.js';
import { individualPlansQuery } from './individual-plans-query.js';

export function IndividualPlansSection() {
  const client = useQueryClient();
  const toast = useToast();
  const plans = useQuery(individualPlansQuery);
  const [draftPlanName, setDraftPlanName] = useState(null);
  const [editing, setEditing] = useState(null);
  const [limit, setLimit] = useState('');
  const planNameInput = useRef(null);
  const savePlan = useMutation({
    mutationFn: ({ plan, changes }) =>
      plan ? api.patch('/plans/' + plan._id, changes) : api.post('/plans', changes),
    onSuccess: async (_result, { plan }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: individualPlansQuery.queryKey }),
        client.invalidateQueries({ queryKey: ['mock-plans'] }),
      ]);
      toast.success(plan ? 'AI allowance updated' : 'AI allowance created');
    },
  });
  const planName = draftPlanName?.trim() ?? '';

  function openPlan(plan = null) {
    savePlan.reset();
    setEditing(plan);
    setLimit(String(plan?.monthlyAiQuestionLimit ?? ''));
    setDraftPlanName(plan?.name ?? '');
  }

  return (
    <>
      <section className={card} aria-labelledby="individual-plans-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="individual-plans-title" className={cardTitle}>
              AI question allowances
            </h2>
            <p className="mt-0.5 text-sm text-text-muted">
              Set monthly AI question limits and assign them under Individuals. Bundle purchases do
              not affect these limits.
            </p>
          </div>
          <button
            type="button"
            className={button('primary')}
            disabled={savePlan.isPending}
            onClick={() => openPlan()}
          >
            <Plus size={18} aria-hidden="true" />
            Create AI allowance
          </button>
        </div>
        <ErrorNotice
          error={plans.error}
          title="Could Not Load AI question allowances"
          onRetry={plans.refetch}
        />
        {draftPlanName === null && savePlan.variables?.changes.available !== undefined && (
          <ErrorNotice error={savePlan.error} title="Could Not Update the allowance" />
        )}
        {plans.isPending && <p role="status">Loading AI allowances…</p>}
        {plans.data?.length === 0 && (
          <p className="text-sm text-text-muted">No AI allowances yet.</p>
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
                  <span className="text-sm font-normal text-text-muted">
                    {plan.monthlyAiQuestionLimit ?? 'Unlimited'} AI questions per learner per month
                  </span>
                  {!plan.available && <span className={tag}>Archived</span>}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={button('secondary', 'sm')}
                    aria-label={'Edit ' + plan.name}
                    disabled={savePlan.isPending}
                    onClick={() => openPlan(plan)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={button('secondary', 'sm')}
                    aria-label={(plan.available ? 'Archive ' : 'Restore ') + plan.name}
                    disabled={savePlan.isPending}
                    onClick={() =>
                      savePlan.mutate({ plan, changes: { available: !plan.available } })
                    }
                  >
                    {plan.available ? 'Archive' : 'Restore'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <FormDialog
        open={draftPlanName !== null}
        title={editing ? 'Edit AI allowance' : 'Create AI allowance'}
        initialFocusRef={planNameInput}
        submitLabel={editing ? 'Save changes' : 'Create AI allowance'}
        submitDisabled={
          planName.length < 2 ||
          (limit === '' && (!editing || editing.monthlyAiQuestionLimit != null)) ||
          !Number.isInteger(Number(limit)) ||
          Number(limit) < 0 ||
          Number(limit) > 1000000
        }
        busy={savePlan.isPending}
        error={savePlan.error?.message}
        onClose={() => setDraftPlanName(null)}
        onSubmit={() =>
          savePlan.mutate(
            {
              plan: editing,
              changes: {
                name: planName,
                ...(limit !== '' && { monthlyAiQuestionLimit: Number(limit) }),
              },
            },
            { onSuccess: () => setDraftPlanName(null) },
          )
        }
      >
        <Field label="Allowance name" hint="Use 2 to 80 characters.">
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
        <Field
          label="AI-generated questions per UTC month"
          hint="Each learner can use this allowance for mock tests only. Each generated question counts once. Enter 0 to disable AI generation."
        >
          {(props) => (
            <input
              {...props}
              className={input}
              type="number"
              required={!editing || editing.monthlyAiQuestionLimit != null}
              placeholder={
                editing && editing.monthlyAiQuestionLimit == null ? 'Unlimited' : undefined
              }
              min="0"
              max="1000000"
              step="1"
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
              disabled={savePlan.isPending}
            />
          )}
        </Field>
      </FormDialog>
    </>
  );
}
