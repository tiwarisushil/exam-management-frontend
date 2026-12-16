import {
  BarChart3,
  BookCopy,
  BookOpen,
  ClipboardList,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  Library,
  Layers3,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ContactRound,
  Shield,
  Settings2,
  Tags,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';

import { PERMISSIONS, useAuth } from '../auth/useAuth.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { ROLE_LABELS } from '../config/brand.js';
import { isPlatform } from '../config/organisation.js';
import { initials } from '../lib/format.js';
import { activeNavLink, avatar, button, cn, iconButton } from '../lib/ui.js';
import { NavigationIcon } from './NavigationIcon.jsx';
import { BrandMark } from './BrandMark.jsx';

/** Fade/clip labels during desktop collapse instead of display:none snaps. */
const SIDEBAR_LABEL =
  'overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none';

/** Items declare the permission (or role) they need; sections with no visible items disappear. */
const SECTIONS = [
  {
    items: [
      {
        to: '/admin',
        label: 'Overview',
        icon: LayoutDashboard,
        permission: PERMISSIONS.REPORT_VIEW,
        end: true,
        includeSubpath: '/admin/overview/',
      },
      {
        to: '/dashboard',
        label: 'Overview',
        icon: LayoutDashboard,
        roles: ['teacher', 'moderator'],
      },
      {
        to: '/analytics',
        label: 'Analytics',
        icon: BarChart3,
        roles: ['admin', 'teacher'],
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        to: '/admin/batches',
        color: 'violet',
        label: 'Batches',
        icon: Layers3,
        permission: PERMISSIONS.USER_MANAGE,
      },
      {
        to: '/admin/boards',
        color: 'amber',
        label: 'Boards',
        icon: Landmark,
        permission: PERMISSIONS.BOARD_MANAGE,
      },
      {
        to: '/admin/classes',
        color: 'violet',
        label: isPlatform ? 'Class/Course' : 'Classes/Courses',
        icon: GraduationCap,
        permission: PERMISSIONS.CLASS_MANAGE,
      },
      {
        to: '/admin/moderators',
        color: 'amber',
        label: 'Moderators',
        icon: Shield,
        permission: PERMISSIONS.USER_MANAGE,
      },
      {
        to: '/admin/students',
        color: 'green',
        label: 'Students',
        icon: ContactRound,
        permission: PERMISSIONS.USER_MANAGE,
      },
      {
        to: '/admin/subjects',
        color: 'violet',
        label: 'Subjects',
        icon: BookOpen,
        permission: PERMISSIONS.SUBJECT_MANAGE,
      },
      {
        to: '/admin/teachers',
        color: 'blue',
        label: 'Teachers',
        icon: Users,
        permission: PERMISSIONS.USER_MANAGE,
      },
    ],
  },
  {
    title: 'Exams',
    items: [
      {
        to: '/exams',
        color: 'peach',
        label: 'Exams',
        icon: ClipboardList,
        permission: PERMISSIONS.EXAM_MANAGE,
      },
      {
        to: '/mock-exams',
        color: 'blue',
        label: 'Mock Exams',
        icon: BookCopy,
        permission: PERMISSIONS.MOCK_EXAM_MANAGE,
      },
    ],
  },
  {
    title: 'Library',
    items: [
      {
        to: '/question-bank',
        color: 'amber',
        label: 'Question Bank',
        icon: Library,
        permission: PERMISSIONS.QUESTION_READ,
      },
      {
        to: '/topics',
        color: 'amber',
        label: 'Topics',
        icon: Tags,
        permission: PERMISSIONS.TOPIC_READ,
      },
    ],
  },
  {
    title: 'Account',
    items: [
      {
        to: '/admin/organisation',
        label: 'Organisation Settings',
        icon: Settings2,
        role: 'admin',
      },
      {
        to: '/admin/recycle-bin',
        label: 'Recycle Bin',
        icon: Trash2,
        permission: PERMISSIONS.RECYCLE_BIN_MANAGE,
      },
    ],
  },
];

const CREATE_ACTIONS = [
  { to: '/exams/new', label: 'Exam', icon: ClipboardList, permission: PERMISSIONS.EXAM_MANAGE },
  {
    to: '/mock-exams/new',
    label: 'Mock Exam',
    icon: GraduationCap,
    permission: PERMISSIONS.MOCK_EXAM_MANAGE,
  },
  {
    to: '/question-bank/new',
    label: 'Question',
    icon: Library,
    permission: PERMISSIONS.QUESTION_WRITE,
  },
  {
    to: '/topics',
    label: 'Topic',
    icon: Tags,
    permission: PERMISSIONS.TOPIC_MANAGE,
  },
  {
    to: '/admin/teachers?create=1',
    label: 'Teacher',
    icon: Users,
    permission: PERMISSIONS.USER_MANAGE,
  },
  {
    to: '/admin/subjects',
    label: 'Subject',
    icon: BookOpen,
    permission: PERMISSIONS.SUBJECT_MANAGE,
  },
];

const NAV_ICON_PROPS = { size: 20, strokeWidth: 1.75 };

export function Sidebar({ collapsed, onToggleCollapsed, mobileOpen }) {
  const { pathname } = useLocation();
  const { user, can, logout } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const roleLabel = user.role === 'admin' ? null : (ROLE_LABELS[user.role] ?? user.role);

  const visible = (item) => {
    if (item.roles) return item.roles.includes(user.role);
    if (item.role) return user.role === item.role;
    return !item.permission || can(item.permission);
  };
  const sections = SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(visible),
  })).filter((section) => section.items.length > 0);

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
          'absolute top-5 -right-3 z-20 hidden size-7 items-center justify-center border border-border bg-surface text-text-muted shadow-sm',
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
        <BrandMark role={collapsed ? undefined : roleLabel} compact={collapsed} />
      </div>

      <nav
        className={cn(
          'scrollbar-sidebar flex min-h-0 flex-1 flex-col overflow-y-scroll',
          collapsed ? 'min-[861px]:items-center min-[861px]:py-4' : 'gap-3.5 pr-0 pl-1',
        )}
      >
        {/* Collapsed: one continuous icon rail. Expanded: titled sections. */}
        {collapsed ? (
          <ul className="hidden flex-col items-center gap-1 min-[861px]:flex">
            {sections.flatMap((section) =>
              section.items.map(({ to, label, icon: Icon, color, end, includeSubpath }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    title={label}
                    className={({ isActive }) =>
                      cn(
                        'flex size-10 items-center justify-center transition-colors duration-150 [&_svg]:shrink-0',
                        isActive || (includeSubpath && pathname.startsWith(includeSubpath))
                          ? activeNavLink
                          : 'text-text-muted hover:bg-surface-muted hover:text-text',
                      )
                    }
                  >
                    <NavigationIcon icon={Icon} color={color} />
                    <span className="sr-only">{label}</span>
                  </NavLink>
                </li>
              )),
            )}
          </ul>
        ) : null}

        <div className={cn(collapsed && 'min-[861px]:hidden')}>
          {sections.map((section, index) => (
            <div key={section.title ?? index} className={cn(index > 0 && 'mt-3.5')}>
              {section.title && (
                <p className="px-2.5 pb-1 text-xs font-semibold text-text-muted">{section.title}</p>
              )}
              <ul>
                {section.items.map(({ to, label, icon: Icon, color, end, includeSubpath }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={end}
                      className={({ isActive }) =>
                        cn(
                          'flex h-9 items-center gap-2.5 px-2.5 font-medium whitespace-nowrap transition-colors duration-150 [&_svg]:shrink-0',
                          isActive || (includeSubpath && pathname.startsWith(includeSubpath))
                            ? activeNavLink
                            : 'text-text hover:bg-surface-muted',
                        )
                      }
                    >
                      <NavigationIcon icon={Icon} color={color} />
                      <span>{label}</span>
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
          to="/profile"
          className={cn(
            'transition-colors duration-150 hover:bg-surface-muted',
            collapsed
              ? 'flex size-10 items-center justify-center'
              : 'flex min-w-0 flex-1 items-center gap-2.5 p-1',
          )}
          title={collapsed ? user.fullName : undefined}
        >
          <span
            className={cn(
              avatar.sm,
              'shrink-0',
              collapsed && 'min-[861px]:size-9 min-[861px]:text-[11px]',
            )}
            aria-hidden="true"
          >
            {initials(user.fullName)}
          </span>
          <span
            className={cn(
              SIDEBAR_LABEL,
              'flex min-w-0 flex-col',
              collapsed ? 'min-[861px]:max-w-0 min-[861px]:opacity-0' : 'max-w-[10rem] opacity-100',
            )}
          >
            <span className="truncate font-semibold">{user.fullName}</span>
            {roleLabel && <span className="text-xs text-text-muted">{roleLabel}</span>}
          </span>
        </Link>

        <button
          type="button"
          className={cn(iconButton, collapsed && 'min-[861px]:size-10')}
          onClick={() => setConfirmLogout(true)}
          aria-label="Log Out"
          title="Log Out"
        >
          <LogOut {...NAV_ICON_PROPS} />
        </button>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Log Out?"
        description="You will need your email and password to come back in."
        confirmLabel="Log out"
        busy={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />
    </aside>
  );
}

/** "Create" opens a short menu when the role can create more than one kind of thing. */
function CreateMenu({ actions, collapsed }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'mousedown' && ref.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className={cn(button('primary', 'lg'), 'w-full', collapsed && 'min-[861px]:px-0')}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={collapsed ? 'Create' : undefined}
      >
        <Plus size={18} aria-hidden="true" />
        <span className={collapsed ? 'min-[861px]:hidden' : undefined}>Create</span>
      </button>
      {open && (
        <ul
          className={cn(
            'absolute top-[calc(100%+8px)] left-0 z-15 border border-border bg-surface p-1.5 shadow-lg',
            collapsed ? 'w-[180px]' : 'right-0',
          )}
          role="menu"
        >
          {actions.map(({ to, label, icon: Icon }) => (
            <li key={to} role="none">
              <Link
                to={to}
                className="flex h-9 items-center gap-2.5 px-2.5 font-medium hover:bg-primary-soft hover:text-primary-ink"
                role="menuitem"
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
