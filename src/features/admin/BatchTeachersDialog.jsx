import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { batchApi } from '../../api/endpoints.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { input } from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { useUsers } from './queries.js';

export function BatchTeachersDialog({ batchName, busy, error, onSave, onClose }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [changes, setChanges] = useState(new Map());
  const term = useDebouncedValue(search.trim(), 250);
  const teachers = useUsers({
    role: 'teacher',
    page,
    limit: 10,
    sort: 'fullName email',
    search: term || undefined,
  });
  const members = useQuery({
    queryKey: ['batches', 'teachers', batchName],
    queryFn: async () => (await batchApi.teachers(batchName)).data,
  });
  const assigned = new Set(members.data);
  const loading =
    teachers.isPending || members.isPending || teachers.isPlaceholderData || search.trim() !== term;
  const ready = !loading && teachers.isSuccess && members.isSuccess;
  function toggle(id, checked) {
    setChanges((current) => {
      const next = new Map(current);
      if (checked === assigned.has(id)) next.delete(id);
      else next.set(id, checked);
      return next;
    });
  }
  function submit() {
    const assign = [],
      remove = [];
    for (const [id, checked] of changes) {
      if (checked) assign.push(id);
      else remove.push(id);
    }
    onSave({ assign, remove });
  }
  return (
    <FormDialog
      open
      title={'Assign teachers to ' + batchName}
      submitLabel="Save changes"
      busy={busy}
      error={error}
      submitDisabled={!changes.size || !ready}
      onSubmit={submit}
      onClose={onClose}
    >
      <input
        className={input}
        type="search"
        aria-label="Search teachers"
        placeholder="Search by name or email"
        maxLength={120}
        value={search}
        disabled={busy}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
      />
      <ErrorNotice
        error={members.error}
        onRetry={members.refetch}
        title="Could not load batch assignments"
      />
      <ErrorNotice
        error={teachers.error}
        onRetry={teachers.refetch}
        title="Could not load teachers"
      />
      {loading && <Spinner label="Loading teachers" />}
      {ready && (
        <>
          {teachers.data.data.length ? (
            <fieldset disabled={busy} className="grid min-w-0 max-h-72 gap-1 overflow-y-auto">
              <legend className="sr-only">Teachers assigned to this batch</legend>
              {teachers.data.data.map((teacher) => (
                <label
                  key={teacher.id}
                  className="flex items-center gap-3 px-2 py-1.5 hover:bg-surface-muted"
                >
                  <input
                    type="checkbox"
                    className="shrink-0"
                    checked={changes.get(teacher.id) ?? assigned.has(teacher.id)}
                    onChange={(e) => toggle(teacher.id, e.target.checked)}
                  />
                  <span className="min-w-0">
                    <span className="block font-medium wrap-anywhere">{teacher.fullName}</span>
                    <span className="block wrap-anywhere text-sm text-text-muted">
                      {teacher.email}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="text-sm text-text-muted">
              {term ? 'No matching teachers.' : 'No teachers in this organisation yet.'}
            </p>
          )}
          <Pagination page={page} totalPages={teachers.data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </FormDialog>
  );
}
