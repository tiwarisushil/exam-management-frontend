import { useLocalPagination } from '../../lib/pagination.js';
import { Pagination } from '../../components/Pagination.jsx';
import { Users } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateTime, initials } from '../../lib/format.js';
import {
  avatar,
  card,
  cn,
  linkQuiet,
  muted,
  num,
  person,
  personName,
  personText,
  sectionTitle,
  small,
  strong,
  table,
} from '../../lib/ui.js';
import { useExamParticipation } from './queries.js';

export function ParticipationPanel({ exam }) {
  const participation = useExamParticipation(exam.id, {
    enabled: exam.status !== 'draft',
  });
  const items = participation.data?.items ?? [];
  const summary = participation.data?.summary;

  const pagination = useLocalPagination(items, exam.id);

  return (
    <section className="flex flex-col gap-3" aria-labelledby="participation-heading">
      <div className={card}>
        <h2 id="participation-heading" className={sectionTitle}>
          <Users size={18} aria-hidden="true" />
          Participation history
        </h2>
        <p className={cn(muted, small, 'mt-1')}>
          Students who started this exam, with live attempt status and scores after grading.
        </p>

        {summary && summary.participants > 0 && (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Participants" value={summary.participants} />
            <Stat label="In progress" value={summary.inProgress} />
            <Stat label="Submitted" value={summary.submitted} />
            <Stat label="Graded" value={summary.graded} />
            <Stat label="Avg %" value={`${summary.averagePercent}%`} />
            <Stat
              label="High / low %"
              value={`${summary.highestPercent} / ${summary.lowestPercent}`}
            />
          </dl>
        )}
      </div>

      <ErrorNotice
        error={participation.error}
        title="Couldn't load participation"
        onRetry={participation.refetch}
      />

      {participation.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner size={24} label="Loading participation" />
        </div>
      ) : items.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={Users}
            title="No participants yet"
            description="When assigned students start this exam, they appear here with status and scores."
          />
        </div>
      ) : (
        <div className={card}>
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Batch</th>
                  <th scope="col">Status</th>
                  <th scope="col" className={num}>
                    Score
                  </th>
                  <th scope="col" className={num}>
                    %
                  </th>
                  <th scope="col">Started</th>
                  <th scope="col">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {pagination.rows.map((row) => (
                  <tr key={row.attemptId}>
                    <td>
                      <span className={person}>
                        <span className={avatar.sm} aria-hidden="true">
                          {initials(row.student?.fullName)}
                        </span>
                        <span className={personText}>
                          {row.student?.id ? (
                            <Link
                              to={`/admin/students/${row.student.id}`}
                              className={cn(personName, linkQuiet)}
                            >
                              {row.student.fullName}
                            </Link>
                          ) : (
                            <span className={personName}>{row.student?.fullName ?? '—'}</span>
                          )}
                          <span className={cn(muted, small)}>{row.student?.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className={small}>{row.student?.batch ?? '—'}</td>
                    <td>
                      <StatusBadge status={row.status} />
                      {row.status === 'graded' && !row.isPublished ? (
                        <span className={cn(muted, small, 'block')}>Unpublished</span>
                      ) : null}
                    </td>
                    <td className={num}>
                      {row.score != null ? (
                        <span className={strong}>
                          {row.score}/{row.maxScore}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={num}>{row.percent != null ? `${row.percent}%` : '—'}</td>
                    <td className={small}>{formatDateTime(row.startAt)}</td>
                    <td className={small}>
                      {row.submittedAt ? formatDateTime(row.submittedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination {...pagination.controls} />
          </div>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-md border border-border px-3 py-2.5">
      <dt className={cn(muted, small)}>{label}</dt>
      <dd className="mt-0.5 text-lg font-[650] tabular-nums">{value}</dd>
    </div>
  );
}
