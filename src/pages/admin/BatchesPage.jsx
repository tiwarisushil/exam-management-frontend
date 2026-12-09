import { useLocalPagination } from '../../lib/pagination.js';
import { Pagination } from '../../components/Pagination.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Layers3, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';

import { batchApi } from '../../api/endpoints.js';
import { BatchAudienceFields } from '../../features/admin/BatchAudienceFields.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { useToast } from '../../components/useToast.js';
import { BatchStudentsDialog } from '../../features/admin/BatchStudentsDialog.jsx';
import { BatchTeachersDialog } from '../../features/admin/BatchTeachersDialog.jsx';
import { useClassCatalog } from '../../features/admin/queries.js';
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
  table,
} from '../../lib/ui.js';

const batchKey = ['batches'];

export function BatchesPage() {
  const classes = useClassCatalog();
  const [dialog, setDialog] = useState(null);
  const [search, setSearch] = useState('');
  const toast = useToast();
  const client = useQueryClient();
  const batches = useQuery({
    queryKey: batchKey,
    queryFn: async () => (await batchApi.list()).data,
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

  const pagination = useLocalPagination(rows, search);

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Batches</h1>
          <p className={pageSubtitle}>
            Manage student groups used in exam assignments and mock audiences.
          </p>
        </div>
        <button type="button" className={button('primary')} onClick={() => open('create')}>
          <Plus size={18} aria-hidden="true" />
          Add batch
        </button>
      </header>
      <ErrorNotice error={batches.error} title="Could not load batches" onRetry={batches.refetch} />
      {batches.isPending && <FullPageState loading title="Loading batches" />}
      {batches.data && (
        <>
          {batches.data.length > 0 && (
            <input
              aria-label="Search batches"
              placeholder="Search batches"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={cn(input, 'max-w-sm')}
            />
          )}
          {rows.length === 0 ? (
            <div className={card}>
              <EmptyState
                icon={Layers3}
                title={batches.data.length ? 'No matching batches' : 'No batches yet'}
              />
            </div>
          ) : (
            <section className={cardFlush}>
              <div className="overflow-x-auto">
                <table className={table}>
                  <thead>
                    <tr>
                      <th scope="col">Batch</th>
                      <th scope="col" className={num}>
                        Students
                      </th>
                      <th scope="col" className={num}>
                        Active
                      </th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagination.rows.map((batch) => (
                      <tr key={batch.name}>
                        <th scope="row" className="text-left font-semibold">
                          <div>{batch.name}</div>
                          <div className="text-xs font-normal text-text-muted">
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
                        <td className={num}>
                          <Link
                            to={{
                              pathname: '/admin/students',
                              search: new URLSearchParams({ batch: batch.name }).toString(),
                            }}
                            aria-label={'View students in ' + batch.name}
                            className={linkQuiet}
                          >
                            {batch.studentCount}
                          </Link>
                        </td>
                        <td className={num}>{batch.activeStudentCount}</td>
                        <td>
                          <div className={rowEnd}>
                            <button
                              type="button"
                              className={button('secondary', 'sm')}
                              aria-label={'Assign students to ' + batch.name}
                              onClick={() => open('assign', batch)}
                            >
                              <Users size={15} aria-hidden="true" />
                              Assign students
                            </button>
                            <button
                              type="button"
                              className={button('secondary', 'sm')}
                              aria-label={'Assign teachers to ' + batch.name}
                              onClick={() => open('teachers', batch)}
                            >
                              <GraduationCap size={15} aria-hidden="true" />
                              Assign teachers
                            </button>
                            <button
                              type="button"
                              className={iconButton}
                              title="Edit batch"
                              aria-label={'Edit ' + batch.name}
                              onClick={() => open('edit', batch)}
                            >
                              <Pencil size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className={cn(iconButton, 'hover:text-danger')}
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
