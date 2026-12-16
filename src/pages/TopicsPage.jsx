import { Pagination } from '../components/Pagination.jsx';
import { readPageSize } from '../lib/pagination.js';
import {
  Archive,
  ChevronRight,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pencil,
  Plus,
  Sparkles,
  Tags,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useDebouncedValue } from '../lib/useDebouncedValue.js';
import { Link, useParams, useNavigate, useLocation, useSearchParams } from 'react-router';

import { ApiError } from '../api/client.js';
import { topicApi } from '../api/endpoints.js';
import { PERMISSIONS, useAuth } from '../auth/useAuth.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { Field } from '../components/Field.jsx';
import { FormDialog } from '../components/FormDialog.jsx';
import { FullPageState } from '../components/FullPageState.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useToast } from '../components/useToast.js';
import { refId } from '../features/questions/question-model.js';
import { useMySubjects } from '../features/questions/queries.js';
import {
  useDeleteTopic,
  useParentTopics,
  useBulkTopics,
  useSaveTopic,
  useSetTopicActive,
  useTopicList,
  useTopic,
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
const QUESTION_SORT = {
  none: { next: 'descending', Icon: ArrowUpDown, action: 'sort most first' },
  descending: {
    next: 'ascending',
    Icon: ArrowDown,
    action: 'sort fewest first',
    param: '-questionCount',
  },
  ascending: {
    next: 'none',
    Icon: ArrowUp,
    action: 'restore default alphabetical order',
    param: 'questionCount',
  },
};

function topicQuestionsHref(topic) {
  const params = new URLSearchParams({ topicId: topic.id });
  const subjectId = refId(topic.subjectId);
  if (subjectId) params.set('subjectId', subjectId);
  return `/question-bank?${params}`;
}

/**
 * Chapters / topics within a subject. Teachers and admins create them; questions
 * may carry several, which is how the bank is filtered by topic.
 */
export function TopicsPage() {
  const { topicId } = useParams();
  const parent = useTopic(topicId);
  const location = useLocation();
  const back = '/topics' + (location.state?.topicsSearch || '');
  if (topicId && parent.isPending) return <FullPageState loading title="Loading subtopics" />;
  if (topicId && (!parent.data || parent.data.parentId))
    return (
      <div className={page}>
        <Link to={back}>← Back to topics</Link>
        <ErrorNotice
          error={parent.error || new Error('Choose a top-level topic.')}
          title="Topic unavailable"
        />
      </div>
    );
  return <TopicList key={topicId || 'root'} parent={topicId ? parent.data : null} />;
}

function TopicList({ parent }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim(), 300);
  const parentId = parent?.id ?? 'root';
  const subjectFilter = parent ? refId(parent.subjectId) : params.get('subject') || '';
  const showArchived = params.get('archived') === '1';
  const currentPage = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const pageSize = readPageSize(params.get('size'));
  const questionSort = ['ascending', 'descending'].includes(params.get('sort'))
    ? params.get('sort')
    : 'none';
  function change(values) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries({ page: null, ...values })) {
      if (value) next.set(key, String(value));
      else next.delete(key);
    }
    setParams(next, { replace: true, state: location.state, preventScrollReset: true });
  }
  const setPage = (page) => change({ page });
  const childState = parent ? location.state : { topicsSearch: location.search };
  const subtopicPath = (id) => '/topics/' + id + '/subtopics' + (showArchived ? '?archived=1' : '');

  const toast = useToast();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.TOPIC_MANAGE);
  const subjects = useMySubjects();
  const { next, Icon: QuestionSortIcon, action, param } = QUESTION_SORT[questionSort];
  const subjectId = subjectFilter || undefined;
  const catalog = useTopicList({
    parentId,
    search: term || undefined,
    subjectId,
    page: currentPage,
    limit: pageSize,
    isActive: showArchived ? undefined : true,
    includeQuestionCounts: true,
    ...(param && { sort: param }),
  });
  const archived = useTopicList({ subjectId, parentId, limit: 1, isActive: false });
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
    return <FullPageState loading title="Loading Topics" />;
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

  function renderRow(item) {
    return (
      <tr key={item.id}>
        <td>
          <span className={personText}>
            {!parent ? (
              <Link
                to={subtopicPath(item.id)}
                state={childState}
                className={cn(personName, 'inline-flex items-center gap-2 hover:text-accent-text')}
                aria-label={'Subtopics for ' + item.name}
              >
                {item.name} <ChevronRight size={16} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                to={topicQuestionsHref(item)}
                className={cn(
                  personName,
                  'hover:text-accent-text hover:underline focus-visible:underline',
                )}
              >
                {item.name}
              </Link>
            )}
            {item.description && (
              <span className={cn(muted, small, 'wrap-anywhere')}>{item.description}</span>
            )}
          </span>
        </td>
        <td className={cn(muted, 'wrap-anywhere')}>{subjectName(item.subjectId)}</td>
        {!parent && (
          <td className="tabular-nums">
            <Link
              to={subtopicPath(item.id)}
              state={childState}
              aria-label={`${pluralize(item.subtopicCount, 'subtopic')} for ${item.name}`}
              className="text-accent-text underline-offset-2 hover:underline focus-visible:underline"
            >
              {item.subtopicCount?.toLocaleString() ?? '—'}
            </Link>
          </td>
        )}
        <td className="tabular-nums">
          {item.questionCount == null ? (
            '—'
          ) : (
            <Link
              to={topicQuestionsHref(item)}
              aria-label={`${pluralize(item.questionCount, 'question')} for ${item.name}`}
              className="text-accent-text underline-offset-2 hover:underline focus-visible:underline"
            >
              {item.questionCount.toLocaleString()}
            </Link>
          )}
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
                aria-label={item.isActive ? `Archive ${item.name}` : `Restore ${item.name}`}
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
    );
  }
  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>{parent ? parent.name + ' subtopics' : 'Topics'}</h1>
          <p className={pageSubtitle}>
            {parent
              ? subjectName(parent.subjectId)
              : 'Open a topic to manage its subtopics, or use AI to create several at once.'}
          </p>
        </div>
        {canManage && (!parent || parent.isActive) && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button('secondary')}
              disabled={!subjectOptions.length}
              onClick={() => setEditing('ai')}
            >
              <Sparkles size={17} /> Generate with AI
            </button>
            <button
              type="button"
              className={button('primary')}
              onClick={() => setEditing('new')}
              disabled={subjectOptions.length === 0}
            >
              <Plus size={18} aria-hidden="true" />
              {parent ? 'Add subtopic' : 'Add topic'}
            </button>
          </div>
        )}
      </header>

      <ErrorNotice error={catalog.error} title="Couldn't Load Topics" onRetry={catalog.refetch} />

      <div className="flex flex-wrap items-center gap-3">
        {!parent && (
          <label className="flex min-w-[220px] flex-col gap-1">
            <span className={cn(muted, small)}>Subject</span>
            <select
              className={select}
              value={subjectFilter}
              onChange={(event) => {
                change({ subject: event.target.value });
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
        )}

        <label className="grid min-w-0 flex-1 basis-64 gap-1 max-w-md">
          <span className={cn(muted, small)}>{parent ? 'Search subtopics' : 'Search topics'}</span>
          <input
            className={input}
            type="search"
            maxLength={120}
            placeholder="Search by name"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              if (currentPage !== 1) setPage(1);
            }}
          />
        </label>
        {(archivedCount > 0 || showArchived) && (
          <label className={cn(checkLine, 'mt-5')}>
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => {
                change({ archived: event.target.checked ? 1 : null });
              }}
            />
            Show {pluralize(archivedCount, parent ? 'archived subtopic' : 'archived topic')}
          </label>
        )}
      </div>

      {subjectOptions.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={Tags}
            title="No Subjects Assigned"
            description="Ask an administrator to assign you a subject before creating topics."
          />
        </div>
      ) : visible.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={Tags}
            title={
              term
                ? parent
                  ? 'No matching subtopics'
                  : 'No matching topics'
                : parent
                  ? 'No subtopics yet'
                  : 'No Topics Yet'
            }
            description={
              term
                ? 'Try another name or clear your search.'
                : parent
                  ? 'Subtopics for this topic will appear here.'
                  : 'Create a topic to start organizing questions.'
            }
            action={
              canManage && (!parent || parent.isActive) && !term ? (
                <button
                  type="button"
                  className={button('primary')}
                  onClick={() => setEditing('new')}
                >
                  <Plus size={18} aria-hidden="true" />
                  {parent ? 'Add a subtopic' : 'Add a topic'}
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
            aria-label={parent ? 'Subtopics table' : 'Topics table'}
          >
            <table className={cn(table, 'table-fixed')} aria-busy={catalog.isFetching || undefined}>
              <colgroup>
                <col />
                <col />
                {!parent && <col className="w-28" />}
                <col className="w-30" />
                <col className="w-28" />
                <col className={canManage ? 'w-36' : 'w-8'} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">{parent ? 'Subtopic' : 'Topic'}</th>
                  <th scope="col">Subject</th>
                  {!parent && <th scope="col">Subtopics</th>}
                  <th scope="col" aria-sort={questionSort}>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 hover:text-accent-text focus-visible:text-accent-text"
                      aria-label={`Questions, ${action}`}
                      title={action}
                      onClick={() => {
                        change({ sort: next });
                      }}
                    >
                      Questions
                      <QuestionSortIcon size={14} aria-hidden="true" />
                    </button>
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>{visible.map(renderRow)}</tbody>
            </table>
          </div>
        </section>
      )}

      <Pagination
        page={currentPage}
        totalPages={catalog.isPlaceholderData ? undefined : catalog.data?.meta?.totalPages}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          change({ size });
        }}
        onChange={setPage}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? 'Topic'}?`}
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
          item={typeof editing === 'string' ? null : editing}
          ai={editing === 'ai'}
          parent={parent}
          subjects={subjectOptions}
          defaultSubjectId={
            refId(parent?.subjectId) ||
            subjectFilter ||
            (subjectOptions.length === 1 ? subjectOptions[0].id : '')
          }
          onCreated={(subjectId, topic) => {
            if (topic && topic.id !== parentId)
              navigate(subtopicPath(topic.id), { state: childState });
            else if (!topic && parent) navigate('/topics?subject=' + subjectId);
            else {
              setSearch('');
              change({ subject: topic ? null : subjectId });
            }
          }}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

export function TopicDialog({
  item,
  subjects,
  defaultSubjectId,
  onClose,
  ai,
  parent,
  onCreated,
  fixedSubject = false,
  startWithSubtopic = false,
}) {
  const toast = useToast();
  const bulk = useBulkTopics();
  const [child, setChild] = useState(Boolean(parent) || startWithSubtopic);
  const [parentId, setParentId] = useState(parent?.id ?? '');
  const [count, setCount] = useState('5');
  const [preview, setPreview] = useState(null);
  const [generating, setGenerating] = useState(false);
  const save = useSaveTopic(item?.id);
  const [values, setValues] = useState({
    subjectId: item?.subjectId?.id ?? item?.subjectId ?? defaultSubjectId,
    name: item?.name ?? '',
    description: item?.description ?? '',
  });
  const [errors, setErrors] = useState({});
  const parents = useParentTopics(child && !item ? values.subjectId : '');
  const selected = parents.data?.find((row) => row.id === parentId);
  const busy = generating || bulk.isPending || save.isPending;
  const label = child ? 'subtopic' : 'topic';
  const placement = { subjectId: values.subjectId, ...(child && { parentId }) };
  const names = (preview ?? '')
    .split('\n')
    .map((name) => name.trim())
    .filter(Boolean);

  function set(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    const name = values.name.trim();
    const found = {};
    if (!item && !values.subjectId) found.subjectId = 'Choose a subject';
    if (!item && child && !selected) found.parentId = 'Choose a parent topic';
    if (!ai && !name) found.name = 'Enter the topic name';
    if (ai && preview === null && (!Number.isInteger(Number(count)) || count < 1 || count > 30))
      found.count = 'Enter 1–30';
    if (
      ai &&
      preview !== null &&
      (!names.length || names.length > 30 || names.some((n) => n.length > 120))
    )
      found.form = 'Enter 1–30 names, each up to 120 characters.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      if (ai) {
        if (preview === null) {
          setGenerating(true);
          const { data } = await topicApi.suggest({ ...placement, count: Number(count) });
          if (!data.length)
            setErrors({ form: 'No new suggestions. Try a different count or subject.' });
          else setPreview(data.join('\n'));
          return;
        }
        await bulk.mutateAsync({ ...placement, names });
        toast.success(pluralize(names.length, label) + ' created');
        onCreated(values.subjectId, child ? selected : null);
        onClose();
        return;
      }
      const payload = {
        name,
        ...(values.description.trim() || item ? { description: values.description.trim() } : {}),
      };
      if (!item) Object.assign(payload, placement);

      const saved = await save.mutateAsync(payload);
      toast.success(item ? `${saved.name} updated` : `${saved.name} created`);
      if (!item) onCreated(values.subjectId, child ? selected : null);
      onClose();
    } catch (error) {
      if (!ai && error instanceof ApiError && error.code === 'DUPLICATE_KEY') {
        setErrors({
          name: 'A topic with this name already exists for the subject (it may be in the recycle bin)',
        });
      } else {
        setErrors({ ...error.fieldErrors, form: error.message });
      }
    } finally {
      setGenerating(false);
    }
  }

  return (
    <FormDialog
      open
      title={item ? `Edit ${item.name}` : ai ? 'Generate with AI' : 'Add a ' + label}
      description={ai ? 'Review and edit the suggested names before saving.' : undefined}
      submitLabel={
        item
          ? 'Save changes'
          : !ai
            ? 'Create ' + label
            : preview === null
              ? 'Generate ' + label + 's'
              : 'Save ' + pluralize(names.length, label)
      }
      busy={busy}
      error={errors.form}
      onSubmit={submit}
      onClose={onClose}
    >
      {!item && (
        <fieldset disabled={busy} className="grid gap-4">
          <div className="flex gap-2">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={child === value}
                className={button(child === value ? 'primary' : 'secondary')}
                onClick={() => {
                  if (child !== value) {
                    setChild(value);
                    setPreview(null);
                    setErrors({});
                  }
                }}
              >
                {value ? 'Subtopic' : 'Topic'}
              </button>
            ))}
          </div>
          <Field label="Subject" error={errors.subjectId}>
            {(props) => (
              <select
                {...props}
                className={select}
                value={values.subjectId}
                disabled={fixedSubject}
                onChange={(event) => {
                  set('subjectId', event.target.value);
                  setParentId('');
                  setPreview(null);
                  setErrors({});
                }}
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
          {child && (
            <Field label="Parent topic" error={parents.error?.message || errors.parentId}>
              {(props) => (
                <select
                  {...props}
                  className={select}
                  disabled={!values.subjectId || parents.isPending}
                  value={parentId}
                  onChange={(event) => {
                    setParentId(event.target.value);
                    setPreview(null);
                    setErrors({});
                  }}
                >
                  <option value="">
                    {values.subjectId && parents.data?.length === 0
                      ? 'Create a topic in this subject first'
                      : 'Choose a topic'}
                  </option>
                  {parents.data?.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
          {ai &&
            (preview === null ? (
              <Field label={'Number of ' + label + 's'} error={errors.count} hint="1–30">
                {(props) => (
                  <input
                    {...props}
                    className={input}
                    type="number"
                    min={1}
                    max={30}
                    value={count}
                    onChange={(event) => setCount(event.target.value)}
                  />
                )}
              </Field>
            ) : (
              <>
                <Field label="Suggested names" hint="One per line. Remove any you don’t want.">
                  {(props) => (
                    <textarea
                      {...props}
                      className={cn(input, 'min-h-44 py-2')}
                      value={preview}
                      onChange={(event) => setPreview(event.target.value)}
                    />
                  )}
                </Field>
                <button
                  type="button"
                  className={button('secondary', 'sm')}
                  onClick={() => {
                    setPreview(null);
                    setErrors({});
                  }}
                >
                  Change count or regenerate
                </button>
              </>
            ))}
        </fieldset>
      )}
      {!ai && (
        <>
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
        </>
      )}
    </FormDialog>
  );
}
