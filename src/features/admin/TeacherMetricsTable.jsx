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
import { MobileTableLabel } from './MobileTableLabel.jsx';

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
    <div className={cn('min-w-0 md:overflow-x-auto', compact && '-mx-5 -mb-5')}>
      <table
        role="table"
        className={cn(
          table,
          'max-md:block max-md:min-w-0! max-md:[&_td]:border-0! max-md:[&_td]:p-0!',
        )}
      >
        <thead role="rowgroup" className="max-md:sr-only">
          <tr role="row">
            <th scope="col" role="columnheader">
              Teacher
            </th>
            <th scope="col" role="columnheader">
              Subjects and classes
            </th>
            <th scope="col" role="columnheader" className={num}>
              Questions
            </th>
            {!compact && (
              <th scope="col" role="columnheader">
                By type
              </th>
            )}
            <th scope="col" role="columnheader" className={num}>
              Last 30 days
            </th>
            {!compact && (
              <th scope="col" role="columnheader">
                Status
              </th>
            )}
            {!compact && (
              <th scope="col" role="columnheader">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-md:block max-md:divide-y max-md:divide-border">
          {(compact ? pagination.rows : rows).map((row) => (
            <tr
              key={row.id}
              role="row"
              className={cn(
                rowLink,
                'max-md:relative max-md:grid max-md:grid-cols-2 max-md:gap-3 max-md:p-3',
              )}
              onClick={() => navigate(`/admin/teachers/${row.id}`)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') navigate(`/admin/teachers/${row.id}`);
              }}
              tabIndex={0}
            >
              <td role="cell" className="max-md:col-span-2">
                <span className={cn(person, !compact && 'max-md:pr-11')}>
                  <span className={avatar.sm} aria-hidden="true">
                    {initials(row.fullName)}
                  </span>
                  <span className={personText}>
                    <span
                      className={cn(personName, 'max-md:whitespace-normal max-md:wrap-anywhere')}
                    >
                      {row.fullName}
                    </span>
                    <span className={cn(muted, small, 'max-md:wrap-anywhere')}>{row.email}</span>
                  </span>
                </span>
              </td>
              <td role="cell" className="max-md:col-span-2">
                <MobileTableLabel>Subjects and classes</MobileTableLabel>
                {row.subjects.length === 0 ? (
                  <span className={cn(badge, tone.amber)}>None assigned</span>
                ) : (
                  <span className="flex flex-wrap gap-1 [&+&]:mt-1">
                    {row.subjects.map((subject) => (
                      <span
                        key={subject.id}
                        className={cn(
                          codeChip,
                          'max-w-full wrap-anywhere',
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
                      <span
                        key={item.id}
                        className={cn(codeChip, tone.violet, 'max-w-full wrap-anywhere')}
                      >
                        {item.code}
                      </span>
                    ))}
                  </span>
                )}
              </td>
              <td role="cell" className={cn(num, 'max-md:text-left')}>
                <MobileTableLabel>Questions</MobileTableLabel>
                <span className={strong}>{row.questions.active}</span>
                {row.questions.total !== row.questions.active && (
                  <span className={cn(muted, small)}> / {row.questions.total}</span>
                )}
              </td>
              {!compact && (
                <td role="cell" className="max-md:order-1">
                  <MobileTableLabel>By type</MobileTableLabel>
                  <MiniTypeBar byType={row.questions.byType} total={row.questions.total} />
                </td>
              )}
              <td role="cell" className={cn(num, 'max-md:text-left')}>
                <MobileTableLabel>Last 30 days</MobileTableLabel>
                {row.questions.last30Days}
              </td>
              {!compact && (
                <td role="cell" className="max-md:order-1">
                  <MobileTableLabel>Status</MobileTableLabel>
                  <StatusBadge status={row.status} />
                </td>
              )}
              {!compact && (
                <td role="cell" className="max-md:absolute max-md:top-2 max-md:right-2">
                  <button
                    type="button"
                    className={cn(iconButton, 'hover:not-disabled:text-danger max-md:size-11')}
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
      className="flex h-2 w-24 max-w-full gap-px overflow-hidden bg-surface-muted"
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
