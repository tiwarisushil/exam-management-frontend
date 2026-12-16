import { ChartColumn, FileSpreadsheet, FileText, RefreshCw, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { mockExamApi } from '../../api/endpoints.js';
import { DetailDialog } from '../../components/DetailDialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { useMockResults } from '../../features/mock-exams/queries.js';
import { formatDateTime, formatPercent, pluralize } from '../../lib/format.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import {
  button,
  card,
  cn,
  input,
  muted,
  rowBetween,
  sectionTitle,
  select,
  small,
  stack,
} from '../../lib/ui.js';

const note = cn(small, muted);
const panel = cn(card, 'min-w-0 max-sm:p-3');
const rows = 'divide-y divide-border border border-border text-sm tabular-nums';

const downloads = [
  { format: 'xlsx', label: 'Excel', icon: FileSpreadsheet },
  { format: 'pdf', label: 'PDF', icon: FileText },
];

function BatchPerformance({ id, batches }) {
  const toast = useToast();
  const [preparing, setPreparing] = useState(null);
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function download(batch, format) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setPreparing({ batch, format });
    try {
      const [{ data }, { createBatchFile }] = await Promise.all([
        mockExamApi.exportResults(id, batch, controller.signal),
        import('../../features/mock-exams/batch-results-export.js'),
      ]);
      if (controller.signal.aborted) return;
      const { blob, filename } = await createBatchFile(data, format);
      if (controller.signal.aborted) return;
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = filename;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
    } catch (error) {
      if (!controller.signal.aborted)
        toast.error('Could not download batch results', error.message);
    } finally {
      pending.current = null;
      setPreparing(null);
    }
  }

  return (
    <ul className={rows} aria-label="Batch performance">
      {batches.map(({ name, eligible, graded, average, highest, attempts }) => (
        <li
          key={name}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_6rem_auto] lg:gap-5"
        >
          <div>
            <h3 className="font-semibold wrap-anywhere">{name}</h3>
            <p className={note}>
              {graded} of {pluralize(eligible, 'student')} graded ·{' '}
              <span className="whitespace-nowrap">{pluralize(attempts, 'attempt')}</span>
            </p>
          </div>
          <div className="max-md:col-span-2 max-md:row-start-2">
            <div className={rowBetween}>
              <span className={note}>Average score</span>
              <strong>{formatPercent(average)}</strong>
            </div>
            <div className="mt-1.5 h-2 bg-surface-muted" aria-hidden="true">
              <div
                className="h-full bg-accent"
                style={{ width: Math.min(average ?? 0, 100) + '%' }}
              />
            </div>
          </div>
          <div className="text-right max-md:col-start-2 max-md:row-start-1">
            <p className={note}>Highest score</p>
            <strong>{formatPercent(highest)}</strong>
          </div>
          <div
            className="flex gap-2 max-lg:col-span-full"
            role="group"
            aria-label={'Download results for ' + name}
          >
            {downloads.map(({ format, label, icon: Icon }) => (
              <button
                key={format}
                type="button"
                className={cn(button('secondary', 'sm'), 'max-sm:h-11 max-sm:flex-1')}
                aria-label={`Download ${label} for ${name}`}
                disabled={!graded || Boolean(preparing)}
                onClick={() => download(name, format)}
              >
                {preparing?.batch === name && preparing.format === format ? (
                  <Spinner size={15} label="Preparing file" />
                ) : (
                  <Icon size={15} aria-hidden="true" />
                )}
                {label}
              </button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Score({ result }) {
  return (
    <div>
      <strong>
        {result.score} / {result.maxScore}
      </strong>
      <span className="ml-2 font-semibold text-accent-text">
        {formatPercent(result.percentage)}
      </span>
      <p className={note}>
        {result.correctCount} correct · {result.wrongCount} wrong · {result.unansweredCount} skipped
      </p>
    </div>
  );
}

function AttemptHistory({ id, student, onClose }) {
  const [page, setPage] = useState(1);
  const limit = 10;
  const history = useMockResults(id, { page, limit }, student.studentId);
  return (
    <DetailDialog title={student.fullName + ' · Attempt history'} onClose={onClose}>
      <ErrorNotice
        error={history.error}
        title="Could Not Load Attempts"
        onRetry={history.refetch}
      />
      {history.isPending || history.isPlaceholderData ? (
        <Spinner />
      ) : (
        history.data &&
        !history.error && (
          <>
            <p className={note}>
              {student.batch} · {pluralize(history.data.total, 'graded attempt')} · Newest first
            </p>
            <ol className={rows}>
              {history.data.items.map((result, index) => (
                <li key={result._id} className={cn(rowBetween, 'px-3 py-3')}>
                  <div>
                    <p className="font-semibold">
                      Attempt {history.data.total - (page - 1) * limit - index}
                    </p>
                    <time className={note} dateTime={result.gradedAt}>
                      {formatDateTime(result.gradedAt)}
                    </time>
                  </div>
                  <Score result={result} />
                </li>
              ))}
            </ol>
            <Pagination
              page={page}
              totalPages={Math.ceil(history.data.total / limit)}
              onChange={setPage}
            />
          </>
        )
      )}
    </DetailDialog>
  );
}

export function MockResultsPanel({ id }) {
  const [batch, setBatch] = useState('');
  const [search, setSearch] = useState('');
  const [student, setStudent] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const term = useDebouncedValue(search.trim());
  const report = useMockResults(id, {
    page,
    limit,
    batch: batch || undefined,
    search: term || undefined,
  });
  const { data } = report;
  if (report.error)
    return (
      <ErrorNotice error={report.error} title="Could Not Load Results" onRetry={report.refetch} />
    );
  if (report.isPending) return <Spinner label="Loading results" />;

  return (
    <div className={stack}>
      <section className={panel}>
        <div className={rowBetween}>
          <h2 className={sectionTitle}>
            <ChartColumn size={18} aria-hidden="true" />
            Batch Performance
          </h2>
          <button
            className={button('secondary', 'sm')}
            type="button"
            onClick={() => report.refetch()}
            disabled={report.isFetching}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </button>
        </div>
        <p className={note}>
          Batch scores use each student’s latest graded attempt. Downloads include every graded
          student in the selected batch.
        </p>
        <BatchPerformance id={id} batches={data.batches} />
      </section>

      <section className={panel}>
        <div className={rowBetween}>
          <h2 className={sectionTitle}>
            <Users size={18} aria-hidden="true" />
            Student Results
          </h2>
          <div className="flex min-w-0 gap-2 max-sm:w-full max-sm:flex-col">
            <input
              type="search"
              aria-label="Search by student name or registration number"
              placeholder="Name or registration number"
              maxLength={120}
              className={cn(input, 'min-w-0 sm:w-60')}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <select
              className={cn(select, 'min-w-0 truncate sm:w-44')}
              aria-label="Filter results by batch"
              value={batch}
              onChange={(event) => {
                setBatch(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All batches</option>
              {data.batches.map(({ name }) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {report.isPlaceholderData ? (
          <Spinner label="Updating results" />
        ) : !data.items.length ? (
          <p className={muted} role="status">
            {batch || term
              ? 'No graded results match these filters.'
              : 'Student scores will appear here after the first attempt is graded.'}
          </p>
        ) : (
          <>
            <p className={note} role="status">
              {pluralize(data.total, 'student')} · Latest graded scores, newest first
            </p>
            <ul className={rows} aria-label="Student results">
              {data.items.map((row) => (
                <li
                  key={row.studentId}
                  className="grid items-center gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,1fr)_auto]"
                >
                  <div className="min-w-0 wrap-anywhere">
                    <h3 className="font-semibold">{row.fullName}</h3>
                    <p className={note}>
                      {row.batch}
                      {row.registrationNumber && ' · ' + row.registrationNumber}
                    </p>
                  </div>
                  <div>
                    <Score result={row.latest} />
                    <time className={note} dateTime={row.latest.gradedAt}>
                      {formatDateTime(row.latest.gradedAt)}
                    </time>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-col lg:items-end">
                    <span className={note}>Best {formatPercent(row.best)}</span>
                    <button
                      className={cn(button('secondary', 'sm'), 'max-sm:h-11')}
                      type="button"
                      aria-label={'View attempts for ' + row.fullName}
                      onClick={() => setStudent(row)}
                    >
                      {pluralize(row.attempts, 'attempt')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {data.total > 0 && (
          <Pagination
            page={page}
            totalPages={Math.ceil(data.total / limit)}
            pageSize={limit}
            onPageSizeChange={(size) => {
              setLimit(size);
              setPage(1);
            }}
            onChange={setPage}
          />
        )}
      </section>
      {student && <AttemptHistory id={id} student={student} onClose={() => setStudent(null)} />}
    </div>
  );
}
