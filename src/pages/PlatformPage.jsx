import { CategoryPage } from './individual/CategoryAdmin.jsx';
import { BundleAdmin } from './individual/BundleAdmin.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { useDebouncedValue } from '../lib/useDebouncedValue.js';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { AccessStatusButton } from '../components/AccessStatusButton.jsx';
import { AccessStatusFilter } from '../components/AccessStatusFilter.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { DateRangeFilter } from '../components/DateRangeFilter.jsx';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FullPageState } from '../components/FullPageState.jsx';
import { PlatformOrganisationCreateForm, PlatformOrganisationForm } from './PlatformManagement.jsx';
import { organisationFields } from '../lib/organisation-configuration.js';
import { formatDate } from '../lib/format.js';
import { applyDateRange, readDateRange } from '../lib/date-range.js';
import { Copy, Plus, Search, Settings, Trash2, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, matchPath, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  PLATFORM_NAVIGATION,
  PLATFORM_ORGANISATION_CREATE_PATH,
} from '../config/platform-navigation.js';
import { PlatformSidebar } from '../layout/PlatformSidebar.jsx';
import { WorkspaceShell } from '../layout/WorkspaceShell.jsx';

import { decodeTokenClaims, platformApi as api } from '../api/client.js';
import { MockGenerationMonitor } from '../features/mock-exams/MockGenerationMonitor.jsx';
import { OrganisationAiUsageHistory } from '../features/questions/OrganisationAiUsageHistory.jsx';
import { useQuestionGeneration } from '../features/questions/useQuestionGeneration.js';
import {
  accessRow,
  button,
  cn,
  dialogWide,
  iconButton,
  linkQuiet,
  notice,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  table,
} from '../lib/ui.js';
import { useToast } from '../components/useToast.js';
import { PlatformLogin } from './PlatformLogin.jsx';
import { IndividualPlansSection } from './individual/IndividualPlansSection.jsx';
import './platform.css';

const PlatformOverview = lazy(() =>
  import('./admin/AnalyticsPage.jsx').then((module) => ({ default: module.PlatformOverview })),
);
const PlatformMockResults = lazy(() =>
  import('./admin/AnalyticsPage.jsx').then((module) => ({ default: module.PlatformMockResults })),
);
const PlatformEntityAnalytics = lazy(() =>
  import('./admin/AnalyticsPage.jsx').then((module) => ({
    default: module.PlatformEntityAnalytics,
  })),
);

const PlatformLearningRoutes = lazy(() =>
  import('./individual/PlatformLearningRoutes.jsx').then((module) => ({
    default: module.PlatformLearningRoutes,
  })),
);

function money(amount, currency) {
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  return formatter.format(amount / 10 ** formatter.resolvedOptions().maximumFractionDigits);
}

function Dialog({ title, description, busy, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    const previousFocus = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={cn(dialogWide, 'platform-dialog')}
      aria-labelledby="platform-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header className="flex items-start justify-between gap-4">
        <div>
          <h2 id="platform-dialog-title" className="text-xl font-bold tracking-tight">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-text-muted">{description}</p>
        </div>
        <button
          type="button"
          className={iconButton}
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function PlatformPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const dates = readDateRange(params);
  const section = PLATFORM_NAVIGATION.find(({ to }) => matchPath(to, location.pathname));
  const organisationAnalyticsId = matchPath('/organisations/:id', location.pathname)?.params.id;
  const [signedIn, setSignedIn] = useState(false);
  const platformAuthorId = signedIn ? decodeTokenClaims(api.getAccessToken()).sub : null;
  const mockGeneration = useQuestionGeneration(platformAuthorId, Boolean(platformAuthorId), {
    mockExam: true,
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState('');
  const [panel, setPanel] = useState(null);

  const [directoryPage, setDirectoryPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const query = useDebouncedValue(filter.trim(), 300);
  const directory = useQuery({
    queryKey: ['platform-directory', directoryPage, pageSize, query, status, dates],
    queryFn: () =>
      api.get('/organisations', {
        query: { page: directoryPage, limit: pageSize, search: query, status, ...dates },
      }),
    enabled: signedIn && section?.to === '/organisations' && !params.get('analytics'),
    refetchInterval: 30_000,
  });

  const load = useCallback(async () => {
    await api.get('/learning/workspace-user');
    setSignedIn(true);
    await queryClient.invalidateQueries({ queryKey: ['platform-directory'] });
  }, [queryClient]);
  useEffect(() => {
    if (!api.getAccessToken()) return;
    void load().catch((caught) => {
      api.setAccessToken(null);
      if (caught.status !== 401) {
        setError(caught.message || 'Could not restore the platform session.');
      }
    });
  }, [load]);

  function closePanel() {
    setPanel(null);
    setError('');
  }
  function signOut() {
    api.setAccessToken(null);
    queryClient.clear();
    setSignedIn(false);
    setDirectoryPage(1);
    setFilter('');
    setStatus('');
    setMessage('');
    closePanel();
  }
  async function run(task) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await task();
    } catch (caught) {
      if (caught.status === 401) {
        signOut();
        setError(
          signedIn
            ? 'Your session expired. Sign in again.'
            : 'Use your Super-admin email and password here. Organisation accounts use their own sign-in page.',
        );
      } else {
        setError(
          Object.entries(caught.fieldErrors ?? {})
            .map(([field, reason]) => field + ' ' + reason)
            .join('. ') || caught.message,
        );
      }
    } finally {
      setBusy(false);
    }
  }
  function submit(task) {
    return (event) => {
      event.preventDefault();
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      void run(() => task(fields));
    };
  }
  function openPanel(kind, org) {
    setPanel({ kind, org });
    setError('');
  }

  function toggleAccess(org) {
    const enabled = org.enabled === false;
    return run(async () => {
      await api.patch('/organisations/' + org.slug, { enabled });
      if (status && visible.length === 1 && directoryPage > 1) setDirectoryPage(directoryPage - 1);
      await queryClient.invalidateQueries();
      toast.success(org.name + (enabled ? ' enabled' : ' suspended'));
    });
  }

  async function copyLoginUrl(org) {
    const url = new URL('/' + org.slug + '/login', window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Login URL copied for ' + org.name);
    } catch {
      window.prompt('Copy the login URL for ' + org.name, url);
    }
  }

  const visible = directory.data?.data ?? [];
  const organisationCount = directory.data?.meta?.total ?? 0;

  if (!signedIn) {
    return (
      <PlatformLogin
        busy={busy}
        message={error}
        onSubmit={submit(async ({ email, password }) => {
          const { data } = await api.post(
            '/login',
            { email: email.trim(), password },
            { auth: false },
          );
          api.setAccessToken(data.accessToken);
          await load();
        })}
      />
    );
  }

  const selected = panel?.org;

  const shellProps = {
    workspace: 'Platform administration',
    breadcrumbArea: 'platform',
    storageKey: 'ems.platform-sidebar.collapsed',
    renderSidebar: (props) => <PlatformSidebar {...props} busy={busy} onSignOut={signOut} />,
    floatingContent: platformAuthorId && (
      <MockGenerationMonitor key={platformAuthorId} generation={mockGeneration} />
    ),
  };

  if (matchPath(PLATFORM_ORGANISATION_CREATE_PATH, location.pathname)) {
    return (
      <WorkspaceShell {...shellProps}>
        <div className={page}>
          <header className={pageHead}>
            <div>
              <h1 className={pageTitle}>Create Organisation</h1>
              <p className={pageSubtitle}>
                Set up the organisation’s sign-in page, first administrator, and usage limits.
              </p>
            </div>
          </header>
          <PlatformOrganisationCreateForm
            busy={busy}
            error={error}
            onSubmit={submit(async (fields) => {
              const { slug, name, themeColor, tagline, fullName, email, password } = fields;
              await api.post('/organisations', {
                slug,
                name,
                logoUrl: '',
                themeColor,
                tagline,
                ...organisationFields(fields),
                owner: { fullName, email, password },
              });
              setFilter('');
              setStatus('');
              setDirectoryPage(1);
              setMessage('Organisation created.');
              await queryClient.invalidateQueries({ queryKey: ['platform-directory'] });
              navigate('/organisations', { replace: true });
            })}
          />
        </div>
      </WorkspaceShell>
    );
  }

  if (section?.to === '/plans' && params.get('audience') === 'individual') {
    return <Navigate replace to="/bundles" />;
  }
  const showLearning = [
    '/curriculum',
    '/question-bank',
    '/mock-exams',
    '/individuals',
    '/admin',
    '/topics',
  ].some((path) => location.pathname === path || location.pathname.startsWith(path + '/'));
  const mockResults = matchPath('/analytics/mocks/:id/results', location.pathname);
  if (mockResults) {
    const days = params.get('days') === '30' ? 30 : 90;
    return (
      <WorkspaceShell {...shellProps}>
        <Suspense fallback={<FullPageState loading title="Loading Mock Results" />}>
          <PlatformMockResults
            key={mockResults.params.id + ':' + days}
            id={mockResults.params.id}
            days={days}
          />
        </Suspense>
      </WorkspaceShell>
    );
  }
  if (showLearning) {
    return (
      <WorkspaceShell {...shellProps}>
        <Suspense fallback={<FullPageState loading title="Loading Platform Workspace" />}>
          <PlatformLearningRoutes mockGeneration={mockGeneration} />
        </Suspense>
      </WorkspaceShell>
    );
  }

  if (matchPath('/analytics', location.pathname)) {
    const view = params.get('view');
    const id = params.get('id');
    const destination =
      view === 'organisations' || view === 'individuals'
        ? '/' + view + (id ? '/' + encodeURIComponent(id) : '')
        : '/';
    return <Navigate replace to={destination} />;
  }

  const previousAnalyticsId = section?.to === '/organisations' && params.get('analytics');
  if (previousAnalyticsId) {
    return <Navigate replace to={'/organisations/' + encodeURIComponent(previousAnalyticsId)} />;
  }

  if (organisationAnalyticsId) {
    return (
      <WorkspaceShell {...shellProps}>
        <div className={page}>
          <Suspense fallback={<FullPageState loading title="Loading Organisation Analytics" />}>
            <PlatformEntityAnalytics view="organisations" id={organisationAnalyticsId} />
          </Suspense>
        </div>
      </WorkspaceShell>
    );
  }

  if (!section) {
    return (
      <WorkspaceShell {...shellProps}>
        <FullPageState
          title="Page Not Found"
          action={
            <Link to="/" className={button('secondary')}>
              Go to overview
            </Link>
          }
        />
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell {...shellProps}>
      <div className={page}>
        <header className={pageHead}>
          <div>
            <h1 className={pageTitle}>{section.label}</h1>
            <p className={pageSubtitle}>{section.description}</p>
          </div>
          {section.to === '/organisations' && (
            <Link
              to={PLATFORM_ORGANISATION_CREATE_PATH}
              className={cn(button('primary'), 'gap-2')}
              onClick={() => {
                setError('');
                setMessage('');
              }}
            >
              <Plus size={18} aria-hidden="true" /> Create organisation
            </Link>
          )}
        </header>

        {section.to === '/' && (
          <Suspense fallback={<FullPageState loading title="Loading Analytics" />}>
            <PlatformOverview />
          </Suspense>
        )}
        {message && (
          <p className={notice.info} role="status">
            {message}
          </p>
        )}
        {!panel && error && (
          <p className={notice.error} role="alert">
            {error}
          </p>
        )}

        {section.to === '/organisations' && (
          <section
            className="min-w-0 overflow-hidden border border-border bg-surface shadow-sm"
            aria-label="Organisation directory"
          >
            <DateRangeFilter
              label="Filter organisations"
              actions={
                <AccessStatusFilter
                  includeExpired
                  value={status}
                  onChange={(value) => {
                    setStatus(value);
                    setDirectoryPage(1);
                  }}
                />
              }
              className="border-0 border-b border-border sm:px-6"
              applied={dates}
              onChange={(range) => {
                setDirectoryPage(1);
                setParams((current) => applyDateRange(current, range), { replace: true });
              }}
            >
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                <label className="relative block w-full max-w-xs">
                  <Search
                    size={17}
                    className="pointer-events-none absolute top-3.5 left-3.5 text-text-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search organisations by name or slug"
                    placeholder="Find an organisation"
                    value={filter}
                    maxLength={120}
                    onChange={(event) => {
                      setFilter(event.target.value);
                      setDirectoryPage(1);
                    }}
                    className="h-11 w-full border border-border bg-bg pr-3 pl-10 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </label>
                <span className="text-sm text-text-muted">
                  {organisationCount} {organisationCount === 1 ? 'organisation' : 'organisations'}
                </span>
              </div>
            </DateRangeFilter>
            <ErrorNotice error={directory.error} onRetry={directory.refetch} />
            {directory.isPending ? (
              <p className="p-8 text-center" role="status">
                Loading organisations…
              </p>
            ) : visible.length ? (
              <div
                className="min-w-0 overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-label="Organisations table"
              >
                <table
                  className={cn(table, 'min-w-[52rem]! [&_td]:px-3! [&_td]:py-2! [&_th]:px-3!')}
                >
                  <thead>
                    <tr>
                      <th scope="col" className="min-w-36">
                        Organisation
                      </th>
                      <th scope="col" className="min-w-28">
                        Amount
                      </th>
                      <th scope="col">Status</th>
                      <th scope="col">Monthly AI questions</th>
                      <th scope="col">Joined</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((org) => {
                      const quota = org.aiQuestionQuota;
                      const expired =
                        org.subscription?.expiresOn < new Date().toISOString().slice(0, 10);
                      const suspended = org.enabled === false;
                      return (
                        <tr key={org.slug} className={accessRow(suspended, expired)}>
                          <td>
                            <Link
                              className="font-semibold text-primary-ink wrap-anywhere hover:underline"
                              to={'/organisations/' + org._id}
                            >
                              {org.name}
                            </Link>
                          </td>
                          <td className="whitespace-nowrap font-medium">
                            {org.subscription?.amountMinor == null
                              ? '—'
                              : money(
                                  org.subscription.amountMinor,
                                  org.subscription.amountCurrency ?? 'INR',
                                )}
                            {org.subscription?.expiresOn && (
                              <p className="text-xs text-text-muted">
                                Expires {org.subscription.expiresOn} (UTC)
                              </p>
                            )}
                          </td>
                          <td>
                            <AccessStatusButton
                              name={org.name}
                              suspended={suspended}
                              expired={expired}
                              disabled={busy}
                              onClick={() =>
                                expired ? openPanel('manage', org) : toggleAccess(org)
                              }
                            />
                          </td>
                          <td className="whitespace-nowrap">
                            <div className="font-medium tabular-nums">
                              {quota
                                ? `${quota.used.toLocaleString('en-IN')} / ${quota.limit?.toLocaleString('en-IN') ?? 'Unlimited'} used`
                                : '—'}
                            </div>
                            <button
                              type="button"
                              className={cn(linkQuiet, 'text-xs hover:underline')}
                              aria-label={`AI usage history for ${org.name}`}
                              onClick={() => openPanel('ai-history', org)}
                            >
                              Usage history
                            </button>
                          </td>
                          <td className="whitespace-nowrap text-text-muted">
                            {org.createdAt ? (
                              <time dateTime={org.createdAt}>{formatDate(org.createdAt)}</time>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <div className="flex w-max items-center gap-1">
                              <button
                                type="button"
                                className={iconButton}
                                title="Manage organisation"
                                aria-label={'Manage ' + org.name}
                                onClick={() => openPanel('manage', org)}
                                disabled={busy}
                              >
                                <Settings size={16} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className={iconButton}
                                title="Copy login URL"
                                aria-label={'Copy login URL for ' + org.name}
                                onClick={() => copyLoginUrl(org)}
                                disabled={busy}
                              >
                                <Copy size={16} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className={cn(iconButton, 'text-danger! hover:bg-danger-soft!')}
                                title="Delete organisation"
                                aria-label={'Delete ' + org.name}
                                onClick={() => openPanel('delete', org)}
                                disabled={busy}
                              >
                                <Trash2 size={16} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-8 text-center text-sm text-text-muted">
                {query || status || dates.dateFrom || dates.dateTo
                  ? 'No organisations match your filters.'
                  : 'Create an organisation to get started.'}
              </p>
            )}
            <Pagination
              page={directoryPage}
              totalPages={directory.data?.meta?.totalPages}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setDirectoryPage(1);
              }}
              onChange={setDirectoryPage}
            />
          </section>
        )}
        {section.to === '/exam-categories' && <CategoryPage />}
        {section.to === '/bundles' && <BundleAdmin />}
        {section.to === '/plans' && <IndividualPlansSection />}
      </div>
      {panel?.kind === 'delete' && (
        <ConfirmDialog
          open
          title="Delete organisation?"
          description={`Move ${selected.name} (${selected.slug}) to the Recycle Bin? Everyone in this organisation will lose access until you restore it. Its data will be kept.`}
          tone="danger"
          confirmLabel="Delete"
          busy={busy}
          onCancel={closePanel}
          onConfirm={() =>
            run(async () => {
              await api.delete('/organisations/' + selected.slug);
              if (visible.length === 1 && directoryPage > 1) setDirectoryPage(directoryPage - 1);
              closePanel();
              setMessage('Organisation moved to the Recycle Bin.');
              await queryClient.invalidateQueries();
            })
          }
        >
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </ConfirmDialog>
      )}
      {panel?.kind === 'manage' && (
        <Dialog
          title={'Manage ' + selected.name}
          description="Edit branding, access, limits, and the recorded amount."
          busy={busy}
          onClose={closePanel}
        >
          <PlatformOrganisationForm
            organisation={selected}
            busy={busy}
            error={error}
            onSubmit={submit(async (fields) => {
              const { enabled, name, themeColor, tagline } = fields;
              const path = '/organisations/' + selected.slug;
              await api.patch(path, {
                name,
                themeColor,
                tagline,
                enabled: enabled === 'on',
                ...organisationFields(fields, selected.subscription?.amountCurrency),
              });
              closePanel();
              setMessage('Organisation updated.');
              await queryClient.invalidateQueries({ queryKey: ['platform-directory'] });
            })}
          />
        </Dialog>
      )}
      {panel?.kind === 'ai-history' && (
        <OrganisationAiUsageHistory
          key={selected.slug}
          organisation={selected}
          onClose={closePanel}
        />
      )}
    </WorkspaceShell>
  );
}
