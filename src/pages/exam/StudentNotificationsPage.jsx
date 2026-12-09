import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../../features/notifications/queries.js';
import { formatDateTime } from '../../lib/format.js';
import {
  button,
  card,
  cn,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  small,
} from '../../lib/ui.js';

export function StudentNotificationsPage() {
  const list = useNotifications({ limit: 50 });
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const items = list.data?.items ?? [];
  const unreadCount = list.data?.unreadCount ?? 0;

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Notifications</h1>
          <p className={pageSubtitle}>Published exam results show up here.</p>
        </div>
        {unreadCount > 0 ? (
          <button
            type="button"
            className={button('secondary', 'sm')}
            disabled={markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            <CheckCheck size={16} aria-hidden="true" />
            Mark all read
          </button>
        ) : null}
      </header>

      <ErrorNotice error={list.error} title="Couldn't load notifications" onRetry={list.refetch} />

      {list.isPending ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} label="Loading notifications" />
        </div>
      ) : items.length === 0 ? (
        <div className={card}>
          <EmptyState
            icon={Bell}
            title="No notifications yet"
            description="When staff publish exam results, you will see it here."
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const unread = !item.readAt;
            const inner = (
              <>
                <div className="min-w-0 flex-1">
                  <p className={cn('font-semibold', unread && 'text-text')}>{item.title}</p>
                  <p className={cn(muted, small, 'mt-1')}>{item.body}</p>
                  <p className={cn(muted, 'mt-2 text-[12px]')}>{formatDateTime(item.createdAt)}</p>
                </div>
                {unread ? (
                  <span
                    className="mt-1 size-2 shrink-0 rounded-full bg-accent"
                    aria-label="Unread"
                  />
                ) : null}
              </>
            );

            return (
              <li key={item.id}>
                {item.link ? (
                  <Link
                    to={item.link}
                    className={cn(
                      card,
                      'flex-row items-start gap-3 py-3.5 transition-colors hover:border-border-hover',
                      unread && 'border-primary-soft-border bg-primary-soft/30',
                    )}
                    onClick={() => {
                      if (unread) markRead.mutate(item.id);
                    }}
                  >
                    {inner}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={cn(
                      card,
                      'w-full flex-row items-start gap-3 py-3.5 text-left',
                      unread && 'border-primary-soft-border bg-primary-soft/30',
                    )}
                    onClick={() => {
                      if (unread) markRead.mutate(item.id);
                    }}
                  >
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
