import { BookOpen, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { ApiError } from '../../api/client.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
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

  if (metrics.isPending) return <FullPageState loading title="Loading subjects" />;

  const all = metrics.data ?? [];
  const archivedCount = all.filter((subject) => !subject.isActive).length;
  const visible = showArchived ? all : all.filter((subject) => subject.isActive);

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Subjects</h1>
          <p className={pageSubtitle}>
            {isPlatform
              ? 'Subjects used by the Global question bank.'
              : 'The catalog that scopes the question bank and teacher access.'}
          </p>
        </div>
        <button type="button" className={button('primary')} onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden="true" />
          Add subject
        </button>
      </header>

      <ErrorNotice error={metrics.error} title="Couldn't load subjects" onRetry={metrics.refetch} />

      {archivedCount > 0 && (
        <label className={checkLine}>
          <input
            type="checkbox"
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
            title="No subjects yet"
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
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
          {visible.map((subject) => (
            <li key={subject.id}>
              <Link
                to={`/admin/subjects/${subject.id}`}
                className={cn(
                  'flex h-full flex-col gap-2 rounded-lg border border-border p-4 transition-[border-color,box-shadow] duration-[120ms] hover:border-border-strong hover:shadow-sm',
                  subject.isActive ? 'bg-surface' : 'bg-surface-muted',
                )}
              >
                <div className="flex items-center gap-2">
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-bold', tone.blue)}>
                    {subject.code}
                  </span>
                  {!subject.isActive && <StatusBadge status="archivedSubject" />}
                  {!isPlatform && subject.isActive && subject.teacherCount === 0 && (
                    <span className={cn(badge, tone.amber)}>No teacher</span>
                  )}
                </div>
                <p className="text-[15px] font-[650]">{subject.name}</p>
                {subject.description && (
                  <p className={cn(muted, small, clamp2)}>{subject.description}</p>
                )}
                <div className="mt-auto flex gap-4 border-t border-border pt-2 text-[12.5px] text-text-muted">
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
                  <p className={cn(muted, small, 'line-clamp-1')}>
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
        name: values.name.trim(),
        ...(values.description.trim() ? { description: values.description.trim() } : {}),
      });
      toast.success(`${subject.name} ${isPlatform ? 'created' : 'added'}`);
      setValues({ code: '', name: '', description: '' });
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
      title="Add a subject"
      submitLabel={browsing || !isPlatform ? 'Add subject' : 'Create subject'}
      submitDisabled={browsing && !selected}
      busy={create.isPending || join.isPending}
      error={errors.form}
      onSubmit={submit}
      onClose={close}
    >
      {!isPlatform && (
        <div className="flex flex-wrap gap-2">
          {[
            ['catalog', 'Browse catalog'],
            ['new', 'Enter a new subject'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              className={button(mode === value ? 'primary' : 'secondary')}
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
            title="Couldn't load the catalog"
            onRetry={suggestions.refetch}
          />
          {suggestions.isPending ? (
            <p className={muted}>Loading subjects…</p>
          ) : available.length === 0 && !suggestions.error ? (
            <p className={muted}>No available subjects match. You can enter a new subject.</p>
          ) : (
            <fieldset className="max-h-60 space-y-2 overflow-y-auto">
              <legend className="sr-only">Available subjects</legend>
              {available.map((subject) => (
                <label className={checkLine} key={subject.id}>
                  <input
                    type="radio"
                    name="catalog-subject"
                    checked={selected?.id === subject.id}
                    onChange={() => setSelected(subject)}
                  />
                  {subject.name} <span className={muted}>{subject.code}</span>
                </label>
              ))}
            </fieldset>
          )}
          {suggestions.data?.meta?.totalPages > 1 && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                className={button('secondary')}
                disabled={catalogPage === 1}
                onClick={() => {
                  setCatalogPage(catalogPage - 1);
                  setSelected(null);
                }}
              >
                Previous
              </button>
              <span className={muted}>
                Page {catalogPage} of {suggestions.data.meta.totalPages}
              </span>
              <button
                type="button"
                className={button('secondary')}
                disabled={catalogPage >= suggestions.data.meta.totalPages}
                onClick={() => {
                  setCatalogPage(catalogPage + 1);
                  setSelected(null);
                }}
              >
                Next
              </button>
            </div>
          )}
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
