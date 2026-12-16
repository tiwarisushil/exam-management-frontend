import { useThumbnailSelection } from '../../features/exams/useThumbnailSelection.js';
import { SubjectThumbnail, ThumbnailField } from './SubjectThumbnail.jsx';
import { BookOpen, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { ApiError } from '../../api/client.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useToast } from '../../components/useToast.js';
import {
  useCreateSubject,
  useJoinSubject,
  useSubjectMetrics,
  useSubjectSuggestions,
} from '../../features/admin/queries.js';
import { isPlatform } from '../../config/organisation.js';
import { pluralize } from '../../lib/format.js';
import {
  badge,
  button,
  card,
  checkLine,
  clamp2,
  cn,
  input,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  small,
  strong,
  textarea,
  tone,
} from '../../lib/ui.js';

const fieldGridCode = 'grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4 max-sm:grid-cols-1';

export function SubjectsPage() {
  const navigate = useNavigate();
  const metrics = useSubjectMetrics();
  const [creating, setCreating] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  if (metrics.isPending) return <FullPageState loading title="Loading Subjects" />;

  const all = metrics.data ?? [];
  const archivedCount = all.filter((subject) => !subject.isActive).length;
  const visible = showArchived ? all : all.filter((subject) => subject.isActive);

  return (
    <div className={cn(page, 'min-w-0 max-sm:gap-4')}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Subjects</h1>
          <p className={pageSubtitle}>
            {isPlatform
              ? 'Subjects used by the Global question bank.'
              : 'The catalog that scopes the question bank and teacher access.'}
          </p>
        </div>
        <button
          type="button"
          className={cn(button('primary'), 'max-sm:h-11 max-sm:w-full')}
          onClick={() => setCreating(true)}
        >
          <Plus size={18} aria-hidden="true" />
          Add subject
        </button>
      </header>

      <ErrorNotice error={metrics.error} title="Couldn't Load Subjects" onRetry={metrics.refetch} />

      {archivedCount > 0 && (
        <label className={cn(checkLine, 'max-sm:min-h-11 max-sm:wrap-anywhere')}>
          <input
            type="checkbox"
            className="shrink-0"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
          />
          Show {pluralize(archivedCount, 'archived subject')}
        </label>
      )}

      {visible.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={BookOpen}
            title="No Subjects Yet"
            description={
              isPlatform
                ? 'Create a subject to start adding topics and questions.'
                : 'Create a subject, then assign teachers so they can start writing questions for it.'
            }
            action={
              <button type="button" className={button('primary')} onClick={() => setCreating(true)}>
                <Plus size={18} aria-hidden="true" />
                Add a subject
              </button>
            }
          />
        </div>
      ) : (
        <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
          {visible.map((subject) => (
            <li key={subject.id} className="min-w-0">
              <Link
                to={`/admin/subjects/${subject.id}`}
                className={cn(
                  'flex h-full min-w-0 flex-col gap-2 border border-border p-4 transition-[border-color,box-shadow] duration-[120ms] hover:border-border-strong hover:shadow-sm max-sm:p-3',
                  subject.isActive ? 'bg-surface' : 'bg-surface-muted',
                )}
              >
                <SubjectThumbnail url={subject.thumbnailUrl} />
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'max-w-full px-2 py-0.5 text-xs font-bold wrap-anywhere',
                      tone.blue,
                    )}
                  >
                    {subject.code}
                  </span>
                  {!subject.isActive && <StatusBadge status="archivedSubject" />}
                  {!isPlatform && subject.isActive && subject.teacherCount === 0 && (
                    <span className={cn(badge, tone.amber)}>No teacher</span>
                  )}
                </div>
                <p className="text-[15px] font-[650] wrap-anywhere">{subject.name}</p>
                {subject.description && (
                  <p className={cn(muted, small, clamp2, 'wrap-anywhere')}>{subject.description}</p>
                )}
                <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-2 text-[12.5px] text-text-muted">
                  {!isPlatform && (
                    <span>
                      <span className={strong}>{subject.teacherCount}</span>{' '}
                      {subject.teacherCount === 1 ? 'teacher' : 'teachers'}
                    </span>
                  )}
                  <span>
                    <span className={strong}>{subject.activeQuestionCount}</span> active questions
                  </span>
                </div>
                {!isPlatform && subject.teachers.length > 0 && (
                  <p className={cn(muted, small, 'line-clamp-1 wrap-anywhere max-sm:line-clamp-2')}>
                    {subject.teachers.map((teacher) => teacher.fullName).join(', ')}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CreateSubjectDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(subject) =>
          navigate('/admin/subjects/' + subject.id + (isPlatform ? '' : '?assign=1'))
        }
      />
    </div>
  );
}

function CreateSubjectDialog({ open, onClose, onCreated }) {
  const toast = useToast();
  const create = useCreateSubject();
  const join = useJoinSubject();
  const [mode, setMode] = useState(isPlatform ? 'new' : 'catalog');
  const [search, setSearch] = useState('');
  const [catalogPage, setCatalogPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const thumbnail = useThumbnailSelection();
  const [values, setValues] = useState({ code: '', name: '', description: '' });
  const [errors, setErrors] = useState({});
  const browsing = mode === 'catalog';
  const suggestions = useSubjectSuggestions(
    { search: search.trim(), page: catalogPage, limit: 10, sort: 'name' },
    open && browsing,
  );
  const available = suggestions.data?.data ?? [];

  function set(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function close() {
    thumbnail.clear();
    setValues({ code: '', name: '', description: '' });
    setErrors({});
    setMode(isPlatform ? 'new' : 'catalog');
    setSearch('');
    setCatalogPage(1);
    setSelected(null);
    onClose();
  }

  async function submit() {
    if (browsing) {
      if (!selected) return;
      try {
        const subject = await join.mutateAsync(selected.id);
        toast.success(`${subject.name} added`);
        thumbnail.clear();
        onCreated(subject);
      } catch (error) {
        setErrors({ form: error.message });
      }
      return;
    }
    const code = values.code.trim().toUpperCase();
    const found = {};
    if (!/^[A-Z0-9_-]{2,20}$/.test(code)) found.code = '2–20 letters, numbers, - or _';
    if (values.name.trim().length < 2) found.name = 'Enter the subject name';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      const subject = await create.mutateAsync({
        code,
        thumbnail: thumbnail.file,
        name: values.name.trim(),
        ...(values.description.trim() ? { description: values.description.trim() } : {}),
      });
      toast.success(`${subject.name} ${isPlatform ? 'created' : 'added'}`);
      setValues({ code: '', name: '', description: '' });
      thumbnail.clear();
      onCreated(subject);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'DUPLICATE_KEY') {
        setErrors({
          code: 'A subject with this code already exists (it may be in the recycle bin)',
        });
      } else {
        setErrors({ ...error.fieldErrors, form: error.message });
      }
    }
  }

  return (
    <FormDialog
      open={open}
      title="Add a Subject"
      submitLabel={browsing || !isPlatform ? 'Add subject' : 'Create subject'}
      submitDisabled={browsing ? !selected : Boolean(thumbnail.error)}
      busy={create.isPending || join.isPending}
      error={errors.form}
      onSubmit={submit}
      onClose={close}
    >
      {!isPlatform && (
        <div
          className="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-2"
          role="group"
          aria-label="How to add the subject"
        >
          {[
            ['catalog', 'Browse catalog'],
            ['new', 'Enter a new subject'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              className={cn(
                button(mode === value ? 'primary' : 'secondary'),
                'max-sm:h-auto max-sm:min-h-11 max-sm:px-2 max-sm:py-2 max-sm:leading-tight max-sm:whitespace-normal',
              )}
              onClick={() => {
                setMode(value);
                setErrors({});
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {browsing ? (
        <>
          <Field label="Search by subject name or code">
            {(props) => (
              <input
                {...props}
                className={input}
                value={search}
                maxLength={120}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCatalogPage(1);
                  setSelected(null);
                }}
              />
            )}
          </Field>
          <ErrorNotice
            error={suggestions.error}
            title="Couldn't Load the Catalog"
            onRetry={suggestions.refetch}
          />
          {suggestions.isPending ? (
            <p className={muted}>Loading subjects…</p>
          ) : available.length === 0 && !suggestions.error ? (
            <p className={muted}>No available subjects match. You can enter a new subject.</p>
          ) : (
            <fieldset className="min-w-0 max-h-60 space-y-2 overflow-y-auto">
              <legend className="sr-only">Available Subjects</legend>
              {available.map((subject) => (
                <label
                  className={cn(checkLine, 'max-sm:min-h-11 max-sm:items-start')}
                  key={subject.id}
                >
                  <input
                    type="radio"
                    className="shrink-0 max-sm:mt-1"
                    name="catalog-subject"
                    checked={selected?.id === subject.id}
                    onChange={() => setSelected(subject)}
                  />
                  <span className="min-w-0 wrap-anywhere">
                    {subject.name} <span className={cn(muted, 'max-sm:block')}>{subject.code}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <Pagination
            page={catalogPage}
            totalPages={suggestions.data?.meta?.totalPages}
            onChange={(next) => {
              setCatalogPage(next);
              setSelected(null);
            }}
          />
        </>
      ) : (
        <>
          <div className={fieldGridCode}>
            <Field label="Code" error={errors.code} hint="Short and unique, e.g. MATH">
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
          <ThumbnailField selection={thumbnail} />
          <Field label="Description" optional error={errors.description}>
            {(props) => (
              <textarea
                {...props}
                className={textarea}
                rows={3}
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
