import { Download, Megaphone, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useToast } from '../../components/useToast.js';
import { formatDateTime, initials, pluralize } from '../../lib/format.js';
import {
  avatar,
  button,
  card,
  cn,
  filterBar,
  muted,
  person,
  personName,
  personText,
  searchField,
  searchIcon,
  searchInput,
  sectionTitle,
  select,
  small,
  strong,
  table,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import {
  useAssignableBatches,
  useExamResults,
  useExportExamResults,
  usePublishExamResults,
} from './queries.js';

export function ResultsPanel({ exam }) {
  const { can } = useAuth();
  const toast = useToast();
  const canPublish = can(PERMISSIONS.RESULT_PUBLISH);
  const batches = useAssignableBatches();
  const publish = usePublishExamResults(exam.id);
  const exportCsv = useExportExamResults(exam.id);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [batch, setBatch] = useState('');
  const [publishedOnly, setPublishedOnly] = useState('');
  const [search, setSearch] = useState('');
  const [confirmPublish, setConfirmPublish] = useState(false);
  const debounced = useDebouncedValue(search.trim(), 300);

  const query = useMemo(
    () => ({
      page,
      includeAttempts: true,
      limit: pageSize,
      batch: batch || undefined,
      search: debounced || undefined,
      publishedOnly: publishedOnly || undefined,
    }),
    [page, pageSize, batch, publishedOnly, debounced],
  );

  const results = useExamResults(exam.id, query);
  const rows = results.data?.data ?? [];
  const meta = results.data?.meta;
  const analytics = meta?.analytics;

  const windowClosed = new Date(exam.scheduleEnd) <= new Date();
  const graded = analytics?.results?.graded ?? 0;

  async function runPublish() {
    try {
      const result = await publish.mutateAsync();
      toast.success('Result publish queued', result.message);
    } catch (error) {
      toast.error('Could not publish results', error.message);
    } finally {
      setConfirmPublish(false);
    }
  }

  async function runExport() {
    try {
      const { blob, filename } = await exportCsv.mutateAsync({
        includeAttempts: true,
        batch: query.batch,
        publishedOnly: query.publishedOnly,
        search: query.search,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success('CSV downloaded');
    } catch (error) {
      toast.error('Could not export results', error.message);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className={sectionTitle}>Results</h2>
            <p className={cn(muted, small, 'mt-1')}>
              {windowClosed
                ? 'The exam window has closed. Grade progress updates as workers finish.'
                : 'Results appear here as students submit and grading completes.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button('secondary')}
              onClick={runExport}
              disabled={exportCsv.isPending || results.isPlaceholderData || rows.length === 0}
            >
              {exportCsv.isPending ? <Spinner size={16} /> : <Download size={16} />}
              Export CSV
            </button>
            {canPublish && (
              <button
                type="button"
                className={button('primary')}
                onClick={() => setConfirmPublish(true)}
                disabled={publish.isPending || graded === 0}
              >
                <Megaphone size={16} />
                {exam.resultsPublishedAt ? 'Publish again' : 'Publish results'}
              </button>
            )}
          </div>
        </div>

        {analytics && <AnalyticsStrip analytics={analytics} />}
      </section>

      <section
        className={cn(
          filterBar,
          'grid-cols-[minmax(220px,2fr)_repeat(2,minmax(0,1fr))] max-sm:grid-cols-1',
        )}
        aria-label="Filter results"
      >
        <label className={cn(searchInput, 'max-sm:col-span-full')}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <span className="sr-only">Search students</span>
          <input
            type="search"
            className={searchField}
            placeholder="Search by student name or email"
            value={search}
            maxLength={200}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <select
          className={select}
          value={batch}
          onChange={(event) => {
            setBatch(event.target.value);
            setPage(1);
          }}
          aria-label="Batch"
        >
          <option value="">All batches</option>
          {(batches.data ?? []).map((entry) => (
            <option key={entry.batch} value={entry.batch}>
              {entry.batch}
            </option>
          ))}
        </select>
        <select
          className={select}
          value={publishedOnly}
          onChange={(event) => {
            setPublishedOnly(event.target.value);
            setPage(1);
          }}
          aria-label="Published"
        >
          <option value="">Any publish state</option>
          <option value="true">Published only</option>
          <option value="false">Unpublished only</option>
        </select>
      </section>

      <ErrorNotice error={results.error} title="Couldn't load results" onRetry={results.refetch} />

      {results.isPending && <Spinner />}

      {results.data && rows.length === 0 && (
        <div className={card}>
          <EmptyState
            icon={Megaphone}
            title={analytics?.attempts?.total ? 'No matching students' : 'No attempts yet'}
            description={
              analytics?.attempts?.total
                ? 'No rows match these filters.'
                : 'Students appear here when they start the exam.'
            }
          />
        </div>
      )}

      {rows.length > 0 && (
        <section className={card}>
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Attempt</th>
                  <th scope="col">Score</th>
                  <th scope="col">Answers</th>
                  <th scope="col">Publication</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const percent =
                    row.score != null && row.maxScore > 0
                      ? Math.round((row.score / row.maxScore) * 1000) / 10
                      : null;
                  return (
                    <tr key={row.id}>
                      <td>
                        <span className={person}>
                          <span className={avatar.sm} aria-hidden="true">
                            {initials(row.student?.fullName)}
                          </span>
                          <span className={personText}>
                            <span className={personName}>{row.student?.fullName ?? '—'}</span>
                            <span className={cn(muted, small)}>{row.student?.email}</span>
                            {row.student?.batch && (
                              <span className={cn(muted, small)}>{row.student.batch}</span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td>
                        <StatusBadge status={row.status} />
                        <dl className="mt-1.5 space-y-0.5 whitespace-nowrap text-xs text-text-muted">
                          <div>
                            <dt className="inline">Started: </dt>
                            <dd className="inline">
                              {row.startAt ? formatDateTime(row.startAt) : '—'}
                            </dd>
                          </div>
                          <div>
                            <dt className="inline">Submitted: </dt>
                            <dd className="inline">
                              {row.submittedAt ? formatDateTime(row.submittedAt) : '—'}
                            </dd>
                          </div>
                        </dl>
                      </td>
                      <td>
                        {row.score != null ? (
                          <>
                            <span className={cn(strong, 'block whitespace-nowrap tabular-nums')}>
                              {row.score}/{row.maxScore}
                            </span>
                            {percent != null && (
                              <span className={cn(muted, small)}>{percent}%</span>
                            )}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {row.correctCount == null ? (
                          '—'
                        ) : (
                          <ul className="space-y-0.5 whitespace-nowrap text-xs tabular-nums">
                            <li>
                              <span className="font-semibold">{row.correctCount}</span>{' '}
                              <span className={muted}>right</span>
                            </li>
                            <li>
                              <span className="font-semibold">{row.wrongCount}</span>{' '}
                              <span className={muted}>wrong</span>
                            </li>
                            <li>
                              <span className="font-semibold">{row.unansweredCount}</span>{' '}
                              <span className={muted}>unanswered</span>
                            </li>
                          </ul>
                        )}
                      </td>
                      <td>
                        {row.isPublished === null ? (
                          '—'
                        ) : (
                          <StatusBadge status={row.isPublished ? 'published' : 'unpublished'} />
                        )}
                        {row.gradedAt && (
                          <div className={cn(muted, small, 'mt-1.5 whitespace-nowrap')}>
                            Graded {formatDateTime(row.gradedAt)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <Pagination
        page={page}
        totalPages={meta?.totalPages}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        onChange={setPage}
      />

      <ConfirmDialog
        open={confirmPublish}
        title="Publish results to students?"
        description={`This queues publishing for ${pluralize(graded, 'graded result')}. Students will see their scores in the exam app once the worker finishes.`}
        confirmLabel="Publish results"
        busy={publish.isPending}
        onConfirm={runPublish}
        onCancel={() => setConfirmPublish(false)}
      />
    </div>
  );
}

function AnalyticsStrip({ analytics }) {
  const attempts = analytics.attempts ?? {};
  const results = analytics.results ?? {};

  const tiles = [
    { label: 'Attempts', value: attempts.total ?? 0 },
    { label: 'In progress', value: attempts.inProgress ?? 0 },
    { label: 'Submitted', value: attempts.submitted ?? 0 },
    { label: 'Graded', value: results.graded ?? 0 },
    { label: 'Avg %', value: `${results.averagePercent ?? 0}%` },
    { label: 'Published', value: results.published ?? 0 },
  ];

  return (
    <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-md border border-border bg-surface px-3 py-2.5">
          <dt className={cn(muted, small)}>{tile.label}</dt>
          <dd className="mt-0.5 text-lg font-[650] tabular-nums">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}
