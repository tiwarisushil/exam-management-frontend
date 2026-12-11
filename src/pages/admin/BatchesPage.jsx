import { useLocalPagination } from '../../lib/pagination.js';
import { Pagination } from '../../components/Pagination.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Layers3, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { batchApi } from '../../api/endpoints.js';
import { BatchAudienceFields } from '../../features/admin/BatchAudienceFields.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { useToast } from '../../components/useToast.js';
import { BatchStudentsDialog } from '../../features/admin/BatchStudentsDialog.jsx';
import { BatchTeachersDialog } from '../../features/admin/BatchTeachersDialog.jsx';
import { MobileTableLabel } from '../../features/admin/MobileTableLabel.jsx';
import { useClassCatalog } from '../../features/admin/queries.js';
import { applyDateRange, readDateRange } from '../../lib/date-range.js';
import { formatDate } from '../../lib/format.js';
import {
  button,
  card,
  cardFlush,
  cn,
  iconButton,
  input,
  linkQuiet,
  num,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  rowEnd,
  searchField,
  searchIcon,
  searchInput,
  table,
} from '../../lib/ui.js';

const batchKey = ['batches'];
const assignmentButton = cn(button('secondary', 'sm'), 'max-md:h-11 max-md:gap-1 max-md:px-1');

export function BatchesPage() {
  const classes = useClassCatalog();
  const [dialog, setDialog] = useState(null);
  const [search, setSearch] = useState('');
  const [params, setParams] = useSearchParams();
  const dates = readDateRange(params);
  const toast = useToast();
  const client = useQueryClient();
  const batches = useQuery({
    queryKey: [...batchKey, dates],
    queryFn: async () => (await batchApi.list(dates)).data,
  });
  const operations = {
    create: ({ name, classIds }) => batchApi.create(name, classIds),
    edit: ({ batch, name, classIds }) => batchApi.rename(batch.name, name, classIds),
    remove: ({ batch }) => batchApi.remove(batch.name),
    assign: ({ batch, changes }) => batchApi.updateStudents(batch.name, changes),
    teachers: ({ batch, changes }) => batchApi.updateTeachers(batch.name, changes),
  };
  const save = useMutation({
    mutationFn: (input) => operations[input.kind](input),
    onSuccess: ({ data }, { kind }) => {
      setDialog(null);
      if (kind === 'assign') {
        const { assignedCount, unassignedCount } = data;
        const messages = [];
        if (assignedCount) messages.push(`${assignedCount} assigned.`);
        if (unassignedCount) messages.push(`${unassignedCount} unassigned.`);
        toast.success('Batch updated', messages.join(' ') || 'No membership changes were needed.');
      } else {
        toast.success(
          {
            create: 'Batch created',
            edit: 'Batch updated',
            remove: 'Batch deleted',
            teachers: 'Teacher assignments saved',
          }[kind],
        );
      }
      return Promise.all(
        [batchKey, ['overview-people'], ['users'], ['exams'], ['mock-exams']].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
    onError: (error, { kind }) => {
      if (kind === 'remove') {
        setDialog(null);
        toast.error('Could not delete batch', error.message);
      }
    },
  });

  function open(kind, batch) {
    save.reset();
    setDialog({ kind, batch });
  }

  const rows = (batches.data ?? []).filter((item) =>
    item.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const pagination = useLocalPagination(rows, JSON.stringify([search, dates]));

  return (
    <div className={cn(page, 'min-w-0 max-sm:gap-4')}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Batches</h1>
          <p className={pageSubtitle}>
            Manage student groups used in exam assignments and mock audiences.
          </p>
        </div>
        <button
          type="button"
          className={cn(button('primary'), 'max-sm:h-11 max-sm:w-full')}
          onClick={() => open('create')}
        >
          <Plus size={18} aria-hidden="true" />
          Add batch
        </button>
      </header>
      <DateRangeFilter
        label="Filter batches"
        applied={dates}
        onChange={(range) =>
          setParams((current) => applyDateRange(current, range), { replace: true })
        }
      >
        <label className={cn(searchInput, 'max-w-sm')}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <input
            aria-label="Search batches"
            placeholder="Search batches"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={cn(searchField, 'min-w-0 max-sm:h-11')}
          />
        </label>
      </DateRangeFilter>
      <ErrorNotice error={batches.error} title="Could not load batches" onRetry={batches.refetch} />
      {batches.isPending && <FullPageState loading title="Loading batches" />}
      {batches.data && (
        <>
          {rows.length === 0 ? (
            <div className={card}>
              <EmptyState
                icon={Layers3}
                title={
                  batches.data.length || dates.dateFrom || dates.dateTo
                    ? 'No matching batches'
                    : 'No batches yet'
                }
              />
            </div>
          ) : (
            <section className={cardFlush}>
              <div className="min-w-0 md:overflow-x-auto">
                <table
                  role="table"
                  className={cn(
                    table,
                    'max-md:block max-md:min-w-0! max-md:[&_td]:border-0! max-md:[&_td]:p-0!',
                  )}
                >
                  <thead role="rowgroup" className="max-md:sr-only">
                    <tr role="row">
                      <th scope="col" role="columnheader">
                        Batch
                      </th>
                      <th scope="col" role="columnheader">
                        Created
                      </th>
                      <th scope="col" role="columnheader" className={num}>
                        Students
                      </th>
                      <th scope="col" role="columnheader" className={num}>
                        Active
                      </th>
                      <th scope="col" role="columnheader">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    role="rowgroup"
                    className="max-md:block max-md:divide-y max-md:divide-border"
                  >
                    {pagination.rows.map((batch) => (
                      <tr
                        key={batch.name}
                        role="row"
                        className="max-md:relative max-md:grid max-md:grid-cols-3 max-md:gap-3 max-md:p-3"
                      >
                        <th
                          scope="row"
                          role="rowheader"
                          className="text-left font-semibold max-md:col-span-3 max-md:border-0! max-md:bg-transparent! max-md:p-0! max-md:pr-23! max-md:whitespace-normal!"
                        >
                          <div className="wrap-anywhere max-md:text-sm max-md:text-text">
                            {batch.name}
                          </div>
                          <div className="text-xs font-normal wrap-anywhere text-text-muted">
                            {batch.classIds?.length
                              ? batch.classIds
                                  .map(
                                    (id) =>
                                      classes.data?.find((item) => item.id === id)?.name ??
                                      'Unavailable',
                                  )
                                  .join(', ')
                              : 'All students'}
                          </div>
                        </th>
                        <td role="cell">
                          <MobileTableLabel>Created</MobileTableLabel>
                          {batch.createdAt ? formatDate(batch.createdAt) : '—'}
                        </td>
                        <td role="cell" className={cn(num, 'max-md:text-left')}>
                          <MobileTableLabel>Students</MobileTableLabel>
                          <Link
                            to={{
                              pathname: '/admin/students',
                              search: new URLSearchParams({ batch: batch.name }).toString(),
                            }}
                            aria-label={'View students in ' + batch.name}
                            className={cn(
                              linkQuiet,
                              'max-md:inline-block max-md:min-w-8 max-md:underline',
                            )}
                          >
                            {batch.studentCount}
                          </Link>
                        </td>
                        <td role="cell" className={cn(num, 'max-md:text-left')}>
                          <MobileTableLabel>Active</MobileTableLabel>
                          {batch.activeStudentCount}
                        </td>
                        <td role="cell" className="max-md:col-span-3">
                          <div className={cn(rowEnd, 'max-md:grid max-md:grid-cols-2')}>
                            <button
                              type="button"
                              className={assignmentButton}
                              aria-label={'Assign students to ' + batch.name}
                              onClick={() => open('assign', batch)}
                            >
                              <Users size={15} aria-hidden="true" />
                              Assign students
                            </button>
                            <button
                              type="button"
                              className={assignmentButton}
                              aria-label={'Assign teachers to ' + batch.name}
                              onClick={() => open('teachers', batch)}
                            >
                              <GraduationCap size={15} aria-hidden="true" />
                              Assign teachers
                            </button>
                            <button
                              type="button"
                              className={cn(
                                iconButton,
                                'max-md:absolute max-md:top-1 max-md:right-12 max-md:size-11',
                              )}
                              title="Edit batch"
                              aria-label={'Edit ' + batch.name}
                              onClick={() => open('edit', batch)}
                            >
                              <Pencil size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className={cn(
                                iconButton,
                                'hover:text-danger max-md:absolute max-md:top-1 max-md:right-1 max-md:size-11',
                              )}
                              title="Delete batch"
                              aria-label={'Delete ' + batch.name}
                              onClick={() => open('remove', batch)}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination {...pagination.controls} />
              </div>
            </section>
          )}
        </>
      )}
      {dialog && (dialog.kind === 'create' || dialog.kind === 'edit') && (
        <BatchNameDialog
          dialog={dialog}
          classes={classes}
          save={save}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'assign' && (
        <BatchStudentsDialog
          batchName={dialog.batch.name}
          allowedClassIds={dialog.batch.classIds}
          customBatches={batches.data ?? []}
          busy={save.isPending}
          error={save.error?.message}
          onSave={(changes) => save.mutate({ ...dialog, changes })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'teachers' && (
        <BatchTeachersDialog
          batchName={dialog.batch.name}
          busy={save.isPending}
          error={save.error?.message}
          onSave={(changes) => save.mutate({ ...dialog, changes })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'remove' && (
        <ConfirmDialog
          open
          title={'Delete ' + dialog.batch.name + '?'}
          description="Students in this batch will be unassigned automatically. Their accounts and classes are kept. A batch used in an exam or mock audience must be removed from that assessment first."
          confirmLabel="Delete batch"
          tone="danger"
          busy={save.isPending}
          onConfirm={() => save.mutate(dialog)}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function BatchNameDialog({ dialog, classes, save, onClose }) {
  const [name, setName] = useState(dialog.batch?.name ?? '');
  const nameInput = useRef(null);
  const [classIds, setClassIds] = useState(dialog.batch?.classIds ?? []);
  const creating = dialog.kind === 'create';

  function submit() {
    const original = dialog.batch?.classIds ?? [];
    const changed =
      original.length !== classIds.length || classIds.some((id) => !original.includes(id));
    save.mutate({
      ...dialog,
      name: name.trim(),
      classIds: creating || changed ? classIds : undefined,
    });
  }

  return (
    <FormDialog
      open
      initialFocusRef={nameInput}
      size="wide"
      title={creating ? 'Add batch' : 'Edit batch'}
      submitLabel={creating ? 'Create batch' : 'Save changes'}
      submitDisabled={!name.trim() || classes.isPending || classes.isError}
      busy={save.isPending}
      error={save.error?.message}
      onClose={onClose}
      onSubmit={submit}
    >
      <Field label="Batch name">
        {(props) => (
          <input
            {...props}
            ref={nameInput}
            className={input}
            value={name}
            maxLength={50}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>
      <ErrorNotice
        error={classes.error}
        title="Could not load Class/Course options"
        onRetry={classes.refetch}
      />
      <BatchAudienceFields
        classes={classes.data ?? []}
        selected={classIds}
        disabled={save.isPending}
        audience="students"
        onChange={(id, checked) =>
          setClassIds((current) =>
            checked ? [...current, id] : current.filter((item) => item !== id),
          )
        }
      />
    </FormDialog>
  );
}
