import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client.js';
import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { formatDate } from '../../lib/format.js';
import { button, card, table } from '../../lib/ui.js';

const limit = 5;
const recordNames = {
  questions: 'Questions created',
  mocks: 'Mocks created',
  enrolments: 'Mocks enrolled',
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
    <section aria-label={recordNames[kind] + ' · ' + person.name} className="grid gap-2">
      <h3 className="font-semibold">
        {recordNames[kind]} · {person.name}
      </h3>
      {items.length ? (
        <div className="overflow-x-auto">
          <table className={table}>
            <thead>
              <tr>
                <th scope="col">{kind === 'questions' ? 'Question' : 'Mock exam'}</th>
                <th scope="col">{kind === 'enrolments' ? 'Enrolled' : 'Created'}</th>
                {kind !== 'questions' && (
                  <th scope="col">{kind === 'mocks' ? 'Status' : 'Latest graded score'}</th>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="wrap-anywhere">
                    {kind === 'enrolments' ? (
                      item.title
                    ) : (
                      <Link
                        className={linkStyle}
                        to={
                          kind === 'questions'
                            ? '/question-bank/' + item.id
                            : '/admin/overview/exams/' + item.id + '?source=mock_exam'
                        }
                      >
                        {item.title}
                      </Link>
                    )}
                  </td>
                  <td>{formatDate(item.date)}</td>
                  {kind !== 'questions' && (
                    <td>
                      {kind === 'mocks'
                        ? item.status
                        : item.score == null
                          ? 'Not graded'
                          : item.score + ' / ' + item.maxScore}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-text-muted">No records yet.</p>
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
        <div className="flex max-h-48 flex-wrap gap-3 overflow-y-auto">
          {batches.length ? (
            batches.map(({ name }) => (
              <label key={name} className="flex gap-1.5">
                <input
                  type="checkbox"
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
      <ErrorNotice error={save.error} title="Could not save batches" />
      <div className="flex gap-2">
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
        title={'Could not load ' + role + 's'}
        onRetry={query.refetch}
      />
    );
  const { items, total } = query.data;
  const fields = teacher
    ? ['Name', 'Assigned subjects', 'Assigned batches', 'Questions created', 'Mocks created']
    : ['Name', 'Class / course', 'Batch', 'Mocks enrolled'];
  function toggle(person, kind) {
    setOpen(open?.id === person.id && open.kind === kind ? null : { id: person.id, kind });
  }
  function recordButton(person, kind) {
    return person[kind] ? (
      <button
        type="button"
        className={linkStyle + ' underline'}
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
        <div className="overflow-x-auto">
          <table className={table}>
            <thead>
              <tr>
                {fields.map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            {items.map((person) => (
              <tbody key={person.id}>
                <tr>
                  <th scope="row">{person.name}</th>
                  <td>{(teacher ? person.subjects : person.classes).join(', ') || 'Unassigned'}</td>
                  <td>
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
                  </td>
                  {teacher ? (
                    <>
                      <td>{recordButton(person, 'questions')}</td>
                      <td>{recordButton(person, 'mocks')}</td>
                    </>
                  ) : (
                    <td>{recordButton(person, 'enrolments')}</td>
                  )}
                </tr>
                {open?.id === person.id && (
                  <tr>
                    <td colSpan={fields.length} className="bg-surface-muted">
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
    <section className={card + ' min-w-0'} aria-labelledby="overview-people">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold" id="overview-people">
          Teachers and students
        </h2>
        <div className="flex gap-1">
          {['teacher', 'student'].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={role === value}
              className={button(role === value ? 'primary' : 'secondary', 'sm')}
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
