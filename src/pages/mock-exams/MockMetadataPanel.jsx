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
import { button, card, sectionTitle } from '../../lib/ui.js';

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
    <div className="flex min-w-0 flex-col gap-2 bg-surface-muted p-3">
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
  const curriculum = useQuery({
    queryKey: ['platform-curriculum'],
    queryFn: async () => (await api.get('/curriculum')).data,
  });
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save.mutate({
      bundleOnly: data.has('bundleOnly'),
      eligibility: Object.fromEntries(dimensions.map(([field]) => [field, data.getAll(field)])),
    });
  }
  return (
    <div className="grid gap-4">
      <ErrorNotice
        error={curriculum.error}
        title="Could Not Load Academic Options"
        onRetry={curriculum.refetch}
      />
      <ErrorNotice error={save.error} title="Could Not Save Mock Access Details" />
      {curriculum.isPending && <Spinner label="Loading access settings" />}
      {curriculum.data && (
        <form className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" onSubmit={submit}>
          <section className={card} aria-labelledby="mock-plans-heading">
            <h2 id="mock-plans-heading" className={sectionTitle}>
              <Layers size={18} aria-hidden="true" /> Bundle access
            </h2>
            <label className="flex gap-2">
              <input type="checkbox" name="bundleOnly" defaultChecked={mock.bundleOnly} />
              Reserve for bundles before publishing
            </label>
            <p className="text-sm text-text-muted">
              A test included in a published bundle stays protected after removal or archival.
              Existing buyers keep access.
            </p>
            <Link className={button('secondary', 'sm')} to="/bundles">
              Manage bundles
            </Link>
          </section>
          <section className={card} aria-labelledby="mock-eligibility-heading">
            <div>
              <h2 id="mock-eligibility-heading" className={sectionTitle}>
                <GraduationCap size={18} aria-hidden="true" /> Academic Eligibility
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
      <h2 className="font-semibold">Who Can Take This Mock</h2>
      <p className="text-sm text-text-muted">
        Students who match any selected batch or class can enrol. Leave both lists empty to allow
        all students in your organisation.
      </p>
      <ErrorNotice error={batches.error} title="Could Not Load Batches" onRetry={batches.refetch} />
      <ErrorNotice error={classes.error} title="Could Not Load Classes" onRetry={classes.refetch} />
      <ErrorNotice error={save.error} title="Could Not Save the Audience" />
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
