import { ChevronDown, LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { matchPath, NavLink, useLocation } from 'react-router';

import { cn, iconButton } from '../lib/ui.js';
import { BrandMark } from './BrandMark.jsx';

import { PLATFORM_NAVIGATION } from '../config/platform-navigation.js';

const navLink =
  'flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left font-medium transition-colors [&_svg]:shrink-0';
const compactLink = 'min-[861px]:size-10 min-[861px]:justify-center min-[861px]:px-0';
const activeLink =
  'bg-primary-soft font-semibold text-primary-ink shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-primary)_28%,transparent)]';
const inactiveLink = 'text-text hover:bg-surface-muted [&_svg]:text-text-muted';
const compactLabel = 'min-[861px]:sr-only';

function PlatformNavLink({ item, collapsed, onClick, nested = false }) {
  const { to, label, icon: Icon } = item;
  return (
    <NavLink
      to={to}
      end={to === '/'}
      title={collapsed ? label : undefined}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          navLink,
          nested && 'text-[13px]',
          collapsed && compactLink,
          isActive ? activeLink : inactiveLink,
        )
      }
    >
      <Icon size={nested ? 16 : 20} strokeWidth={1.75} aria-hidden="true" />
      <span className={collapsed ? compactLabel : undefined}>{label}</span>
    </NavLink>
  );
}

function PlatformNavGroup({ item, collapsed, onClick }) {
  const { to, label, icon: Icon, children } = item;
  const { pathname } = useLocation();
  const containsCurrentPage = children.some(({ to: childPath }) =>
    matchPath({ path: childPath, end: false }, pathname),
  );
  const [open, setOpen] = useState(containsCurrentPage || pathname === to);

  useEffect(() => {
    if (containsCurrentPage || pathname === to) setOpen(true);
  }, [containsCurrentPage, pathname, to]);

  return (
    <>
      <button
        type="button"
        className={cn(
          navLink,
          collapsed && compactLink,
          containsCurrentPage ? 'font-semibold text-primary-ink' : inactiveLink,
          containsCurrentPage && !open && activeLink,
        )}
        title={collapsed ? label : undefined}
        aria-expanded={open}
        aria-controls="platform-curriculum-links"
        onClick={() => setOpen((expanded) => !expanded)}
      >
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
        <span className={cn('flex-1', collapsed && compactLabel)}>{label}</span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={cn(
            'transition-transform motion-reduce:transition-none',
            open && 'rotate-180',
            collapsed && 'min-[861px]:hidden',
          )}
        />
      </button>
      <ul
        id="platform-curriculum-links"
        hidden={!open}
        className={cn(
          open && 'grid',
          'mt-1 ml-4 gap-0.5 border-l border-border pl-2',
          collapsed &&
            'min-[861px]:ml-0 min-[861px]:justify-items-center min-[861px]:border-0 min-[861px]:pl-0',
        )}
      >
        {children.map((child) => (
          <li key={child.to}>
            <PlatformNavLink item={child} collapsed={collapsed} onClick={onClick} nested />
          </li>
        ))}
      </ul>
    </>
  );
}

export function PlatformSidebar({
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
  busy,
  onSignOut,
}) {
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  return (
    <aside
      id="platform-sidebar"
      className={cn(
        'sticky top-0 z-10 flex h-svh flex-col gap-3.5 border-r border-border bg-surface px-3 pt-[18px] pb-3',
        collapsed && 'min-[861px]:px-2 min-[861px]:py-3',
        'max-[860px]:fixed max-[860px]:inset-y-0 max-[860px]:left-0 max-[860px]:z-40 max-[860px]:w-[min(300px,86vw)] max-[860px]:shadow-lg',
        !mobileOpen && 'max-[860px]:invisible max-[860px]:-translate-x-full',
        'max-[860px]:transition-[transform,visibility] max-[860px]:duration-220 motion-reduce:transition-none',
      )}
    >
      <button
        type="button"
        className="absolute top-5 -right-3 hidden size-7 items-center justify-center rounded-full border border-border bg-surface text-text-muted shadow-sm hover:bg-surface-muted focus-visible:shadow-focus min-[861px]:inline-flex"
        onClick={onToggleCollapsed}
        aria-label={toggleLabel}
        title={toggleLabel}
      >
        <ToggleIcon size={14} aria-hidden="true" />
      </button>
      <div className="flex min-h-10 items-center justify-center gap-3">
        <span className="max-[860px]:hidden">
          <BrandMark compact={collapsed} />
        </span>
        <span className="min-[861px]:hidden">
          <BrandMark />
        </span>
        <button
          type="button"
          className={cn(iconButton, 'ml-auto min-[861px]:hidden')}
          onClick={onCloseMobile}
          aria-label="Close sidebar"
        >
          <X size={18} />
        </button>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto" aria-label="Platform navigation">
        <ul className={cn('grid gap-1', collapsed && 'min-[861px]:justify-items-center')}>
          {PLATFORM_NAVIGATION.map((item) => (
            <li key={item.to}>
              {item.children ? (
                <PlatformNavGroup item={item} collapsed={collapsed} onClick={onCloseMobile} />
              ) : (
                <PlatformNavLink item={item} collapsed={collapsed} onClick={onCloseMobile} />
              )}
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-border pt-3">
        <p
          className={cn(
            'px-2.5 pb-2 text-xs font-semibold text-text-muted',
            collapsed && 'min-[861px]:sr-only',
          )}
        >
          Super-admin
        </p>
        <button
          type="button"
          onClick={onSignOut}
          disabled={busy}
          title="Sign out"
          className={cn(
            'flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm font-medium hover:bg-surface-muted disabled:opacity-50',
            collapsed && 'min-[861px]:justify-center min-[861px]:px-0',
          )}
        >
          <LogOut size={19} strokeWidth={1.75} aria-hidden="true" />
          <span className={collapsed ? 'min-[861px]:sr-only' : undefined}>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
