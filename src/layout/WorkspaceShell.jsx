import { Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

import { BRAND } from '../config/brand.js';
import { cn, iconButton } from '../lib/ui.js';
import { Breadcrumbs } from './Breadcrumbs.jsx';
import { BrandMark } from './BrandMark.jsx';

const COLLAPSE_KEY = 'ems.sidebar.collapsed';

export function WorkspaceShell({
  children,
  renderSidebar,
  storageKey = COLLAPSE_KEY,
  workspace = BRAND.workspace,
  breadcrumbArea,
  breadcrumbHome,
  floatingContent,
}) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(storageKey) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(storageKey, collapsed ? '1' : '0');
  }, [collapsed, storageKey]);

  // Close the mobile drawer after navigating.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div
      className={cn(
        'workspace-shell grid min-h-screen transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none max-[860px]:grid-cols-[minmax(0,1fr)] max-[860px]:grid-rows-[auto_1fr] max-[860px]:transition-none',
        collapsed
          ? 'grid-cols-[var(--spacing-sidebar-collapsed)_minmax(0,1fr)]'
          : 'grid-cols-[var(--spacing-sidebar)_minmax(0,1fr)]',
      )}
    >
      <a
        className="absolute -top-12 left-3 z-100 bg-text px-3 py-2 text-white focus:top-3"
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
        <BrandMark />
        <span className="sr-only">{workspace}</span>
      </header>

      {renderSidebar({
        collapsed,
        onToggleCollapsed: () => setCollapsed((value) => !value),
        mobileOpen,
        onCloseMobile: () => setMobileOpen(false),
      })}

      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 hidden border-0 bg-[rgba(20,26,24,0.35)] max-[860px]:block"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <main id="main" className="min-w-0 outline-none" tabIndex={-1}>
        {breadcrumbArea && (
          <Breadcrumbs area={breadcrumbArea} homePath={breadcrumbHome} workspace />
        )}
        {children}
      </main>
      {floatingContent}
    </div>
  );
}
