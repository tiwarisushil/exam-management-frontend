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
  const planNameInput = useRef(null);
  const savePlan = useMutation({
    mutationFn: ({ plan, name }) =>
      plan
        ? api.patch('/plans/' + plan._id, { available: !plan.available })
        : api.post('/plans', { name }),
    onSuccess: async (_result, { plan }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: individualPlansQuery.queryKey }),
        client.invalidateQueries({ queryKey: ['mock-plans'] }),
      ]);
      toast.success(plan ? 'Individual plans updated' : 'Plan created');
    },
  });
  const planName = draftPlanName?.trim() ?? '';

  return (
    <>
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
            disabled={savePlan.isPending}
            onClick={() => {
              savePlan.reset();
              setDraftPlanName('');
            }}
          >
            <Plus size={18} aria-hidden="true" />
            Create individual plan
          </button>
        </div>
        <ErrorNotice
          error={plans.error}
          title="Could not load individual plans"
          onRetry={plans.refetch}
        />
        {savePlan.variables?.plan && (
          <ErrorNotice error={savePlan.error} title="Could not update the plan" />
        )}
        {plans.isPending && <p role="status">Loading individual plans…</p>}
        {plans.data?.length === 0 && (
          <p className="text-sm text-text-muted">No individual plans yet.</p>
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
                  disabled={savePlan.isPending}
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
        title="Create individual plan"
        initialFocusRef={planNameInput}
        submitLabel="Create individual plan"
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
    </>
  );
}
