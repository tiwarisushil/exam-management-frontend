import { useLocalPagination } from '../../lib/pagination.js';
import { Pagination } from '../../components/Pagination.jsx';
import { Archive, ArchiveRestore, Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../../api/client.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useToast } from '../../components/useToast.js';
import { MobileTableLabel } from '../../features/admin/MobileTableLabel.jsx';
import {
  useBoardMetrics,
  useDeleteBoard,
  useSaveBoard,
  useSetBoardActive,
} from '../../features/admin/queries.js';
import { pluralize } from '../../lib/format.js';
import {
  button,
  card,
  cardFlush,
  checkLine,
  cn,
  codeChip,
  iconButton,
  input,
  linkQuiet,
  muted,
  num,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  personName,
  personText,
  rowEnd,
  small,
  table,
  tone,
} from '../../lib/ui.js';

const fieldGridCode = 'grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4 max-sm:grid-cols-1';
const boardMetric = cn(num, 'max-md:flex max-md:flex-col max-md:justify-between max-md:text-left');
const boardAction = cn(iconButton, 'max-md:size-11');

/**
 * Boards are created by admins like classes: "CBSE", "ISC", "State Board".
 * Subjects are shared by every board; questions are tagged with the boards they
 * suit, which is how the question bank is segregated. Order controls how they
 * are listed.
 */
export function BoardsPage() {
  const toast = useToast();
  const metrics = useBoardMetrics();
  const setActive = useSetBoardActive();
  const remove = useDeleteBoard();
  const [deleting, setDeleting] = useState(null); // null | board row
  const [editing, setEditing] = useState(null); // null | 'new' | board row
  const [showArchived, setShowArchived] = useState(false);

  const all = metrics.data ?? [];
  const archivedCount = all.filter((item) => !item.isActive).length;
  const visible = showArchived ? all : all.filter((item) => item.isActive);

  const pagination = useLocalPagination(visible, showArchived);

  if (metrics.isPending) return <FullPageState loading title="Loading boards" />;

  async function toggle(item) {
    try {
      await setActive.mutateAsync({ id: item.id, active: !item.isActive });
      toast.success(item.isActive ? `${item.code} archived` : `${item.code} restored`);
    } catch (error) {
      toast.error('Could not update the board', error.message);
    }
  }

  async function confirmDelete() {
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(`${deleting.code} moved to the recycle bin`);
    } catch (error) {
      toast.error('Could not delete the board', error.message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className={cn(page, 'min-w-0 max-sm:gap-4')}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Boards</h1>
          <p className={pageSubtitle}>
            Examination boards such as CBSE, ISC or a State Board. Subjects are shared by every
            board; questions are tagged with the boards they suit and grouped by them in the
            question bank.
          </p>
        </div>
        <button
          type="button"
          className={cn(button('primary'), 'max-sm:h-11 max-sm:w-full')}
          onClick={() => setEditing('new')}
        >
          <Plus size={18} aria-hidden="true" />
          Add board
        </button>
      </header>

      <ErrorNotice error={metrics.error} title="Couldn't load boards" onRetry={metrics.refetch} />

      {archivedCount > 0 && (
        <label className={cn(checkLine, 'max-sm:min-h-11')}>
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
          />
          Show {pluralize(archivedCount, 'archived board')}
        </label>
      )}

      {visible.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={Landmark}
            title="No boards yet"
            description="Add boards such as CBSE, ICSE, ISC or State Board, then tag questions with them."
            action={
              <button type="button" className={button('primary')} onClick={() => setEditing('new')}>
                <Plus size={18} aria-hidden="true" />
                Add a board
              </button>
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
                    Board
                  </th>
                  <th scope="col" role="columnheader" className={num}>
                    Order
                  </th>
                  <th scope="col" role="columnheader" className={num}>
                    Subjects
                  </th>
                  <th scope="col" role="columnheader" className={num}>
                    Active questions
                  </th>
                  <th scope="col" role="columnheader">
                    Status
                  </th>
                  <th scope="col" role="columnheader">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="max-md:block max-md:divide-y max-md:divide-border">
                {pagination.rows.map((item) => (
                  <tr
                    key={item.id}
                    role="row"
                    className="max-md:grid max-md:grid-cols-3 max-md:gap-3 max-md:p-3"
                  >
                    <td role="cell" className="max-md:col-span-3">
                      <span className={personText}>
                        <span
                          className={cn(
                            personName,
                            'max-md:whitespace-normal max-md:wrap-anywhere',
                          )}
                        >
                          <span className={cn(codeChip, tone.blue, 'max-w-full wrap-anywhere')}>
                            {item.code}
                          </span>{' '}
                          {item.name}
                        </span>
                        {item.description && (
                          <span className={cn(muted, small, 'max-md:wrap-anywhere')}>
                            {item.description}
                          </span>
                        )}
                      </span>
                    </td>
                    <td role="cell" className={boardMetric}>
                      <MobileTableLabel>Order</MobileTableLabel>
                      <span>{item.order}</span>
                    </td>
                    <td role="cell" className={boardMetric}>
                      <MobileTableLabel>Subjects</MobileTableLabel>
                      <Link
                        to="/admin/subjects"
                        className={cn(
                          linkQuiet,
                          'max-md:inline-block max-md:min-w-8 max-md:underline',
                        )}
                      >
                        {item.subjectCount}
                      </Link>
                    </td>
                    <td role="cell" className={boardMetric}>
                      <MobileTableLabel>Active questions</MobileTableLabel>
                      <Link
                        to={`/question-bank?boardId=${item.id}`}
                        className={cn(
                          linkQuiet,
                          'max-md:inline-block max-md:min-w-8 max-md:underline',
                        )}
                      >
                        {item.activeQuestionCount}
                      </Link>
                    </td>
                    <td role="cell" className="max-md:self-center">
                      <MobileTableLabel>Status</MobileTableLabel>
                      <StatusBadge status={item.isActive ? 'active' : 'archivedSubject'} />
                    </td>
                    <td role="cell" className="max-md:col-span-2 max-md:self-center">
                      <span className={cn(rowEnd, 'max-md:flex-wrap max-md:gap-1')}>
                        <button
                          type="button"
                          className={boardAction}
                          onClick={() => setEditing(item)}
                          aria-label={`Edit ${item.code}`}
                          title="Edit"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className={boardAction}
                          onClick={() => toggle(item)}
                          disabled={setActive.isPending}
                          aria-label={
                            item.isActive ? `Archive ${item.code}` : `Restore ${item.code}`
                          }
                          title={item.isActive ? 'Archive' : 'Restore'}
                        >
                          {item.isActive ? <Archive size={16} /> : <ArchiveRestore size={16} />}
                        </button>
                        <button
                          type="button"
                          className={cn(boardAction, 'hover:not-disabled:text-danger')}
                          onClick={() => setDeleting(item)}
                          aria-label={`Delete ${item.code}`}
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination {...pagination.controls} />
          </div>
        </section>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.code ?? 'board'}?`}
        description="It moves to the recycle bin and disappears from lists and pickers. Questions keep their tag, so restoring the board brings it back. Archive it instead to keep it visible."
        confirmLabel="Move to recycle bin"
        tone="danger"
        busy={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />

      {editing && (
        <BoardDialog
          key={editing === 'new' ? 'new' : editing.id}
          item={editing === 'new' ? null : editing}
          nextOrder={Math.max(0, ...all.map((item) => item.order)) + 10}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function BoardDialog({ item, nextOrder, onClose }) {
  const toast = useToast();
  const save = useSaveBoard(item?.id);
  const [values, setValues] = useState({
    code: item?.code ?? '',
    name: item?.name ?? '',
    description: item?.description ?? '',
    order: String(item?.order ?? nextOrder),
  });
  const [errors, setErrors] = useState({});

  function set(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    const code = values.code.trim().toUpperCase();
    const order = Number(values.order);
    const found = {};
    if (!/^[A-Z0-9_-]{1,20}$/.test(code)) found.code = '1–20 letters, numbers, - or _';
    if (!values.name.trim()) found.name = 'Enter the board name';
    if (!Number.isInteger(order) || order < 0) found.order = 'A whole number, 0 or more';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      const saved = await save.mutateAsync({
        code,
        name: values.name.trim(),
        order,
        ...(values.description.trim() || item ? { description: values.description.trim() } : {}),
      });
      toast.success(item ? `${saved.code} updated` : `${saved.code} created`);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'DUPLICATE_KEY') {
        setErrors({ code: 'A board with this code already exists (it may be in the recycle bin)' });
      } else {
        setErrors({ ...error.fieldErrors, form: error.message });
      }
    }
  }

  return (
    <FormDialog
      open
      title={item ? `Edit ${item.code}` : 'Add a board'}
      description="For example CBSE, ICSE, ISC or a State Board."
      submitLabel={item ? 'Save board' : 'Create board'}
      busy={save.isPending}
      error={errors.form}
      onSubmit={submit}
      onClose={onClose}
    >
      <div className={fieldGridCode}>
        <Field label="Code" error={errors.code} hint="Short and unique, e.g. CBSE">
          {(props) => (
            <input
              {...props}
              className={cn(input, 'uppercase')}
              value={values.code}
              onChange={(event) => set('code', event.target.value)}
              maxLength={20}
              autoFocus
            />
          )}
        </Field>
        <Field label="Name" error={errors.name}>
          {(props) => (
            <input
              {...props}
              className={input}
              value={values.name}
              onChange={(event) => set('name', event.target.value)}
              maxLength={120}
            />
          )}
        </Field>
      </div>
      <div className={fieldGridCode}>
        <Field label="Order" error={errors.order} hint="Lower numbers are listed first">
          {(props) => (
            <input
              {...props}
              className={input}
              type="number"
              min="0"
              value={values.order}
              onChange={(event) => set('order', event.target.value)}
            />
          )}
        </Field>
        <Field label="Description" optional>
          {(props) => (
            <input
              {...props}
              className={input}
              value={values.description}
              onChange={(event) => set('description', event.target.value)}
              maxLength={500}
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}
