import { signInToReturn } from '../config/individual-navigation.js';
import { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router';
import {
  Bell,
  ClipboardList,
  Layers,
  LayoutDashboard,
  Library,
  LogIn,
  Menu,
  ChevronDown,
  LogOut,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../auth/useAuth.js';
import { useUnreadNotificationCount } from '../features/notifications/queries.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { initials } from '../lib/format.js';
import { BrandMark } from './BrandMark.jsx';
import './individual.css';
import './learner-pages.css';

export function IndividualShell({ sections }) {
  const { user, logout, status } = useAuth();
  const guest = status === 'anonymous';
  const unread = useUnreadNotificationCount({ enabled: !guest }).data || 0;
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 1120px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 1120px)');
    function resize() {
      setCompact(query.matches);
      setOpen(false);
    }
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, []);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const menu = useRef(null),
    trigger = useRef(null);
  const location = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    function outside(e) {
      if (!menu.current?.contains(e.target)) setOpen(false);
    }
    function escape(e) {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const navigation = [
    { to: '/exam', label: 'Home', icon: LayoutDashboard },
    { to: '/exam/bundles', label: 'Explore Bundles', icon: Layers },
    ...(!guest
      ? [
          { to: '/exam/my-bundles', label: 'My Bundles', icon: Library },
          { to: '/exam/exams', label: 'My Papers', icon: ClipboardList },
        ]
      : []),
  ].map(({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} end={to === '/exam'}>
      {compact && <Icon size={17} />}
      {label}
    </NavLink>
  ));
  const links = sections
    .flatMap((section) => section.items)
    .filter(({ to }) => !['/exam', '/exam/exams', '/exam/notifications'].includes(to));
  return (
    <div className="learner-site">
      <a href="#main" className="sr-only focus:not-sr-only">
        Skip to content
      </a>
      <header className="ls-head">
        <div className="ls-wrap">
          <div className="ls-brand">
            <BrandMark large to="/exam" />
          </div>

          {!compact && (
            <nav aria-label="Main" className="ls-nav">
              {navigation}
            </nav>
          )}
          {guest && !compact ? (
            <a href={signInToReturn(location)} className="ls-action">
              Login
            </a>
          ) : (
            <>
              {!compact && (
                <Link
                  to="/exam/notifications"
                  aria-label={'Notifications, ' + unread + ' unread'}
                  className="relative ls-alerts"
                >
                  <Bell size={21} />
                  {!!unread && (
                    <span className="absolute -right-1 -top-1 size-2 rounded-full bg-red-500" />
                  )}
                </Link>
              )}
              <div
                ref={menu}
                className="relative"
                onBlur={(e) => {
                  if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
                }}
              >
                <button
                  ref={trigger}
                  className="ls-user"
                  aria-expanded={open}
                  aria-controls={open ? 'learner-menu' : undefined}
                  aria-label={guest ? 'Navigation' : 'Profile and navigation'}
                  onClick={() => setOpen(!open)}
                >
                  {guest ? (
                    <Menu size={22} />
                  ) : (
                    <>
                      <span>{initials(user?.fullName)}</span>
                      <b className="max-w-32 truncate max-sm:hidden">{user?.fullName}</b>
                      <ChevronDown size={16} />
                    </>
                  )}
                </button>
                {open && (
                  <nav
                    className="ls-menu"
                    id="learner-menu"
                    aria-label="Profile and learner navigation"
                    onClick={() => setOpen(false)}
                  >
                    {compact && navigation}
                    {guest ? (
                      <a href={signInToReturn(location)}>
                        <LogIn size={17} />
                        Login
                      </a>
                    ) : (
                      <>
                        {compact && (
                          <NavLink to="/exam/notifications">
                            <Bell size={17} /> Notifications
                            {unread > 0 && <strong className="ml-auto">{unread} unread</strong>}
                          </NavLink>
                        )}
                        <NavLink to="/exam/profile">
                          <UserRound size={18} />
                          My Profile
                        </NavLink>
                        {links.map(({ to, label, icon: Icon, end }) => (
                          <NavLink key={to} to={to} end={end}>
                            <Icon size={17} />
                            {label}
                          </NavLink>
                        ))}
                        <button onClick={() => setConfirm(true)}>
                          <LogOut size={17} />
                          Sign out
                        </button>
                      </>
                    )}
                  </nav>
                )}
              </div>
            </>
          )}
        </div>
      </header>
      <main id="main" className="ls-wrap" data-screen={location.pathname.split('/')[2]}>
        <Outlet />
      </main>
      <ConfirmDialog
        open={confirm}
        title="Sign out?"
        description="You can sign back in to continue practising."
        confirmLabel="Sign out"
        busy={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await logout();
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
