import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useToast } from '../../components/useToast.js';
import { formatRelativeDay, initials } from '../../lib/format.js';
import {
  avatar,
  cn,
  emptyInline,
  iconButton,
  muted,
  person,
  personName,
  personText,
  rowLink,
  small,
  table,
} from '../../lib/ui.js';
import { useDeleteUser } from './queries.js';

/**
 * Simple account table for students / moderators.
 * Teachers keep TeacherMetricsTable (authoring metrics).
 */
export function UsersTable({
  rows,
  detailBase,
  emptyLabel = 'No accounts match.',
  showBatch = false,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteUser();
  const [deleting, setDeleting] = useState(null);

  if (rows.length === 0) return <p className={emptyInline}>{emptyLabel}</p>;

  async function confirmDelete() {
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(`${deleting.fullName} moved to the recycle bin`);
    } catch (error) {
      toast.error('Could not delete the account', error.message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className={table}>
        <thead>
          <tr>
            <th scope="col">Account</th>
            {showBatch && <th scope="col">Batch</th>}
            {showBatch && <th scope="col">Classes</th>}
            <th scope="col">Status</th>
            <th scope="col">Last login</th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={rowLink}
              onClick={() => navigate(`${detailBase}/${row.id}`)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') navigate(`${detailBase}/${row.id}`);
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
              {showBatch && (
                <td>
                  {row.batch ? (
                    <span className={small}>{row.batch}</span>
                  ) : (
                    <span className={cn(muted, small)}>Unassigned</span>
                  )}
                </td>
              )}
              {showBatch && <td>{row.classes?.map(({ name }) => name).join(', ') || '—'}</td>}
              <td>
                <StatusBadge status={row.status} />
              </td>
              <td>
                <span className={cn(muted, small)}>
                  {row.lastLoginAt ? formatRelativeDay(row.lastLoginAt) : 'Never'}
                </span>
              </td>
              <td
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className={iconButton}
                  aria-label={`Delete ${row.fullName}`}
                  title="Move to recycle bin"
                  onClick={() => setDeleting(row)}
                >
                  <Trash2 size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Move to recycle bin?"
        description={
          deleting
            ? `${deleting.fullName} will be signed out and hidden from lists. You can restore the account later.`
            : ''
        }
        confirmLabel="Move to bin"
        tone="danger"
        busy={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
