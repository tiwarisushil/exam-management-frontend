import { useLocalPagination } from '../../lib/pagination.js';
import { Pagination } from '../../components/Pagination.jsx';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useToast } from '../../components/useToast.js';
import { initials } from '../../lib/format.js';
import {
  avatar,
  badge,
  cn,
  codeChip,
  emptyInline,
  iconButton,
  muted,
  num,
  person,
  personName,
  personText,
  rowLink,
  small,
  strong,
  table,
  tone,
  toneSolid,
} from '../../lib/ui.js';
import { useDeleteUser } from './queries.js';
import { TYPE_META, TYPE_ORDER } from '../questions/question-model.js';

/** Rows from GET /admin/teachers. Whole rows open the teacher's admin page. */
export function TeacherMetricsTable({ rows, compact = false }) {
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteUser();
  const [deleting, setDeleting] = useState(null); // null | teacher row

  const pagination = useLocalPagination(rows, undefined);

  if (rows.length === 0) return <p className={emptyInline}>No teachers match.</p>;

  async function confirmDelete() {
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(`${deleting.fullName} moved to the recycle bin`);
    } catch (error) {
      toast.error('Could not delete the teacher', error.message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className={cn('overflow-x-auto', compact && '-mx-5 -mb-5')}>
      <table className={table}>
        <thead>
          <tr>
            <th scope="col">Teacher</th>
            <th scope="col">Subjects and classes</th>
            <th scope="col" className={num}>
              Questions
            </th>
            {!compact && <th scope="col">By type</th>}
            <th scope="col" className={num}>
              Last 30 days
            </th>
            {!compact && <th scope="col">Status</th>}
            {!compact && (
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {(compact ? pagination.rows : rows).map((row) => (
            <tr
              key={row.id}
              className={rowLink}
              onClick={() => navigate(`/admin/teachers/${row.id}`)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') navigate(`/admin/teachers/${row.id}`);
              }}
              tabIndex={0}
            >
              <td>
                <span className={person}>
                  <span className={avatar.sm} aria-hidden="true">
                    {initials(row.fullName)}
                  </span>
                  <span className={personText}>
                    <span className={personName}>{row.fullName}</span>
                    <span className={cn(muted, small)}>{row.email}</span>
                  </span>
                </span>
              </td>
              <td>
                {row.subjects.length === 0 ? (
                  <span className={cn(badge, tone.amber)}>None assigned</span>
                ) : (
                  <span className="flex flex-wrap gap-1 [&+&]:mt-1">
                    {row.subjects.map((subject) => (
                      <span
                        key={subject.id}
                        className={cn(
                          codeChip,
                          subject.isActive
                            ? tone.blue
                            : 'bg-surface-muted text-text-subtle line-through',
                        )}
                      >
                        {subject.code}
                      </span>
                    ))}
                  </span>
                )}
                {row.classes?.length > 0 && (
                  <span className="flex flex-wrap gap-1 [&+&]:mt-1">
                    {row.classes.map((item) => (
                      <span key={item.id} className={cn(codeChip, tone.violet)}>
                        {item.code}
                      </span>
                    ))}
                  </span>
                )}
              </td>
              <td className={num}>
                <span className={strong}>{row.questions.active}</span>
                {row.questions.total !== row.questions.active && (
                  <span className={cn(muted, small)}> / {row.questions.total}</span>
                )}
              </td>
              {!compact && (
                <td>
                  <MiniTypeBar byType={row.questions.byType} total={row.questions.total} />
                </td>
              )}
              <td className={num}>{row.questions.last30Days}</td>
              {!compact && (
                <td>
                  <StatusBadge status={row.status} />
                </td>
              )}
              {!compact && (
                <td>
                  <button
                    type="button"
                    className={cn(iconButton, 'hover:not-disabled:text-danger')}
                    onClick={(event) => {
                      // Keep the row's click (open the teacher) from firing too.
                      event.stopPropagation();
                      setDeleting(row);
                    }}
                    onKeyDown={(event) => event.stopPropagation()}
                    aria-label={`Delete ${row.fullName}`}
                    title="Move to recycle bin"
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {compact && <Pagination {...pagination.controls} />}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.fullName ?? 'teacher'}?`}
        description="They are signed out and the account moves to the recycle bin. Their questions and exams stay where they are, and restoring the account brings it all back."
        confirmLabel="Move to recycle bin"
        tone="danger"
        busy={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

function MiniTypeBar({ byType, total }) {
  if (!total) return <span className={cn(muted, small)}>—</span>;

  const title = TYPE_ORDER.map((type) => `${TYPE_META[type].label}: ${byType[type] ?? 0}`).join(
    ', ',
  );

  return (
    <span
      className="flex h-2 w-24 gap-px overflow-hidden rounded-full bg-surface-muted"
      title={title}
      role="img"
      aria-label={title}
    >
      {TYPE_ORDER.map((type) =>
        byType[type] ? (
          <span
            key={type}
            className={toneSolid[TYPE_META[type].tone]}
            style={{ width: `${(byType[type] / total) * 100}%` }}
          />
        ) : null,
      )}
    </span>
  );
}
