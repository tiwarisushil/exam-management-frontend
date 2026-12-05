import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { useToast } from '../../components/Toast.jsx';
import { button, card, input, page, pageSubtitle, pageTitle, select, tag } from '../../lib/ui.js';

const optionsKey = ['academic-options'];

export function AcademicOptionsPage() {
  const client = useQueryClient();
  const toast = useToast();
  const options = useQuery({
    queryKey: optionsKey,
    queryFn: async () => (await api.get('/academic-options')).data,
  });
  const save = useMutation({
    mutationFn: ({ option, name, kind }) =>
      option
        ? api.patch('/academic-options/' + option._id, { isActive: !option.isActive })
        : api.post('/academic-options', { kind, name }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: optionsKey }),
        client.invalidateQueries({ queryKey: ['platform-curriculum'] }),
      ]);
      toast.success('Batches and courses updated');
    },
  });

  function createOption(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    save.mutate(
      { name: data.get('name'), kind: data.get('kind') },
      { onSuccess: () => form.reset() },
    );
  }

  return (
    <div className={page}>
      <header>
        <h1 className={pageTitle}>Batches and courses</h1>
        <p className={pageSubtitle}>
          Manage the options used in Individual academic profiles and platform mock eligibility.
        </p>
      </header>
      <section className={card} aria-label="Batch and course options">
        <ErrorNotice
          error={options.error}
          title="Could not load batches and courses"
          onRetry={options.refetch}
        />
        <ErrorNotice error={save.error} title="Could not save the option" />
        <form onSubmit={createOption} className="flex flex-wrap items-end gap-3">
          <Field label="Type" className="w-full sm:w-40">
            {(props) => (
              <select {...props} name="kind" className={select}>
                <option value="batch">Batch</option>
                <option value="course">Course</option>
              </select>
            )}
          </Field>
          <Field label="Name" className="w-full sm:max-w-sm">
            {(props) => <input {...props} name="name" className={input} required maxLength={120} />}
          </Field>
          <button type="submit" className={button('primary')} disabled={save.isPending}>
            Add option
          </button>
        </form>
        {options.isPending && (
          <p role="status" className="text-text-muted">
            Loading batches and courses…
          </p>
        )}
        {options.data?.length === 0 && (
          <p className="text-text-muted">No batches or courses yet.</p>
        )}
        {options.data?.length > 0 && (
          <ul className="divide-y divide-border border-t border-border">
            {options.data.map((option) => (
              <li
                key={option._id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {option.name}
                  <span className={tag}>{option.kind === 'batch' ? 'Batch' : 'Course'}</span>
                  {!option.isActive && <span className={tag}>Archived</span>}
                </span>
                <button
                  type="button"
                  className={button('secondary', 'sm')}
                  aria-label={(option.isActive ? 'Archive ' : 'Restore ') + option.name}
                  disabled={save.isPending}
                  onClick={() => save.mutate({ option })}
                >
                  {option.isActive ? 'Archive' : 'Restore'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
