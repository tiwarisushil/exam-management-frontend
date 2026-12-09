import { GraduationCap, Layers } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { SelectionDialog, SelectionTrigger } from '../../components/SelectionPicker.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { isPlatform } from '../../config/organisation.js';
import { useClassCatalog } from '../../features/admin/queries.js';
import { useAssignableBatches } from '../../features/exams/queries.js';
import { button, card, input, sectionTitle } from '../../lib/ui.js';

const dimensions = [
  ['classIds', 'Class/Course', 'classes'],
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

function AccessPicker({ name, label, options, initialSelection = [], disabled }) {
  const [selectedIds, setSelectedIds] = useState(initialSelection);
  const [search, setSearch] = useState(null);
  const choices = options.map(({ id, _id, name, title }) => ({
    value: id ?? _id,
    label: name,
    title,
  }));
  const labels = new Map(choices.map(({ value, label }) => [value, label]));
  const selected = selectedIds.map((value) => ({
    value,
    label: labels.get(value) ?? 'Unavailable option',
  }));

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-md bg-surface-muted p-3">
      <p className="text-sm font-semibold">{label}</p>
      <SelectionTrigger
        label={label.toLowerCase()}
        selected={selected}
        disabled={disabled || (!choices.length && !selected.length)}
        emptyText={choices.length ? 'None selected' : 'No options available'}
        onClick={() => setSearch('')}
      />
      {selectedIds.map((id) => (
        <input key={id} type="hidden" name={name} value={id} />
      ))}
      {search !== null && (
        <SelectionDialog
          title={label}
          options={[...choices, ...selected.filter(({ value }) => !labels.has(value))]}
          selectedIds={selectedIds}
          search={search}
          onSearchChange={setSearch}
          onToggle={(value) =>
            setSelectedIds((current) =>
              current.includes(value) ? current.filter((id) => id !== value) : [...current, value],
            )
          }
          onClose={() => setSearch(null)}
        />
      )}
    </div>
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
    <div className="grid gap-4">
      <ErrorNotice error={plans.error} title="Could not load plans" onRetry={plans.refetch} />
      <ErrorNotice
        error={curriculum.error}
        title="Could not load academic options"
        onRetry={curriculum.refetch}
      />
      <ErrorNotice error={save.error} title="Could not save mock access details" />
      {(plans.isPending || curriculum.isPending) && <Spinner label="Loading access settings" />}
      {plans.data && curriculum.data && (
        <form className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" onSubmit={submit}>
          <section className={card} aria-labelledby="mock-plans-heading">
            <h2 id="mock-plans-heading" className={sectionTitle}>
              <Layers size={18} aria-hidden="true" /> Plans and pricing
            </h2>
            {plans.data.length === 0 && !mock.planIds?.length ? (
              <div className="grid gap-2 rounded-md bg-surface-muted p-3 text-sm">
                <p className="text-text-muted">
                  Create an Individual plan to include this mock in it.
                </p>
                <Link
                  className="w-fit font-semibold text-primary-ink underline"
                  to="/plans?audience=individual"
                >
                  Manage individual plans
                </Link>
              </div>
            ) : (
              <AccessPicker
                name="planIds"
                label="Included plans"
                options={plans.data}
                initialSelection={mock.planIds}
                disabled={save.isPending}
              />
            )}
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(5rem,6rem)] gap-3">
              <label className="grid content-between gap-1 text-sm font-medium">
                Display price (minor units)
                <input
                  type="number"
                  min="0"
                  max="100000000"
                  name="amountMinor"
                  className={input}
                  placeholder="No price"
                  defaultValue={mock.price?.amountMinor ?? ''}
                />
              </label>
              <label className="grid content-between gap-1 text-sm font-medium">
                Currency
                <input
                  name="currency"
                  className={input}
                  maxLength={3}
                  defaultValue={mock.price?.currency ?? 'INR'}
                />
              </label>
            </div>
            <p className="text-sm text-text-muted">
              Optional. The price is shown in the catalogue.
            </p>
          </section>
          <section className={card} aria-labelledby="mock-eligibility-heading">
            <div>
              <h2 id="mock-eligibility-heading" className={sectionTitle}>
                <GraduationCap size={18} aria-hidden="true" /> Academic eligibility
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Learners qualify by matching any selection. Leave both groups empty to allow every
                Individual academically.
              </p>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
              {dimensions.map(([field, label, list]) => (
                <AccessPicker
                  key={field}
                  name={field}
                  label={label}
                  options={curriculum.data[list]}
                  initialSelection={mock.eligibility?.[field]}
                  disabled={save.isPending}
                />
              ))}
            </div>
          </section>
          <div className="flex justify-end lg:col-span-2">
            <button type="submit" className={button('primary')} disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save access details'}
            </button>
          </div>
        </form>
      )}
    </div>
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
