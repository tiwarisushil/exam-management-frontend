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
import { MobileTableLabel } from './MobileTableLabel.jsx';

/**
 * Simple account table for students / moderators.
 * Teachers keep TeacherMetricsTable (authoring metrics).
 */
export function UsersTable({
  rows,
  detailBase,
  emptyLabel = 'No accounts match.',
  showBatch = false,
  mobileCards = false,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteUser();
  const [deleting, setDeleting] = useState(null);

  if (rows.length === 0) return <p className={emptyInline}>{emptyLabel}</p>;

  async function confirmDelete() {
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(`${deleting.fullName} permanently deleted`);
    } catch (error) {
      toast.error('Could not delete the account', error.message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className={mobileCards ? 'min-w-0 md:overflow-x-auto' : 'overflow-x-auto'}>
      <table
        role="table"
        className={cn(
          table,
          mobileCards && 'max-md:block max-md:min-w-0! max-md:[&_td]:border-0! max-md:[&_td]:p-0!',
        )}
      >
        <thead role="rowgroup" className={mobileCards ? 'max-md:sr-only' : undefined}>
          <tr role="row">
            <th scope="col" role="columnheader">
              Account
            </th>
            {showBatch && (
              <th scope="col" role="columnheader">
                Batch
              </th>
            )}
            {showBatch && (
              <th scope="col" role="columnheader">
                Classes
              </th>
            )}
            <th scope="col" role="columnheader">
              Status
            </th>
            <th scope="col" role="columnheader">
              Last login
            </th>
            <th scope="col" role="columnheader">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className={mobileCards ? 'max-md:block max-md:divide-y max-md:divide-border' : undefined}
        >
          {rows.map((row) => (
            <tr
              key={row.id}
              role="row"
              className={cn(
                rowLink,
                mobileCards &&
                  'max-md:relative max-md:grid max-md:grid-cols-2 max-md:gap-3 max-md:p-3',
              )}
              onClick={() => navigate(`${detailBase}/${row.id}`)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') navigate(`${detailBase}/${row.id}`);
              }}
              tabIndex={0}
            >
              <td role="cell" className={mobileCards ? 'max-md:col-span-2' : undefined}>
                <span className={cn(person, mobileCards && 'max-md:pr-11')}>
                  <span className={avatar.sm} aria-hidden="true">
                    {initials(row.fullName)}
                  </span>
                  <span className={personText}>
                    <span
                      className={cn(
                        personName,
                        mobileCards && 'max-md:whitespace-normal max-md:wrap-anywhere',
                      )}
                    >
                      {row.fullName}
                    </span>
                    <span className={cn(muted, small, mobileCards && 'max-md:wrap-anywhere')}>
                      {row.email}
                    </span>
                  </span>
                </span>
              </td>
              {showBatch && (
                <td role="cell" className={mobileCards ? 'max-md:wrap-anywhere' : undefined}>
                  {mobileCards && <MobileTableLabel>Batch</MobileTableLabel>}
                  {row.batch ? (
                    <span className={small}>{row.batch}</span>
                  ) : (
                    <span className={cn(muted, small)}>Unassigned</span>
                  )}
                </td>
              )}
              {showBatch && (
                <td role="cell" className={mobileCards ? 'max-md:wrap-anywhere' : undefined}>
                  {mobileCards && <MobileTableLabel>Classes</MobileTableLabel>}
                  {row.classes?.map(({ name }) => name).join(', ') || '—'}
                </td>
              )}
              <td role="cell">
                {mobileCards && <MobileTableLabel>Status</MobileTableLabel>}
                <StatusBadge status={row.status} />
              </td>
              <td role="cell">
                {mobileCards && <MobileTableLabel>Last login</MobileTableLabel>}
                <span className={cn(muted, small)}>
                  {row.lastLoginAt ? formatRelativeDay(row.lastLoginAt) : 'Never'}
                </span>
              </td>
              <td
                role="cell"
                className={mobileCards ? 'max-md:absolute max-md:top-2 max-md:right-2' : undefined}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className={cn(iconButton, mobileCards && 'max-md:size-11')}
                  aria-label={`Delete ${row.fullName}`}
                  title="Delete permanently"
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
        title="Permanently delete account?"
        description={
          deleting
            ? `${deleting.fullName} will be signed out and their account permanently deleted. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete permanently"
        tone="danger"
        busy={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
