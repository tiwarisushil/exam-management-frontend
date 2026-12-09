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
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Boards</h1>
          <p className={pageSubtitle}>
            Examination boards such as CBSE, ISC or a State Board. Subjects are shared by every
            board; questions are tagged with the boards they suit and grouped by them in the
            question bank.
          </p>
        </div>
        <button type="button" className={button('primary')} onClick={() => setEditing('new')}>
          <Plus size={18} aria-hidden="true" />
          Add board
        </button>
      </header>

      <ErrorNotice error={metrics.error} title="Couldn't load boards" onRetry={metrics.refetch} />

      {archivedCount > 0 && (
        <label className={checkLine}>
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
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  <th scope="col">Board</th>
                  <th scope="col" className={num}>
                    Order
                  </th>
                  <th scope="col" className={num}>
                    Subjects
                  </th>
                  <th scope="col" className={num}>
                    Active questions
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagination.rows.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className={personText}>
                        <span className={personName}>
                          <span className={cn(codeChip, tone.blue)}>{item.code}</span> {item.name}
                        </span>
                        {item.description && (
                          <span className={cn(muted, small)}>{item.description}</span>
                        )}
                      </span>
                    </td>
                    <td className={num}>{item.order}</td>
                    <td className={num}>
                      <Link to="/admin/subjects" className={linkQuiet}>
                        {item.subjectCount}
                      </Link>
                    </td>
                    <td className={num}>
                      <Link to={`/question-bank?boardId=${item.id}`} className={linkQuiet}>
                        {item.activeQuestionCount}
                      </Link>
                    </td>
                    <td>
                      <StatusBadge status={item.isActive ? 'active' : 'archivedSubject'} />
                    </td>
                    <td>
                      <span className={rowEnd}>
                        <button
                          type="button"
                          className={iconButton}
                          onClick={() => setEditing(item)}
                          aria-label={`Edit ${item.code}`}
                          title="Edit"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className={iconButton}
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
                          className={cn(iconButton, 'hover:not-disabled:text-danger')}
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
