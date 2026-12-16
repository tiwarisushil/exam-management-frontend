import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client.js';
import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { PaperCard } from '../../features/exams/PaperCard.jsx';
import { formatDate } from '../../lib/format.js';
import { button, card, paperGrid, table } from '../../lib/ui.js';
import './overview-people.css';

const limit = 5;
const recordNames = {
  questions: 'Questions Created',
  mocks: 'Mocks Created',
  enrolments: 'Mocks Enrolled',
};
const linkStyle = 'font-medium text-primary-ink hover:underline';

function RecordList({ person, kind }) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['overview-people', person.id, kind, page],
    queryFn: async () =>
      (await api.get('/admin/people/' + person.id + '/records', { query: { kind, page, limit } }))
        .data,
  });
  if (query.isPending) return <Spinner label="Loading records" />;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={query.refetch} />;
  const { items, total } = query.data;
  return (
    <section aria-label={recordNames[kind] + ' · ' + person.name} className="grid min-w-0 gap-2">
      <h3 className="font-semibold wrap-anywhere">
        {recordNames[kind]} · {person.name}
      </h3>
      {!items.length ? (
        <p className="text-sm text-text-muted">No records yet.</p>
      ) : kind === 'questions' ? (
        <div className="overflow-x-auto">
          <table className={table + ' max-sm:min-w-0! max-sm:[&_td]:px-2! max-sm:[&_th]:px-2!'}>
            <thead>
              <tr>
                <th scope="col">Question</th>
                <th scope="col">Created</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="wrap-anywhere">
                    <Link className={linkStyle} to={'/question-bank/' + item.id}>
                      {item.title}
                    </Link>
                  </td>
                  <td>{formatDate(item.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className={paperGrid}>
          {items.map((item) => (
            <li key={item.id} className="min-w-0">
              <PaperCard
                title={item.title}
                thumbnailUrl={item.thumbnailUrl}
                to={
                  kind === 'mocks'
                    ? '/analytics/mock/' + item.id
                    : undefined
                }
                heading="h4"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                  {kind === 'mocks' ? (
                    <>
                      <StatusBadge status={item.status} />
                      <span>Created {formatDate(item.date)}</span>
                    </>
                  ) : (
                    <>
                      <span>Enrolled {formatDate(item.date)}</span>
                      <span>
                        {item.score == null
                          ? 'Not graded'
                          : `Latest score ${item.score} / ${item.maxScore}`}
                      </span>
                    </>
                  )}
                </div>
              </PaperCard>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={Math.ceil(total / limit)} onChange={setPage} />
    </section>
  );
}

function BatchAssignment({ person, batches, onClose }) {
  const client = useQueryClient();
  const [names, setNames] = useState(person.batches);
  const save = useMutation({
    mutationFn: () =>
      api.request('/admin/people/' + person.id + '/batches', { method: 'PUT', body: { names } }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['overview-people', 'teacher'] }),
        client.invalidateQueries({ queryKey: ['batches', 'teachers'] }),
      ]);
      onClose();
    },
  });
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <fieldset disabled={save.isPending}>
        <legend className="mb-2 font-semibold">Batches for {person.name}</legend>
        <div className="flex flex-wrap gap-3 sm:max-h-48 sm:overflow-y-auto">
          {batches.length ? (
            batches.map(({ name }) => (
              <label key={name} className="flex min-w-0 items-start gap-1.5 wrap-anywhere">
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={names.includes(name)}
                  onChange={(e) =>
                    setNames(e.target.checked ? [...names, name] : names.filter((n) => n !== name))
                  }
                />
                {name}
              </label>
            ))
          ) : (
            <p>No batches configured.</p>
          )}
        </div>
      </fieldset>
      <ErrorNotice error={save.error} title="Could Not Save Batches" />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={save.isPending} className={button('primary', 'sm')}>
          Save batches
        </button>
        <button
          type="button"
          disabled={save.isPending}
          className={button('secondary', 'sm')}
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function PeopleCell({ label, children }) {
  return (
    <td role="cell">
      <span className="people-cell-label hidden" aria-hidden="true">
        {label}
      </span>
      {children}
    </td>
  );
}

function PeopleList({ role, batches }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const { can } = useAuth();
  const teacher = role === 'teacher';
  const query = useQuery({
    queryKey: ['overview-people', role, page],
    queryFn: async () => (await api.get('/admin/people', { query: { role, page, limit } })).data,
  });
  if (query.isPending) return <Spinner label={'Loading ' + role + 's'} />;
  if (query.isError)
    return (
      <ErrorNotice
        error={query.error}
        title={teacher ? 'Could Not Load Teachers' : 'Could Not Load Students'}
        onRetry={query.refetch}
      />
    );
  const { items, total } = query.data;
  const subjectLabel = teacher ? 'Assigned subjects' : 'Class / course';
  const batchLabel = teacher ? 'Assigned batches' : 'Batch';
  const records = teacher ? ['questions', 'mocks'] : ['enrolments'];
  const fields = ['Name', subjectLabel, batchLabel, ...records.map((kind) => recordNames[kind])];
  function toggle(person, kind) {
    setOpen(open?.id === person.id && open.kind === kind ? null : { id: person.id, kind });
  }
  function recordButton(person, kind) {
    return person[kind] ? (
      <button
        type="button"
        className={
          linkStyle +
          ' underline max-sm:inline-flex max-sm:min-h-9 max-sm:min-w-9 max-sm:items-center'
        }
        aria-label={recordNames[kind] + ' by ' + person.name + ' (' + person[kind] + ')'}
        aria-expanded={open?.id === person.id && open.kind === kind}
        onClick={() => toggle(person, kind)}
      >
        {person[kind]}
      </button>
    ) : (
      0
    );
  }
  return (
    <>
      {items.length ? (
        <div className="sm:overflow-x-auto">
          <table className={table + ' overview-people-table'} role="table">
            <thead role="rowgroup" className="max-sm:sr-only">
              <tr role="row">
                {fields.map((label) => (
                  <th key={label} scope="col" role="columnheader">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            {items.map((person) => (
              <tbody key={person.id} role="rowgroup">
                <tr className="people-summary" role="row">
                  <th scope="row" role="rowheader">
                    {person.name}
                  </th>
                  <PeopleCell label={subjectLabel}>
                    {(teacher ? person.subjects : person.classes).join(', ') || 'Unassigned'}
                  </PeopleCell>
                  <PeopleCell label={batchLabel}>
                    {teacher ? (
                      <div className="grid justify-items-start gap-1">
                        {person.batches.join(', ') || 'Unassigned'}
                        {can(PERMISSIONS.USER_MANAGE) && batches && (
                          <button
                            type="button"
                            className={linkStyle + ' text-xs'}
                            onClick={() => toggle(person, 'batches')}
                          >
                            Edit batches
                          </button>
                        )}
                      </div>
                    ) : (
                      person.batch || 'Unassigned'
                    )}
                  </PeopleCell>
                  {records.map((kind) => (
                    <PeopleCell key={kind} label={recordNames[kind]}>
                      {recordButton(person, kind)}
                    </PeopleCell>
                  ))}
                </tr>
                {open?.id === person.id && (
                  <tr role="row" className="people-detail">
                    <td role="cell" colSpan={fields.length} className="bg-surface-muted">
                      {open.kind === 'batches' && !batches ? (
                        <Spinner label="Loading batches" />
                      ) : open.kind === 'batches' ? (
                        <BatchAssignment
                          person={person}
                          batches={batches}
                          onClose={() => setOpen(null)}
                        />
                      ) : (
                        <RecordList key={open.kind} person={person} kind={open.kind} />
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            ))}
          </table>
        </div>
      ) : (
        <p className="text-sm text-text-muted">No {role}s yet.</p>
      )}
      <Pagination
        page={page}
        totalPages={Math.ceil(total / limit)}
        onChange={(next) => {
          setOpen(null);
          setPage(next);
        }}
      />
    </>
  );
}

export function OverviewPeople({ batches }) {
  const [role, setRole] = useState('teacher');
  return (
    <section className={card + ' min-w-0 max-sm:p-3!'} aria-labelledby="overview-people">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold" id="overview-people">
          Teachers and Students
        </h2>
        <div
          className="flex gap-1 max-sm:grid max-sm:w-full max-sm:grid-cols-2"
          role="group"
          aria-label="People type"
        >
          {['teacher', 'student'].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={role === value}
              className={
                button(role === value ? 'primary' : 'secondary', 'sm') + ' max-sm:min-h-10'
              }
              onClick={() => setRole(value)}
            >
              {value === 'teacher' ? 'Teachers' : 'Students'}
            </button>
          ))}
        </div>
      </div>
      <PeopleList key={role} role={role} batches={batches} />
    </section>
  );
}
