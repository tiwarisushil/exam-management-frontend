import { useThumbnailSelection } from '../../features/exams/useThumbnailSelection.js';
import { SubjectThumbnail, ThumbnailField } from './SubjectThumbnail.jsx';
import { isPlatform } from '../../config/organisation.js';
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Check,
  Ellipsis,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { TopicDialog } from '../TopicsPage.jsx';
import { useEffect, useRef, useState } from 'react';
import { SubjectQuestionEditor } from '../QuestionEditorPage.jsx';
import {
  GenerationForm,
  GenerationProgress,
} from '../../features/questions/QuestionGeneration.jsx';
import { useQuestionGeneration } from '../../features/questions/useQuestionGeneration.js';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Pagination } from '../../components/Pagination.jsx';
import {
  useDeleteTopic,
  useSetTopicActive,
  useTopic,
  useTopicList,
} from '../../features/topics/queries.js';
import { refId } from '../../features/questions/question-model.js';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DetailEditToggle } from '../../components/DetailEditToggle.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useToast } from '../../components/useToast.js';
import {
  useDeleteSubject,
  useSetSubjectActive,
  useSetSubjectTeachers,
  useSubject,
  useSubjectTeachers,
  useUpdateSubject,
  useUsers,
} from '../../features/admin/queries.js';
import { initials, pluralize } from '../../lib/format.js';
import {
  avatar,
  button,
  card,
  cardHead,
  cn,
  iconButton,
  input,
  muted,
  notice,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  personName,
  personText,
  pickCheck,
  pickList,
  pickRow,
  rowEnd,
  searchField,
  searchIcon,
  searchInput,
  sectionTitle,
  small,
  table,
  textarea,
  tone,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';

const fieldGridCode = 'grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4 max-sm:grid-cols-1';

export function SubjectDetailPage() {
  const { id } = useParams();
  const subject = useSubject(id);
  useBreadcrumbTitle(subject.data?.name);
  const teachers = useSubjectTeachers(id);

  if (subject.isPending || teachers.isPending)
    return <FullPageState loading title="Loading Subject" />;

  if (subject.error) {
    return (
      <div className={page}>
        <div className={card}>
          <EmptyState
            icon={BookOpen}
            title="Subject Not Found"
            description={subject.error.message}
          />
        </div>
      </div>
    );
  }

  return <SubjectDetail key={id} subject={subject.data} assigned={teachers.data ?? []} />;
}

export function TopicDetailPage() {
  const { id, topicId } = useParams();
  const subject = useSubject(id);
  const topic = useTopic(topicId);
  const valid = topic.data && !topic.data.parentId && refId(topic.data.subjectId) === id;
  useBreadcrumbTitle(valid ? topic.data.name : 'Topic details');
  if (subject.isPending || topic.isPending) return <FullPageState loading title="Loading topic" />;
  return (
    <div className={page}>
      <Link className="text-sm text-accent-text hover:underline" to={'/admin/subjects/' + id}>
        ← Back to {subject.data?.name || 'subject'}
      </Link>
      {valid && subject.data ? (
        <>
          <header>
            <h1 className={pageTitle}>{topic.data.name}</h1>
            <p className={pageSubtitle}>
              {subject.data.name} · {topic.data.isActive ? 'Active' : 'Archived'}
            </p>
            {topic.data.description && (
              <p className="mt-2 wrap-anywhere">{topic.data.description}</p>
            )}
          </header>
          <SubjectTopics key={topicId} subject={subject.data} parent={topic.data} />
        </>
      ) : (
        <ErrorNotice
          title="Topic unavailable"
          error={
            topic.error || subject.error || new Error('This topic does not belong to this subject.')
          }
        />
      )}
    </div>
  );
}

function SubjectTopics({ subject, parent }) {
  const navigate = useNavigate();
  const { can, user } = useAuth();
  const canWrite = subject.isActive && can(PERMISSIONS.QUESTION_WRITE);
  const generation = useQuestionGeneration(user.id, canWrite);
  const [manual, setManual] = useState(null);
  const [aiTopic, setAiTopic] = useState(null);
  const section = useRef(null);
  useEffect(() => {
    if (manual) section.current?.scrollIntoView({ block: 'start' });
  }, [manual]);
  const canManage = can(PERMISSIONS.TOPIC_MANAGE);
  const canCreate = subject.isActive && canManage && (!parent || parent.isActive);
  const toast = useToast();
  const setActive = useSetTopicActive();
  const remove = useDeleteTopic();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [mode, setMode] = useState(null);
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const term = useDebouncedValue(search.trim(), 250);
  const [currentPage, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const catalog = useTopicList({
    subjectId: subject.id,
    parentId: parent?.id ?? 'root',
    page: currentPage,
    limit: pageSize,
    search: term || undefined,
    isActive: includeArchived ? undefined : true,
    includeQuestionCounts: 'hierarchy',
  });
  const rows = catalog.data?.data ?? [];
  const totalPages = catalog.data?.meta?.totalPages;
  useEffect(() => {
    if (!catalog.isPlaceholderData && totalPages != null && currentPage > Math.max(totalPages, 1))
      setPage(Math.max(totalPages, 1));
  }, [catalog.isPlaceholderData, totalPages, currentPage]);
  const detailsPath = (item) => '/admin/subjects/' + subject.id + '/topics/' + item.id;
  const link = 'text-accent-text underline-offset-2 hover:underline focus-visible:underline';

  async function toggle(item) {
    try {
      await setActive.mutateAsync({ id: item.id, active: !item.isActive });
      toast.success(item.name + (item.isActive ? ' archived' : ' restored'));
    } catch (error) {
      toast.error('Could not update ' + item.name, error.message);
    }
  }

  async function confirmDelete() {
    try {
      await remove.mutateAsync(deleting.id);
      if (deleting.id === parent?.id) navigate('/admin/subjects/' + subject.id, { replace: true });
      toast.success(deleting.name + ' moved to the recycle bin');
    } catch (error) {
      toast.error('Could not delete ' + deleting.name, error.message);
    } finally {
      setDeleting(null);
    }
  }

  function questionHref(item) {
    const params = new URLSearchParams({ subjectId: subject.id, topicId: item.id, status: 'all' });
    if (!isPlatform) params.set('bank', 'organisation');
    return '/question-bank?' + params;
  }

  function questionCount(item) {
    if (item.questionCount == null) return null;
    const count = item.questionCount.toLocaleString();
    return (
      <Link
        to={questionHref(item)}
        aria-label={count + ' questions for ' + item.name}
        className={cn(
          link,
          'inline-flex min-w-8 justify-center bg-primary-soft px-2 py-1 text-sm font-medium tabular-nums',
        )}
      >
        {count}
      </Link>
    );
  }

  function actions(item) {
    const writable = canWrite && item.isActive;
    if (!canManage && !writable) return null;
    const label = (item.parentId ? 'subtopic ' : 'topic ') + item.name;
    const action = item.isActive ? 'Archive' : 'Restore';
    const menuId = 'topic-actions-' + item.id;
    const option =
      'flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface-muted disabled:opacity-50';
    return (
      <>
        <button
          type="button"
          className={iconButton}
          aria-label={'Actions for ' + label}
          title="More actions"
          popoverTarget={menuId}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const menu = document.getElementById(menuId);
            menu.style.left = Math.max(8, rect.right - 232) + 'px';
            menu.style.top =
              Math.max(
                8,
                rect.bottom + 230 > window.innerHeight ? rect.top - 222 : rect.bottom + 4,
              ) + 'px';
          }}
        >
          <Ellipsis size={18} />
        </button>
        <div
          id={menuId}
          popover="auto"
          className="fixed inset-auto m-0 max-h-[80vh] w-[232px] border border-border bg-surface p-1 text-text shadow-lg"
          onClick={(event) => {
            if (event.target.closest('button')) event.currentTarget.hidePopover();
          }}
        >
          {writable && (
            <>
              <button type="button" className={option} onClick={() => setManual(item)}>
                <Plus size={16} />
                Add question
              </button>
              {generation.availability?.enabled && (
                <button
                  type="button"
                  className={option}
                  disabled={generation.busy || generation.blocked}
                  onClick={() => {
                    void generation.refreshAvailability();
                    setAiTopic(item);
                  }}
                >
                  <Sparkles size={16} />
                  Generate questions
                </button>
              )}
            </>
          )}
          {canManage && (
            <>
              <button type="button" className={option} onClick={() => setEditing(item)}>
                <Pencil size={16} />
                Edit
              </button>
              <button
                type="button"
                className={option}
                disabled={setActive.isPending}
                onClick={() => toggle(item)}
              >
                {item.isActive ? <Archive size={16} /> : <ArchiveRestore size={16} />}
                {action}
              </button>
              <button
                type="button"
                className={cn(option, 'text-danger')}
                onClick={() => setDeleting(item)}
              >
                <Trash2 size={16} />
                Delete
              </button>
            </>
          )}
        </div>
      </>
    );
  }

  return (
    <section ref={section} className={cn(card, 'scroll-mt-20')} aria-labelledby="subject-topics">
      <div className={cardHead}>
        <h2 id="subject-topics" className={sectionTitle}>
          <BookOpen size={18} /> {parent ? 'Subtopics' : 'Topics'}
        </h2>
        <div className="flex flex-wrap gap-2">
          {parent && !manual && (
            <Link className={button('secondary')} to={questionHref(parent)}>
              View questions
            </Link>
          )}
          {canCreate && !manual && (
            <>
              <button type="button" className={button('secondary')} onClick={() => setMode('ai')}>
                <Sparkles size={16} /> Generate with AI
              </button>

              <button
                type="button"
                className={button('primary')}
                onClick={() => setMode(parent ? 'subtopic' : 'topic')}
              >
                <Plus size={16} /> {parent ? 'Add subtopic' : 'Add topic'}
              </button>
            </>
          )}
          {parent && !manual && actions(parent)}
        </div>
      </div>
      {canWrite && aiTopic && (
        <GenerationForm
          generation={generation}
          preset={{ subject, topic: aiTopic }}
          onClose={() => setAiTopic(null)}
        />
      )}
      {canWrite &&
        generation.request &&
        (generation.blocked || generation.request.payload.subjectId === subject.id) && (
          <GenerationProgress key={generation.request.payload.requestId} generation={generation} />
        )}
      {manual ? (
        <SubjectQuestionEditor
          subject={subject}
          topic={manual}
          onClose={() => {
            setManual(null);
            section.current?.scrollIntoView({ block: 'start' });
          }}
        />
      ) : (
        <>
          {canManage && editing && (
            <TopicDialog
              item={editing}
              subjects={[subject]}
              defaultSubjectId={subject.id}
              parent={editing.parentId}
              onClose={() => setEditing(null)}
            />
          )}
          {canManage && deleting && (
            <ConfirmDialog
              open
              title={'Delete ' + (deleting.parentId ? 'subtopic ' : 'topic ') + deleting.name + '?'}
              description="This moves the entry to the recycle bin. Existing questions keep their tags."
              confirmLabel="Move to recycle bin"
              tone="danger"
              busy={remove.isPending}
              onConfirm={confirmDelete}
              onCancel={() => setDeleting(null)}
            />
          )}
          {canCreate && mode && (
            <TopicDialog
              subjects={[subject]}
              defaultSubjectId={subject.id}
              parent={parent}
              fixedSubject
              startWithSubtopic={mode === 'subtopic'}
              ai={mode === 'ai'}
              onCreated={() => {
                setSearch('');
                setPage(1);
              }}
              onClose={() => setMode(null)}
            />
          )}
          <div className="flex flex-wrap items-center gap-4">
            <label className={cn(searchInput, 'min-w-0 flex-1 basis-64')}>
              <Search size={16} className={searchIcon} aria-hidden="true" />
              <input
                type="search"
                aria-label={parent ? 'Search subtopics' : 'Search topics'}
                placeholder={parent ? 'Search subtopics' : 'Search topics'}
                className={searchField}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(event) => {
                  setIncludeArchived(event.target.checked);
                  setPage(1);
                }}
              />
              Show archived
            </label>
          </div>
          {catalog.isPending ? (
            <Spinner label="Loading topics" />
          ) : catalog.error ? (
            <ErrorNotice
              error={catalog.error}
              onRetry={catalog.refetch}
              title="Could not load topics"
            />
          ) : !rows.length ? (
            <p className={muted}>
              {term
                ? 'No matching topics or subtopics.'
                : parent
                  ? 'No subtopics to show.'
                  : 'No topics to show for ' + subject.name + '.'}
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={cn(table, 'table-fixed min-w-[460px]')}>
                  <thead>
                    <tr>
                      <th scope="col">{parent ? 'Subtopic' : 'Topic'}</th>
                      {!parent && (
                        <th scope="col" className="w-28">
                          Subtopics
                        </th>
                      )}
                      <th scope="col" className="w-28">
                        Questions
                      </th>
                      <th scope="col" className="w-16">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <tr key={item.id}>
                        <td className="wrap-anywhere">
                          <Link
                            className={cn(link, 'font-medium')}
                            to={parent ? questionHref(item) : detailsPath(item)}
                          >
                            {item.name}
                          </Link>
                          {!item.isActive && <span className={muted}> (Archived)</span>}
                        </td>
                        {!parent && (
                          <td>
                            <Link
                              className={link}
                              aria-label={'Subtopics for ' + item.name}
                              to={detailsPath(item)}
                            >
                              {item.subtopicCount}
                            </Link>
                          </td>
                        )}
                        <td>{questionCount(item)}</td>
                        <td>{actions(item)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
                onChange={setPage}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}

function SubjectDetail({ subject, assigned }) {
  const toast = useToast();
  const thumbnail = useThumbnailSelection();
  const update = useUpdateSubject(subject.id);
  const navigate = useNavigate();
  const setActive = useSetSubjectActive(subject.id);
  const remove = useDeleteSubject();
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState({
    code: subject.code,
    name: subject.name,
    description: subject.description ?? '',
  });

  const changed =
    Boolean(thumbnail.file) ||
    values.code.trim().toUpperCase() !== subject.code ||
    values.name.trim() !== subject.name ||
    values.description.trim() !== (subject.description ?? '');

  function cancelEditing() {
    thumbnail.clear();
    setValues({
      code: subject.code,
      name: subject.name,
      description: subject.description ?? '',
    });
    setEditing(false);
  }

  async function save() {
    try {
      await update.mutateAsync({
        thumbnail: thumbnail.file,
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        description: values.description.trim(),
      });
      thumbnail.clear();
      toast.success('Subject updated');
      setEditing(false);
    } catch (error) {
      toast.error(
        'Could not save the subject',
        error.code === 'DUPLICATE_KEY' ? 'Another subject already uses this code.' : error.message,
      );
    }
  }

  async function toggleActive() {
    try {
      await setActive.mutateAsync(!subject.isActive);
      toast.success(subject.isActive ? 'Subject archived' : 'Subject restored');
    } catch (error) {
      toast.error('Could not update the subject', error.message);
    } finally {
      setConfirmArchive(false);
    }
  }

  async function deleteSubject() {
    try {
      await remove.mutateAsync(subject.id);
      toast.success(
        subject.shared
          ? `${subject.code} removed from your organisation`
          : `${subject.code} moved to the recycle bin`,
      );
      navigate('/admin/subjects');
    } catch (error) {
      toast.error('Could not delete the subject', error.message);
      setConfirmDelete(false);
    }
  }

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <SubjectThumbnail url={subject.thumbnailUrl} />
          <h1 className={pageTitle}>
            <span className={cn('px-2.5 py-0.5 align-[3px] text-[15px] font-bold', tone.blue)}>
              {subject.code}
            </span>{' '}
            {subject.name}
          </h1>
          <p className={pageSubtitle}>
            {!isPlatform && pluralize(assigned.length, 'teacher') + ' assigned · '}
            {subject.isActive ? 'Active' : 'Archived'}
          </p>
        </div>
        <div className="flex gap-2">
          {!subject.shared && (
            <button
              type="button"
              className={button('secondary')}
              onClick={() => setConfirmArchive(true)}
            >
              {subject.isActive ? (
                <>
                  <Archive size={16} aria-hidden="true" />
                  Archive
                </>
              ) : (
                <>
                  <ArchiveRestore size={16} aria-hidden="true" />
                  Restore
                </>
              )}
            </button>
          )}
          <button
            type="button"
            className={button('dangerText')}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={16} aria-hidden="true" />
            {subject.shared ? 'Remove from organisation' : 'Delete'}
          </button>
        </div>
      </header>

      {!subject.isActive && (
        <div className={notice.warning} role="status">
          <Archive size={18} aria-hidden="true" />
          <p className="flex-1">
            Archived subjects keep their questions but accept no new questions, exams or teacher
            assignments.{' '}
            {subject.shared ? 'A super admin can restore it.' : 'Restore it to make changes.'}
          </p>
        </div>
      )}

      <section className={card} aria-labelledby="subject-details">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="subject-details" className={sectionTitle}>
            Details
          </h2>
          {!subject.shared && (
            <DetailEditToggle
              editing={editing}
              onEdit={() => setEditing(true)}
              onCancel={cancelEditing}
              canEdit={subject.isActive}
              hint={subject.isActive ? undefined : 'Restore the subject to edit details.'}
            />
          )}
        </div>
        <fieldset className="flex flex-col gap-4 border-0 p-0" disabled={!editing}>
          <div className={fieldGridCode}>
            <Field label="Code">
              {(props) => (
                <input
                  {...props}
                  className={cn(input, 'uppercase')}
                  value={values.code}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, code: event.target.value }))
                  }
                  maxLength={20}
                />
              )}
            </Field>
            <Field label="Name">
              {(props) => (
                <input
                  {...props}
                  className={input}
                  value={values.name}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, name: event.target.value }))
                  }
                  maxLength={120}
                />
              )}
            </Field>
          </div>
          {editing && <ThumbnailField selection={thumbnail} url={subject.thumbnailUrl} />}
          <Field label="Description" optional>
            {(props) => (
              <textarea
                {...props}
                className={textarea}
                rows={3}
                value={values.description}
                onChange={(event) =>
                  setValues((current) => ({ ...current, description: event.target.value }))
                }
                maxLength={500}
              />
            )}
          </Field>
        </fieldset>
        {editing && (
          <div className={rowEnd}>
            <button type="button" className={button('secondary')} onClick={cancelEditing}>
              Cancel
            </button>
            <button
              type="button"
              className={button('primary')}
              onClick={save}
              disabled={!changed || Boolean(thumbnail.error) || update.isPending}
            >
              {update.isPending ? 'Saving…' : 'Save details'}
            </button>
          </div>
        )}
      </section>

      <SubjectTopics subject={subject} />

      {!isPlatform && <TeacherAssignment subject={subject} assigned={assigned} />}

      <ConfirmDialog
        open={confirmArchive}
        title={subject.isActive ? `Archive ${subject.code}?` : `Restore ${subject.code}?`}
        description={
          subject.isActive
            ? 'Questions and past exams keep working. Teachers can no longer add questions to it, and it disappears from pickers.'
            : 'It becomes available for questions, exams and teacher assignments again.'
        }
        confirmLabel={subject.isActive ? 'Archive' : 'Restore'}
        tone={subject.isActive ? 'danger' : 'primary'}
        busy={setActive.isPending}
        onConfirm={toggleActive}
        onCancel={() => setConfirmArchive(false)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title={
          subject.shared
            ? `Remove ${subject.code} from Your Organisation?`
            : `Delete ${subject.code}?`
        }
        description={
          subject.shared
            ? 'This removes the subject from your lists and unassigns its teachers. Questions, topics, exams and mocks that use the subject must be removed first.'
            : 'It moves to the recycle bin and disappears from lists and pickers. Its teachers stay assigned, so restoring it puts them back. A subject that still has questions or exams cannot be deleted; delete them first, or archive the subject.'
        }
        confirmLabel={subject.shared ? 'Remove subject' : 'Move to recycle bin'}
        tone="danger"
        busy={remove.isPending}
        onConfirm={deleteSubject}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

/**
 * Select teachers from the whole teacher list. The selection is a set of ids,
 * so teachers stay selected while the search narrows the visible list.
 */
function TeacherAssignment({ subject, assigned }) {
  const toast = useToast();
  const [params] = useSearchParams();
  const save = useSetSubjectTeachers(subject.id);
  const [editing, setEditing] = useState(params.get('assign') === '1' && subject.isActive);

  const [selected, setSelected] = useState(
    () => new Map(assigned.map((teacher) => [teacher.id, teacher])),
  );
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), 300);

  function resetTeachers() {
    setSelected(new Map(assigned.map((teacher) => [teacher.id, teacher])));
    setSearch('');
    setEditing(false);
  }

  const teachers = useUsers(
    {
      role: 'teacher',
      limit: 100,
      sort: 'fullName',
      search: debounced || undefined,
    },
    { enabled: editing },
  );

  useEffect(() => {
    if (params.get('assign') === '1') {
      document.getElementById('assign-teachers')?.scrollIntoView();
      if (subject.isActive) setEditing(true);
    }
  }, [params, subject.isActive]);

  const original = assigned
    .map((teacher) => teacher.id)
    .sort()
    .join();
  const dirty = [...selected.keys()].sort().join() !== original;

  function toggle(teacher) {
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(teacher.id)) next.delete(teacher.id);
      else next.set(teacher.id, teacher);
      return next;
    });
  }

  async function submit() {
    try {
      const result = await save.mutateAsync([...selected.keys()]);
      toast.success(
        'Teachers updated',
        [
          result.added && `${pluralize(result.added, 'teacher')} added`,
          result.removed && `${pluralize(result.removed, 'teacher')} removed and signed out`,
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
      );
      setEditing(false);
    } catch (error) {
      toast.error('Could not update teachers', error.message);
    }
  }

  const list = teachers.data?.data ?? [];

  return (
    <section className={card} id="assign-teachers" aria-labelledby="assign-heading">
      <div className={cardHead}>
        <h2 id="assign-heading" className={sectionTitle}>
          <Users size={18} aria-hidden="true" />
          Teachers
        </h2>
        <DetailEditToggle
          editing={editing}
          onEdit={() => setEditing(true)}
          onCancel={resetTeachers}
          canEdit={subject.isActive}
          editLabel="Edit teachers"
          hint={subject.isActive ? undefined : 'Restore the subject to change teachers.'}
        />
      </div>
      <p className={cn(muted, small)}>
        {editing
          ? `Selected teachers can write questions for ${subject.code}. Removing a teacher signs them out so they lose access immediately.`
          : `${pluralize(selected.size, 'teacher')} can write questions for ${subject.code}.`}
      </p>

      {selected.size > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Selected teachers">
          {[...selected.values()].map((teacher) => (
            <li key={teacher.id}>
              <button
                type="button"
                className="inline-flex h-[30px] items-center gap-1.5 border border-primary-soft-border bg-primary-soft px-2.5 text-[13px] font-semibold text-primary-ink hover:not-disabled:border-primary"
                onClick={() => editing && toggle(teacher)}
                disabled={!editing}
              >
                {teacher.fullName}
                {editing && (
                  <>
                    <span aria-hidden="true">×</span>
                    <span className="sr-only">Remove</span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <>
          <label className={searchInput}>
            <Search size={16} className={searchIcon} aria-hidden="true" />
            <span className="sr-only">Search teachers</span>
            <input
              type="search"
              className={searchField}
              placeholder="Search teachers by name or email"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <ErrorNotice
            error={teachers.error}
            title="Couldn't Load Teachers"
            onRetry={teachers.refetch}
          />

          <ul className={pickList} aria-busy={teachers.isFetching}>
            {teachers.isPending && (
              <li className="flex justify-center p-[18px]">
                <Spinner />
              </li>
            )}
            {!teachers.isPending && list.length === 0 && (
              <li className={cn('flex justify-center p-[18px]', muted)}>
                {debounced
                  ? 'No teachers match.'
                  : 'No teacher accounts yet. Add one from the Teachers page.'}
              </li>
            )}
            {list.map((teacher) => {
              const on = selected.has(teacher.id);
              return (
                <li key={teacher.id}>
                  <button
                    type="button"
                    className={pickRow(on)}
                    onClick={() => toggle(teacher)}
                    aria-pressed={on}
                  >
                    <span className={pickCheck(on)} aria-hidden="true">
                      {on && <Check size={14} strokeWidth={3} />}
                    </span>
                    <span className={avatar.sm} aria-hidden="true">
                      {initials(teacher.fullName)}
                    </span>
                    <span className={cn(personText, 'flex-1')}>
                      <span className={personName}>{teacher.fullName}</span>
                      <span className={cn(muted, small)}>{teacher.email}</span>
                    </span>
                    <span className="text-xs whitespace-nowrap text-text-subtle">
                      {(teacher.subjects ?? [])
                        .filter((item) => (item.id ?? item) !== subject.id)
                        .map((item) => item.code)
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                    {teacher.status === 'disabled' && <StatusBadge status="disabled" />}
                  </button>
                </li>
              );
            })}
          </ul>
          {teachers.data?.meta?.total > list.length && (
            <p className={cn(muted, small)}>
              Showing the first {list.length} teachers. Search to find others.
            </p>
          )}

          <div className={rowEnd}>
            <button type="button" className={button('secondary')} onClick={resetTeachers}>
              Cancel
            </button>
            <button
              type="button"
              className={button('primary')}
              onClick={submit}
              disabled={!dirty || save.isPending}
            >
              {save.isPending ? 'Saving…' : 'Save teachers'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
