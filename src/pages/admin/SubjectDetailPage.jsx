import { isPlatform } from '../../config/organisation.js';
import { Archive, ArchiveRestore, BookOpen, Check, Search, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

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
    return <FullPageState loading title="Loading subject" />;

  if (subject.error) {
    return (
      <div className={page}>
        <div className={card}>
          <EmptyState
            icon={BookOpen}
            title="Subject not found"
            description={subject.error.message}
          />
        </div>
      </div>
    );
  }

  return <SubjectDetail key={id} subject={subject.data} assigned={teachers.data ?? []} />;
}

function SubjectDetail({ subject, assigned }) {
  const toast = useToast();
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
    values.code.trim().toUpperCase() !== subject.code ||
    values.name.trim() !== subject.name ||
    values.description.trim() !== (subject.description ?? '');

  function cancelEditing() {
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
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        description: values.description.trim(),
      });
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
          <h1 className={pageTitle}>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 align-[3px] text-[15px] font-bold',
                tone.blue,
              )}
            >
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
              disabled={!changed || update.isPending}
            >
              {update.isPending ? 'Saving…' : 'Save details'}
            </button>
          </div>
        )}
      </section>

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
            ? `Remove ${subject.code} from your organisation?`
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
                className="inline-flex h-[30px] items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-2.5 text-[13px] font-semibold text-primary-ink hover:not-disabled:border-primary"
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
            title="Couldn't load teachers"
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
