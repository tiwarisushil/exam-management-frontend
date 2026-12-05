import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { useToast } from '../../components/Toast.jsx';
import { isPlatform } from '../../config/organisation.js';
import { useClassCatalog } from '../../features/admin/queries.js';
import { useAssignableBatches } from '../../features/exams/queries.js';
import { button, card, control } from '../../lib/ui.js';

const dimensions = [
  ['batchIds', 'Batches', 'batches'],
  ['courseIds', 'Courses', 'courses'],
  ['classIds', 'Classes', 'classes'],
  ['boardIds', 'Boards', 'boards'],
];

function Checkboxes({ name, label, options, selected = [] }) {
  const active = new Set(options.map(({ id, _id }) => id ?? _id));
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-semibold">{label}</legend>
      {options.length === 0 && <p className="text-sm text-text-muted">No options available.</p>}
      {selected
        .filter((id) => !active.has(id))
        .map((id) => (
          <label key={id} className="flex items-center gap-2">
            <input name={name} type="checkbox" value={id} defaultChecked />
            {name === 'batches' ? id : 'Unavailable option'}
          </label>
        ))}
      {options.map(({ id, _id, name: optionName }) => {
        const value = id ?? _id;
        return (
          <label key={value} className="flex items-center gap-2">
            <input
              name={name}
              type="checkbox"
              value={value}
              defaultChecked={selected.includes(value)}
            />
            {optionName}
          </label>
        );
      })}
    </fieldset>
  );
}

export function MockMetadataPanel({ mock }) {
  const client = useQueryClient();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (data) => api.patch('/mock-exams/' + mock.id + '/metadata', data),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['mock-exams'] });
      toast.success('Mock access details saved');
    },
  });
  return isPlatform ? (
    <PlatformMockMetadataPanel mock={mock} save={save} />
  ) : (
    <OrganisationMockAudiencePanel mock={mock} save={save} />
  );
}

function PlatformMockMetadataPanel({ mock, save }) {
  const plans = useQuery({
    queryKey: ['mock-plans'],
    queryFn: async () => (await api.get('/mock-exams/plans')).data,
  });
  const curriculum = useQuery({
    queryKey: ['platform-curriculum'],
    queryFn: async () => (await api.get('/curriculum')).data,
  });
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount = data.get('amountMinor');
    save.mutate({
      planIds: data.getAll('planIds'),
      price: amount === '' ? null : { amountMinor: Number(amount), currency: data.get('currency') },
      eligibility: Object.fromEntries(dimensions.map(([field]) => [field, data.getAll(field)])),
    });
  }
  return (
    <section className={card}>
      <h2 className="font-semibold">Plans and price</h2>
      <ErrorNotice error={plans.error} title="Could not load plans" onRetry={plans.refetch} />
      <ErrorNotice
        error={curriculum.error}
        title="Could not load academic options"
        onRetry={curriculum.refetch}
      />
      <ErrorNotice error={save.error} title="Could not save mock access details" />
      {plans.data && curriculum.data && (
        <form className="grid max-w-2xl gap-4" onSubmit={submit}>
          <Checkboxes
            name="planIds"
            label="Included in plans"
            options={plans.data}
            selected={mock.planIds}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1">
              Price in minor units
              <input
                type="number"
                min="0"
                max="100000000"
                name="amountMinor"
                className={control}
                defaultValue={mock.price?.amountMinor ?? ''}
              />
            </label>
            <label className="grid gap-1">
              Currency code
              <input
                name="currency"
                className={control}
                maxLength={3}
                defaultValue={mock.price?.currency ?? 'INR'}
              />
            </label>
          </div>
          <p className="text-sm text-text-muted">
            Leave the price blank to omit it. A listed price is for display.
          </p>
          <div className="grid gap-4">
            <h3 className="font-semibold">Academic eligibility</h3>
            <p className="text-sm text-text-muted">
              Matching any selected value qualifies. Leave all options empty to allow every
              Individual academically.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {dimensions.map(([field, label, list]) => (
                <Checkboxes
                  key={field}
                  name={field}
                  label={label}
                  options={curriculum.data[list]}
                  selected={mock.eligibility?.[field]}
                />
              ))}
            </div>
          </div>
          <button className={button('primary')} disabled={save.isPending}>
            Save access details
          </button>
        </form>
      )}
    </section>
  );
}

function OrganisationMockAudiencePanel({ mock, save }) {
  const batches = useAssignableBatches();
  const classes = useClassCatalog();
  const classCodes = new Set(classes.data?.map((item) => item.code));
  const batchOptions = batches.data
    ?.filter(({ batch }) => !classCodes.has(batch))
    .map(({ batch, label }) => ({ id: batch, name: label ?? batch }));

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save.mutate({ batches: form.getAll('batches'), classIds: form.getAll('classIds') });
  }

  return (
    <section className={card}>
      <h2 className="font-semibold">Who can take this mock</h2>
      <p className="text-sm text-text-muted">
        Students who match any selected batch or class can enrol. Leave both lists empty to allow
        all students in your organisation.
      </p>
      <ErrorNotice error={batches.error} title="Could not load batches" onRetry={batches.refetch} />
      <ErrorNotice error={classes.error} title="Could not load classes" onRetry={classes.refetch} />
      <ErrorNotice error={save.error} title="Could not save the audience" />
      {batchOptions && classes.data && (
        <form className="grid max-w-2xl gap-4" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Checkboxes
              name="batches"
              label="Batches"
              options={batchOptions}
              selected={mock.organisationAudience?.batches}
            />
            <Checkboxes
              name="classIds"
              label="Classes"
              options={classes.data}
              selected={mock.organisationAudience?.classIds}
            />
          </div>
          <button className={button('primary')} disabled={save.isPending}>
            Save audience
          </button>
        </form>
      )}
    </section>
  );
}
