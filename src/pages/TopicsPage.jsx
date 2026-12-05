import { Pagination } from '../components/Pagination.jsx';
import { Archive, ArchiveRestore, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../api/client.js';
import { PERMISSIONS, useAuth } from '../auth/AuthContext.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { Field } from '../components/Field.jsx';
import { FormDialog } from '../components/FormDialog.jsx';
import { FullPageState } from '../components/FullPageState.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useToast } from '../components/Toast.jsx';
import { useMySubjects } from '../features/questions/queries.js';
import {
  useDeleteTopic,
  useSaveTopic,
  useSetTopicActive,
  useTopicList,
} from '../features/topics/queries.js';
import { pluralize } from '../lib/format.js';
import {
  button,
  card,
  cardFlush,
  checkLine,
  cn,
  iconButton,
  input,
  linkQuiet,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  personName,
  personText,
  rowEnd,
  select,
  small,
  table,
} from '../lib/ui.js';

const EMPTY_SUBJECTS = [];

/**
 * Chapters / topics within a subject. Teachers and admins create them; questions
 * may carry several, which is how the bank is filtered by topic.
 */
export function TopicsPage() {
  const toast = useToast();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.TOPIC_MANAGE);
  const subjects = useMySubjects();
  const [subjectFilter, setSubjectFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [currentPage, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const subjectId = subjectFilter || undefined;
  const catalog = useTopicList({
    subjectId,
    page: currentPage,
    limit: pageSize,
    isActive: showArchived ? undefined : true,
  });
  const archived = useTopicList({ subjectId, limit: 1, isActive: false });
  const setActive = useSetTopicActive();
  const remove = useDeleteTopic();
  const [deleting, setDeleting] = useState(null);
  const [editing, setEditing] = useState(null);

  const subjectOptions = subjects.data ?? EMPTY_SUBJECTS;
  const visible = catalog.data?.data ?? [];
  const archivedCount = archived.data?.meta?.total ?? 0;

  const subjectName = useMemo(() => {
    const map = new Map(subjectOptions.map((item) => [item.id, item]));
    return (ref) => {
      if (ref?.code) return `${ref.code} · ${ref.name}`;
      const id = typeof ref === 'string' ? ref : ref?.id;
      const subject = map.get(id);
      return subject ? `${subject.code} · ${subject.name}` : 'Subject';
    };
  }, [subjectOptions]);

  if (subjects.isPending || catalog.isPending) {
    return <FullPageState loading title="Loading topics" />;
  }

  async function toggle(item) {
    try {
      await setActive.mutateAsync({ id: item.id, active: !item.isActive });
      toast.success(item.isActive ? `${item.name} archived` : `${item.name} restored`);
    } catch (error) {
      toast.error('Could not update the topic', error.message);
    }
  }

  async function confirmDelete() {
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(`${deleting.name} moved to the recycle bin`);
    } catch (error) {
      toast.error('Could not delete the topic', error.message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Topics</h1>
          <p className={pageSubtitle}>
            Chapters within each subject, such as Quadratic equations or Photosynthesis. Tag
            questions with one or more topics when you author them.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className={button('primary')}
            onClick={() => setEditing('new')}
            disabled={subjectOptions.length === 0}
          >
            <Plus size={18} aria-hidden="true" />
            Add topic
          </button>
        )}
      </header>

      <ErrorNotice error={catalog.error} title="Couldn't load topics" onRetry={catalog.refetch} />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-[220px] flex-col gap-1">
          <span className={cn(muted, small)}>Subject</span>
          <select
            className={select}
            value={subjectFilter}
            onChange={(event) => {
              setSubjectFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All subjects</option>
            {subjectOptions.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.code} · {subject.name}
              </option>
            ))}
          </select>
        </label>

        {archivedCount > 0 && (
          <label className={cn(checkLine, 'mt-5')}>
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => {
                setShowArchived(event.target.checked);
                setPage(1);
              }}
            />
            Show {pluralize(archivedCount, 'archived topic')}
          </label>
        )}
      </div>

      {subjectOptions.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={Tags}
            title="No subjects assigned"
            description="Ask an administrator to assign you a subject before creating topics."
          />
        </div>
      ) : visible.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={Tags}
            title="No topics yet"
            description="Add chapters for your subjects, then tag questions with them in the question editor."
            action={
              canManage ? (
                <button
                  type="button"
                  className={button('primary')}
                  onClick={() => setEditing('new')}
                >
                  <Plus size={18} aria-hidden="true" />
                  Add a topic
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <section className={cardFlush}>
          <div
            className="relative min-w-0 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Topics table"
          >
            <table className={table}>
              <thead>
                <tr>
                  <th scope="col">Topic</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className={personText}>
                        <span className={personName}>{item.name}</span>
                        {item.description && (
                          <span className={cn(muted, small)}>{item.description}</span>
                        )}
                      </span>
                    </td>
                    <td>
                      <Link
                        to={`/question-bank?subjectId=${item.subjectId?.id ?? item.subjectId}&topicId=${item.id}`}
                        className={linkQuiet}
                      >
                        {subjectName(item.subjectId)}
                      </Link>
                    </td>
                    <td>
                      <StatusBadge status={item.isActive ? 'active' : 'archivedSubject'} />
                    </td>
                    <td>
                      {canManage && (
                        <span className={rowEnd}>
                          <button
                            type="button"
                            className={iconButton}
                            onClick={() => setEditing(item)}
                            aria-label={`Edit ${item.name}`}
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
                              item.isActive ? `Archive ${item.name}` : `Restore ${item.name}`
                            }
                            title={item.isActive ? 'Archive' : 'Restore'}
                          >
                            {item.isActive ? <Archive size={16} /> : <ArchiveRestore size={16} />}
                          </button>
                          <button
                            type="button"
                            className={cn(iconButton, 'hover:not-disabled:text-danger')}
                            onClick={() => setDeleting(item)}
                            aria-label={`Delete ${item.name}`}
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Pagination
        page={currentPage}
        totalPages={catalog.isPlaceholderData ? undefined : catalog.data?.meta?.totalPages}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        onChange={setPage}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? 'topic'}?`}
        description="It moves to the recycle bin and disappears from lists and pickers. Questions keep their tag, so restoring the topic brings it back. Archive it instead to keep it visible."
        confirmLabel="Move to recycle bin"
        tone="danger"
        busy={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />

      {canManage && editing && (
        <TopicDialog
          key={editing === 'new' ? 'new' : editing.id}
          item={editing === 'new' ? null : editing}
          subjects={subjectOptions}
          defaultSubjectId={
            subjectFilter || (subjectOptions.length === 1 ? subjectOptions[0].id : '')
          }
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function TopicDialog({ item, subjects, defaultSubjectId, onClose }) {
  const toast = useToast();
  const save = useSaveTopic(item?.id);
  const [values, setValues] = useState({
    subjectId: item?.subjectId?.id ?? item?.subjectId ?? defaultSubjectId,
    name: item?.name ?? '',
    description: item?.description ?? '',
  });
  const [errors, setErrors] = useState({});

  function set(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    const name = values.name.trim();
    const found = {};
    if (!item && !values.subjectId) found.subjectId = 'Choose a subject';
    if (!name) found.name = 'Enter the topic name';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      const payload = {
        name,
        ...(values.description.trim() || item ? { description: values.description.trim() } : {}),
      };
      if (!item) payload.subjectId = values.subjectId;

      const saved = await save.mutateAsync(payload);
      toast.success(item ? `${saved.name} updated` : `${saved.name} created`);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'DUPLICATE_KEY') {
        setErrors({
          name: 'A topic with this name already exists for the subject (it may be in the recycle bin)',
        });
      } else {
        setErrors({ ...error.fieldErrors, form: error.message });
      }
    }
  }

  return (
    <FormDialog
      open
      title={item ? `Edit ${item.name}` : 'Add a topic'}
      description="A topic is a chapter under one subject. Questions can only use topics from their own subject."
      submitLabel={item ? 'Save topic' : 'Create topic'}
      busy={save.isPending}
      error={errors.form}
      onSubmit={submit}
      onClose={onClose}
    >
      {!item && (
        <Field label="Subject" error={errors.subjectId}>
          {(props) => (
            <select
              {...props}
              className={select}
              value={values.subjectId}
              onChange={(event) => set('subjectId', event.target.value)}
            >
              <option value="">Choose a subject</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} · {subject.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <Field
        label="Name"
        error={errors.name}
        hint="Unique within the subject, e.g. Quadratic equations"
      >
        {(props) => (
          <input
            {...props}
            className={input}
            value={values.name}
            onChange={(event) => set('name', event.target.value)}
            maxLength={120}
            autoFocus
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
    </FormDialog>
  );
}
