import {
  BarChart3,
  Bell,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  GraduationCap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, matchPath, NavLink, Outlet, useLocation } from 'react-router';

import { useAuth } from '../auth/AuthContext.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { isIndividual } from '../config/organisation.js';
import { ROLE_LABELS } from '../config/brand.js';
import { useUnreadNotificationCount } from '../features/notifications/queries.js';
import { initials } from '../lib/format.js';
import { avatar, cn, iconButton } from '../lib/ui.js';
import { Breadcrumbs } from './Breadcrumbs.jsx';
import { BrandMark } from './BrandMark.jsx';

const COLLAPSE_KEY = 'ems.student-sidebar.collapsed';

const NAV_ICON_PROPS = { size: 20, strokeWidth: 1.75 };

const SECTIONS = [
  {
    items: [{ to: '/exam', label: 'Home', icon: LayoutDashboard, end: true }],
  },
  {
    title: 'Your work',
    items: [
      { to: '/exam/exams', label: 'My papers', icon: ClipboardList },
      { to: '/exam/catalog', label: isIndividual ? 'Mock catalog' : 'Practice & apply', icon: Search },
      ...(isIndividual ? [
        { to: '/exam/academic-profile', label: 'Academic profile', icon: GraduationCap },
      ] : []),
      { to: '/exam/results', label: 'Results', icon: BarChart3 },
      { to: '/exam/notifications', label: 'Notifications', icon: Bell, badgeKey: 'notifications' },
    ],
  },
];

/** Matches AppShell chrome: collapsible sidebar + unpadded main (pages use `page`). */
export function StudentShell() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeAttempt = matchPath('/exam/attempts/:attemptId', location.pathname);
  const focusMode = location.pathname.includes('/exam/attempts/');

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  if (focusMode) {
    return (
      <div className="student-exam-shell flex min-h-screen flex-col bg-bg">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          <BrandMark to="/exam" role={isIndividual ? ROLE_LABELS.individual : ROLE_LABELS.student} />
        </header>
        <main className="min-w-0 flex-1">
          <Breadcrumbs area="learner" workspace interactive={!activeAttempt} />
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid min-h-screen transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none max-[860px]:grid-cols-[minmax(0,1fr)] max-[860px]:transition-none',
        collapsed
          ? 'grid-cols-[var(--spacing-sidebar-collapsed)_minmax(0,1fr)]'
          : 'grid-cols-[var(--spacing-sidebar)_minmax(0,1fr)]',
      )}
    >
      <a
        className="absolute -top-12 left-3 z-100 rounded-sm bg-text px-3 py-2 text-white focus:top-3"
        href="#main"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-20 hidden h-14 items-center gap-2 border-b border-border bg-surface px-3 max-[860px]:flex">
        <button
          type="button"
          className={iconButton}
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>
        <BrandMark to="/exam" />
      </header>

      <StudentSidebar
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 hidden border-0 bg-[rgba(20,26,24,0.35)] max-[860px]:block"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <main id="main" className="min-w-0 outline-none" tabIndex={-1}>
        <Breadcrumbs area="learner" workspace />
        <Outlet />
      </main>
    </div>
  );
}

function StudentSidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }) {
  const { user, logout } = useAuth();
  const unread = useUnreadNotificationCount();
  const badges = { notifications: unread.data ?? 0 };
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const roleLabel = ROLE_LABELS[user?.role] ?? user?.role;

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
  }

  return (
    <aside
      className={cn(
        'group/sidebar relative sticky top-0 z-10 flex h-screen flex-col overflow-visible border-r border-border bg-surface transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        collapsed ? 'px-2 py-3' : 'gap-3.5 px-3 pt-[18px] pb-3',
        'max-[860px]:fixed max-[860px]:inset-y-0 max-[860px]:left-0 max-[860px]:z-40 max-[860px]:w-[min(300px,86vw)] max-[860px]:gap-3.5 max-[860px]:overflow-hidden max-[860px]:px-3 max-[860px]:pt-[18px] max-[860px]:pb-3 max-[860px]:shadow-lg max-[860px]:transition-transform max-[860px]:duration-[220ms] max-[860px]:ease-[cubic-bezier(0.22,1,0.36,1)] max-[860px]:motion-reduce:transition-none',
        !mobileOpen && 'max-[860px]:-translate-x-full',
      )}
      aria-label="Primary navigation"
    >
      <button
        type="button"
        className={cn(
          'absolute top-5 -right-3 z-20 hidden size-7 items-center justify-center rounded-full border border-border bg-surface text-text-muted shadow-sm',
          'hover:bg-surface-muted hover:text-text',
          'focus-visible:outline-none focus-visible:shadow-focus',
          'max-[860px]:hidden min-[861px]:inline-flex',
        )}
        onClick={onToggleCollapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? (
          <PanelLeftOpen size={14} strokeWidth={2} />
        ) : (
          <PanelLeftClose size={14} strokeWidth={2} />
        )}
      </button>

      <div className="flex min-h-10 shrink-0 items-center justify-center">
        <BrandMark
          to="/exam"
          role={collapsed || isIndividual ? undefined : roleLabel}
          compact={collapsed}
        />
      </div>

      <nav
        className={cn(
          'scrollbar-sidebar flex min-h-0 flex-1 flex-col overflow-y-scroll',
          collapsed ? 'min-[861px]:items-center min-[861px]:py-4' : 'gap-3.5 pr-0 pl-1',
        )}
      >
        {collapsed ? (
          <ul className="hidden flex-col items-center gap-1 min-[861px]:flex">
            {SECTIONS.flatMap((section) =>
              section.items.map(({ to, label, icon: Icon, end, badgeKey }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    title={label}
                    className={({ isActive }) =>
                      cn(
                        'relative flex size-10 items-center justify-center rounded-md transition-colors duration-150 [&_svg]:shrink-0',
                        isActive
                          ? 'bg-primary-soft text-primary-ink shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-primary)_28%,transparent)] [&_svg]:text-primary-ink'
                          : 'text-text-muted hover:bg-surface-muted hover:text-text',
                      )
                    }
                  >
                    <Icon {...NAV_ICON_PROPS} aria-hidden="true" />
                    <span className="sr-only">{label}</span>
                    <NavBadge count={badgeKey ? badges[badgeKey] : 0} compact />
                  </NavLink>
                </li>
              )),
            )}
          </ul>
        ) : null}

        <div className={cn(collapsed && 'min-[861px]:hidden')}>
          {SECTIONS.map((section, index) => (
            <div key={section.title ?? index} className={cn(index > 0 && 'mt-3.5')}>
              {section.title && (
                <p className="px-2.5 pb-1 text-xs font-semibold text-text-muted">{section.title}</p>
              )}
                <ul>
                {section.items.map(({ to, label, icon: Icon, end, badgeKey }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={end}
                      className={({ isActive }) =>
                        cn(
                          'flex h-9 items-center gap-2.5 rounded-md px-2.5 font-medium whitespace-nowrap transition-colors duration-150 [&_svg]:shrink-0',
                          isActive
                            ? 'bg-primary-soft font-semibold text-primary-ink shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-primary)_28%,transparent)] [&_svg]:text-primary-ink'
                            : 'text-text hover:bg-surface-muted [&_svg]:text-text-muted hover:[&_svg]:text-text',
                        )
                      }
                    >
                      <Icon {...NAV_ICON_PROPS} aria-hidden="true" />
                      <span className="flex-1">{label}</span>
                      <NavBadge count={badgeKey ? badges[badgeKey] : 0} />
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <div
        className={cn(
          'mt-auto shrink-0 border-t border-border',
          collapsed
            ? 'flex flex-col items-center gap-1 pt-2.5 min-[861px]:pt-3'
            : 'flex items-center gap-1.5 pt-3',
        )}
      >
        <Link
          to="/exam/profile"
          className={cn(
            'rounded-md transition-colors duration-150 hover:bg-surface-muted',
            collapsed
              ? 'flex size-10 items-center justify-center'
              : 'flex min-w-0 flex-1 items-center gap-2.5 p-1',
          )}
          title={collapsed ? user?.fullName : undefined}
        >
          <span
            className={cn(
              avatar.sm,
              'shrink-0',
              collapsed && 'min-[861px]:size-9 min-[861px]:rounded-md min-[861px]:text-[11px]',
            )}
            aria-hidden="true"
          >
            {initials(user?.fullName)}
          </span>
          <span
            className={cn(
              'min-w-0 flex-col',
              collapsed ? 'hidden' : 'flex',
            )}
          >
            <span className="truncate text-[13px] font-semibold text-text">{user?.fullName}</span>
            <span className="truncate text-[11.5px] text-text-muted">
              {user?.batch ? `Batch ${user.batch}` : roleLabel}
            </span>
          </span>
        </Link>

        <button
          type="button"
          className={cn(
            iconButton,
            collapsed && 'min-[861px]:size-10',
          )}
          onClick={() => setConfirmLogout(true)}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={18} strokeWidth={1.75} />
        </button>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Sign out?"
        description="You can sign back in any time before or during an exam window."
        confirmLabel="Sign out"
        busy={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => {
          if (!loggingOut) setConfirmLogout(false);
          onCloseMobile?.();
        }}
      />
    </aside>
  );
}

function NavBadge({ count = 0, compact = false }) {
  if (!count) return null;
  const label = count > 9 ? '9+' : String(count);
  if (compact) {
    return (
      <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-accent" aria-hidden="true" />
    );
  }
  return (
    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-on-accent tabular-nums">
      {label}
    </span>
  );
}
