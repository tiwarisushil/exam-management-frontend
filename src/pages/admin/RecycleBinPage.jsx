import { readPageSize } from '../../lib/pagination.js';
import { RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { DateRangeFilter } from '../../components/DateRangeFilter.jsx';
import { applyDateRange, DATE_OPTIONS, readDateRange } from '../../lib/date-range.js';

import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { useToast } from '../../components/useToast.js';
import {
  BIN_TABS,
  useBinItems,
  useBinSummary,
  usePurgeBinItem,
  useRestoreBinItem,
} from '../../features/recycle-bin/queries.js';
import { formatRelativeDay } from '../../lib/format.js';
import {
  button,
  cardFlush,
  cn,
  dividedRow,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  small,
  strong,
} from '../../lib/ui.js';

/**
 * Everything that was deleted, by kind. Deleting only hides a record, so restoring one
 * brings it back exactly as it was. "Delete forever" removes it for good, and the server
 * refuses while something still needs it (it says what).
 */
export function RecycleBinPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const type = BIN_TABS.some((tab) => tab.type === params.get('type'))
    ? params.get('type')
    : BIN_TABS[0].type;
  const pageSize = readPageSize(params.get('limit'));
  const pageNumber = Math.max(1, Number(params.get('page')) || 1);
  const dates = readDateRange(params);

  const summary = useBinSummary();
  const list = useBinItems(type, { page: pageNumber, limit: pageSize, ...dates });
  const restore = useRestoreBinItem();
  const purge = usePurgeBinItem();
  const [purging, setPurging] = useState(null); // null | item

  const items = list.data?.data ?? [];
  const meta = list.data?.meta;
  const label = BIN_TABS.find((tab) => tab.type === type).label;

  function selectTab(next) {
    updatePage({ type: next === BIN_TABS[0].type ? '' : next, page: '' });
  }

  function updatePage(changes) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, String(value));
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  async function restoreItem(item) {
    try {
      await restore.mutateAsync({ type, id: item.id });
      toast.success(`${item.title} restored`);
    } catch (error) {
      toast.error('Could not restore it', error.message);
    }
  }

  async function purgeItem() {
    try {
      await purge.mutateAsync({ type, id: purging.id });
      toast.success(`${purging.title} deleted for good`);
    } catch (error) {
      toast.error('Could not delete it for good', error.message);
    } finally {
      setPurging(null);
    }
  }

  if (summary.isPending) return <FullPageState loading title="Loading the Recycle Bin" />;

  const tabs = BIN_TABS.map((tab) => ({
    value: tab.type,
    label: tab.label,
    badge: summary.data?.[tab.type] ?? 0,
  }));

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Recycle Bin</h1>
          <p className={pageSubtitle}>
            {type === 'organisation'
              ? 'Restore an organisation to return it to the directory with its previous settings and data.'
              : 'Restore deleted items or delete them for good.'}
          </p>
        </div>
      </header>

      <DateRangeFilter
        label="Filter deleted items"
        applied={dates}
        options={DATE_OPTIONS.deleted}
        onChange={(range) =>
          setParams((current) => applyDateRange(current, range), { replace: true })
        }
      >
        <Tabs tabs={tabs} value={type} onChange={selectTab} label="Kinds of Deleted Items" />
      </DateRangeFilter>

      <ErrorNotice
        error={summary.error ?? list.error}
        title="Couldn't Load the Recycle Bin"
        onRetry={list.refetch}
      />

      {!list.isPending && !list.error && items.length === 0 && (
        <div className={cn(cardFlush, 'p-2')}>
          <EmptyState
            icon={Trash2}
            title={`No Deleted ${label}${dates.dateFrom || dates.dateTo ? ' in This Date Range' : ''}`}
            description={
              dates.dateFrom || dates.dateTo
                ? undefined
                : 'Anything you delete shows up here first, so a mistake is never final.'
            }
          />
        </div>
      )}

      {items.length > 0 && (
        <section className={cn(cardFlush, 'gap-0 px-4')} aria-label={`Deleted ${label}`}>
          <ul>
            {items.map((item) => (
              <li
                key={item.id}
                className={cn(
                  dividedRow,
                  'flex items-center justify-between gap-3 py-3 max-sm:flex-wrap',
                )}
              >
                <div className="min-w-0">
                  <p className={cn(strong, 'line-clamp-2')}>{item.title}</p>
                  <p className={cn(muted, small)}>
                    {item.subtitle} · Deleted {formatRelativeDay(item.deletedAt)}
                    {item.deletedBy ? ` by ${item.deletedBy.fullName}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    className={button('secondary', 'sm')}
                    onClick={() => restoreItem(item)}
                    disabled={restore.isPending || list.isPlaceholderData}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    Restore
                  </button>
                  {item.type !== 'organisation' && !list.isPlaceholderData && (
                    <button
                      type="button"
                      className={button('dangerText', 'sm')}
                      onClick={() => setPurging(item)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Delete forever
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {meta && (
        <Pagination
          page={pageNumber}
          pageSize={pageSize}
          onPageSizeChange={(limit) => updatePage({ limit, page: '' })}
          totalPages={meta.totalPages}
          onChange={(next) => updatePage({ page: next, limit: pageSize })}
        />
      )}

      <ConfirmDialog
        open={purging !== null}
        title="Delete It for Good?"
        description={`"${purging?.title ?? ''}" will be removed permanently and cannot be restored. If something still needs it, it will not be deleted and you will be told why.`}
        confirmLabel="Delete forever"
        tone="danger"
        busy={purge.isPending}
        onConfirm={purgeItem}
        onCancel={() => setPurging(null)}
      />
    </div>
  );
}
