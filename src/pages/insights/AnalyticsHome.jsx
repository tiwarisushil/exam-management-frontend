import { ChevronRight, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { useAuth } from '../../auth/useAuth.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import {
  useInsightDirectory,
  useInsightSettings,
  useUpdateInsightSettings,
} from '../../features/insights/queries.js';
import { DataTable, Empty, NameLink, PageHeader, Section, Segmented, day, num } from '../../features/insights/ui.jsx';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { button, card, cn, inputNarrow, page, searchField, searchIcon, searchInput } from '../../lib/ui.js';

const TABS = [
  ['students', 'Students'],
  ['groups', 'Batches & classes'],
  ['papers', 'Exams & mocks'],
];
const LIMIT = 20;

export function AnalyticsHome() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([key]) => key === params.get('tab')) ? params.get('tab') : 'students';
  return (
    <div className={page + ' min-w-0'}>
      <PageHeader
        title="Analytics"
        subtitle={
          user.role === 'teacher'
            ? 'Performance of the students and batches assigned to you.'
            : 'Choose a student, a batch or class, or a paper to see how it performed.'
        }
      />
      <Segmented label="What to analyse" value={tab} onChange={(next) => setParams({ tab: next })} options={TABS} />
      {tab === 'students' && <StudentDirectory />}
      {tab === 'groups' && <GroupDirectory />}
      {tab === 'papers' && <PaperDirectory />}
      {user.role === 'admin' && <PassMarkSetting />}
    </div>
  );
}

function SearchBox({ value, onChange, label }) {
  return (
    <div className={searchInput + ' max-w-md'}>
      <Search size={16} className={searchIcon} aria-hidden="true" />
      <input className={searchField} type="search" placeholder={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function useSearchPaging() {
  const [search, setSearch] = useState('');
  const [pageNumber, setPage] = useState(1);
  const debounced = useDebouncedValue(search.trim());
  useEffect(() => setPage(1), [debounced]);
  return { search, setSearch, pageNumber, setPage, debounced };
}

function StudentDirectory() {
  const { search, setSearch, pageNumber, setPage, debounced } = useSearchPaging();
  const query = useInsightDirectory('students', { page: pageNumber, limit: LIMIT, ...(debounced && { search: debounced }) });
  return (
    <Section title="Students" description="Open a student to see scores, rank, topics and history.">
      <SearchBox value={search} onChange={setSearch} label="Search by name or registration number" />
      <ErrorNotice error={query.error} title="Could not load students" onRetry={query.refetch} />
      {query.data && (
        <>
          <DataTable
            label="Students"
            rows={query.data.items}
            rowKey={(r) => r.id}
            pageSize={LIMIT}
            empty={debounced ? 'No students match your search.' : 'No students yet.'}
            columns={[
              { key: 'name', label: 'Name', render: (r) => <NameLink to={'/analytics/students/' + r.id}>{r.name}</NameLink> },
              { key: 'registrationNumber', label: 'Registration no.', render: (r) => r.registrationNumber ?? '—' },
              { key: 'batch', label: 'Batch', render: (r) => r.batch ?? '—' },
            ]}
          />
          <Pagination page={pageNumber} totalPages={Math.ceil(query.data.total / LIMIT)} onChange={setPage} />
        </>
      )}
    </Section>
  );
}

function GroupDirectory() {
  const query = useInsightDirectory('groups', {});
  return (
    <>
      <ErrorNotice error={query.error} title="Could not load groups" onRetry={query.refetch} />
      {query.data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <GroupList title="Batches" type="batch" items={query.data.batches} empty="No batches yet." />
          <GroupList title="Classes & courses" type="class" items={query.data.classes} empty="No classes yet." />
        </div>
      )}
    </>
  );
}

function GroupList({ title, type, items, empty }) {
  return (
    <Section title={title} description={`Open a ${type} to compare its students and find topics to revise.`}>
      {items.length ? (
        <ul className="grid">
          {items.map((g) => (
            <li key={g.id} className="border-t border-border first:border-t-0">
              <Link to={`/analytics/${type}/${g.id}`} className="flex items-center justify-between gap-3 px-1 py-2.5 hover:bg-primary-soft">
                <span className="font-medium">{g.name}</span>
                <span className="flex items-center gap-2 text-sm text-text-muted">
                  {num(g.students)} student{g.students === 1 ? '' : 's'}
                  <ChevronRight size={16} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{empty}</Empty>
      )}
    </Section>
  );
}

function PaperDirectory() {
  const [kind, setKind] = useState('exam');
  const { search, setSearch, pageNumber, setPage, debounced } = useSearchPaging();
  const query = useInsightDirectory('papers', { kind, page: pageNumber, limit: LIMIT, ...(debounced && { search: debounced }) });
  return (
    <Section
      title="Exams & mocks"
      description="Published papers. Open one to see participation, scores, ranks and question analysis."
      actions={
        <Segmented
          label="Paper type"
          value={kind}
          onChange={(next) => {
            setKind(next);
            setPage(1);
          }}
          options={[
            ['exam', 'Exams'],
            ['mock', 'Mocks'],
          ]}
        />
      }
    >
      <SearchBox value={search} onChange={setSearch} label="Search by title" />
      <ErrorNotice error={query.error} title="Could not load papers" onRetry={query.refetch} />
      {query.data && (
        <>
          <DataTable
            label="Papers"
            rows={query.data.items}
            rowKey={(r) => r.id}
            pageSize={LIMIT}
            empty="No published papers found."
            columns={[
              { key: 'title', label: 'Paper', render: (r) => <NameLink to={`/analytics/${r.kind}/${r.id}`}>{r.title}</NameLink> },
              { key: 'date', label: kind === 'exam' ? 'Scheduled' : 'Published', render: (r) => day(r.date) },
              { key: 'participants', label: 'Students attempted', align: 'right', render: (r) => num(r.participants) },
              { key: 'status', label: 'Status', render: (r) => (r.status === 'archived' ? 'Archived' : 'Published') },
            ]}
          />
          <Pagination page={pageNumber} totalPages={Math.ceil(query.data.total / LIMIT)} onChange={setPage} />
        </>
      )}
    </Section>
  );
}

function PassMarkSetting() {
  const settings = useInsightSettings();
  const update = useUpdateInsightSettings();
  const [value, setValue] = useState('');
  const current = settings.data?.defaultPassPercent;
  useEffect(() => {
    if (current != null) setValue(String(current));
  }, [current]);
  const number = Number(value);
  const valid = value !== '' && Number.isFinite(number) && number >= 0 && number <= 100;
  return (
    <section className={cn(card, 'gap-3')} aria-labelledby="pass-mark-title">
      <div>
        <h2 id="pass-mark-title" className="text-base font-semibold">
          Default pass mark
        </h2>
        <p className="mt-0.5 text-sm text-text-muted">
          Used for every exam and mock that does not have its own pass mark. You can override it on each paper's analytics page.
        </p>
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) update.mutate({ defaultPassPercent: number });
        }}
      >
        <label className="flex items-center gap-2 text-sm">
          Pass at
          <input className={inputNarrow} type="number" min={0} max={100} step={1} value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!valid} />% of total marks
        </label>
        <button type="submit" className={button('secondary', 'sm')} disabled={!valid || update.isPending || number === current}>
          {update.isPending ? 'Saving…' : 'Save'}
        </button>
        {update.isSuccess && number === current && <span className="text-sm text-success" role="status">Saved</span>}
        {update.error && <span className="text-sm text-danger" role="alert">{update.error.message}</span>}
      </form>
    </section>
  );
}
