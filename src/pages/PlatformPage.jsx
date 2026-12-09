import { useLocalPagination } from '../lib/pagination.js';
import { Pagination } from '../components/Pagination.jsx';
import { useDebouncedValue } from '../lib/useDebouncedValue.js';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FullPageState } from '../components/FullPageState.jsx';
import {
  CustomPlanFields,
  PlatformOrganisationForm,
  PlatformPlanForm,
} from './PlatformManagement.jsx';
import { subscriptionFields } from '../lib/custom-plan.js';
import { formatDate } from '../lib/format.js';
import { ArrowUpRight, CalendarDays, Plus, Search, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, matchPath, Navigate, useLocation, useSearchParams } from 'react-router';
import { PLATFORM_NAVIGATION } from '../config/platform-navigation.js';
import { PlatformSidebar } from '../layout/PlatformSidebar.jsx';
import { WorkspaceShell } from '../layout/WorkspaceShell.jsx';

import { platformApi as api } from '../api/client.js';
import { resolveLogoUrl } from '../api/organisation-logo.js';
import {
  button,
  cn,
  dialogWide,
  iconButton,
  notice,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  table,
} from '../lib/ui.js';
import { BrandFields, Input, OrganisationLogo } from './OrganisationSettings.jsx';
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

const currentMonth = () => new Date().toISOString().slice(0, 7);

function money(amount, currency) {
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  return formatter.format(amount / 10 ** formatter.resolvedOptions().maximumFractionDigits);
}

function priceOf({ currency, studentRate, examRate }) {
  return { currency, studentRate: Number(studentRate), examRate: Number(examRate) };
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

function BillingSummary({ data }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border">
      <div className="bg-primary-soft p-4">
        <dt className="text-sm text-text-muted">Estimated total</dt>
        <dd className="mt-1 text-2xl font-bold text-primary-ink">
          {data.price.externalSettlement
            ? 'Settled outside the platform'
            : money(data.amountMinor, data.price.currency)}
        </dd>
      </div>
      <div className="bg-surface p-4">
        <dt className="text-sm text-text-muted">Peak active students</dt>
        <dd className="mt-1 text-xl font-semibold">{data.peakSeats}</dd>
      </div>
      <div className="bg-surface p-4">
        <dt className="text-sm text-text-muted">Regular exams published</dt>
        <dd className="mt-1 text-xl font-semibold">{data.exams}</dd>
      </div>
      <div className="bg-surface p-4">
        <dt className="text-sm text-text-muted">Current seats</dt>
        <dd className="mt-1 text-xl font-semibold">{data.seats}</dd>
      </div>
    </dl>
  );
}

export function PlatformPage() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const [params] = useSearchParams();
  const showIndividualPlans = params.get('audience') === 'individual';
  const section = PLATFORM_NAVIGATION.find(({ to }) => matchPath(to, location.pathname));
  const organisationAnalyticsId = matchPath('/organisations/:id', location.pathname)?.params.id;
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [usage, setUsage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [panel, setPanel] = useState(null);
  const [createPlanId, setCreatePlanId] = useState('');
  const [plans, setPlans] = useState([]);
  const selectedPlan = plans.find((plan) => plan._id === createPlanId);

  const [directoryPage, setDirectoryPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const query = useDebouncedValue(filter.trim(), 300);
  const directory = useQuery({
    queryKey: ['platform-directory', directoryPage, pageSize, query],
    queryFn: () =>
      api.get('/organisations', {
        query: { page: directoryPage, limit: pageSize, search: query || undefined },
      }),
    enabled: signedIn && section?.to === '/organisations' && !params.get('analytics'),
  });

  const load = useCallback(async () => {
    const plansResponse = await api.get('/plans');
    setPlans(plansResponse.data);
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
    setUsage(null);
    setError('');
  }
  function signOut() {
    api.setAccessToken(null);
    queryClient.clear();
    setSignedIn(false);
    setDirectoryPage(1);
    setFilter('');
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
    if (kind === 'create') setCreatePlanId('');
    setUsage(null);
    setError('');
    if (kind === 'billing')
      void run(async () => setUsage(await getUsage(org.slug, currentMonth())));
  }
  async function getUsage(slug, month) {
    return (await api.get('/organisations/' + slug + '/billing', { query: { month } })).data;
  }

  const visible = directory.data?.data ?? [];
  const organisationCount = directory.data?.meta?.total ?? 0;
  const planPages = useLocalPagination(plans);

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
  };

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
        <Suspense fallback={<FullPageState loading title="Loading mock results" />}>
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
        <Suspense fallback={<FullPageState loading title="Loading platform workspace" />}>
          <PlatformLearningRoutes />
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
          <Suspense fallback={<FullPageState loading title="Loading organisation analytics" />}>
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
          title="Page not found"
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
            <button
              type="button"
              className={cn(button('primary'), 'gap-2')}
              disabled={busy}
              onClick={() => openPanel('create')}
            >
              <Plus size={18} aria-hidden="true" /> Create organisation
            </button>
          )}
        </header>

        {section.to === '/' && (
          <Suspense fallback={<FullPageState loading title="Loading analytics" />}>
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
            className="min-w-0 overflow-hidden rounded-lg border border-border bg-surface shadow-sm"
            aria-label="Organisation directory"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-6">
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
                  className="h-11 w-full rounded-xl border border-border bg-bg pr-3 pl-10 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <span className="text-sm text-text-muted">
                {organisationCount} {organisationCount === 1 ? 'organisation' : 'organisations'}
              </span>
            </div>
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
                <table className={cn(table, 'min-w-[46rem]! [&_td]:px-6 [&_th]:px-6')}>
                  <thead>
                    <tr>
                      <th scope="col" className="min-w-48">
                        Organisation
                      </th>
                      <th scope="col" className="min-w-28">
                        Plan
                      </th>
                      <th scope="col">Status</th>
                      <th scope="col">Joined</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((org) => {
                      const expired =
                        org.subscription?.expiresOn < new Date().toISOString().slice(0, 10);
                      return (
                        <tr key={org.slug} className="hover:bg-surface-muted/50">
                          <td>
                            <div className="flex items-center gap-3">
                              <OrganisationLogo key={org.logoUrl} url={org.logoUrl} />
                              <div className="min-w-0">
                                <Link
                                  className="font-semibold text-primary-ink wrap-anywhere hover:underline"
                                  to={'/organisations/' + org._id}
                                >
                                  {org.name}
                                </Link>
                              </div>
                            </div>
                          </td>
                          <td className="text-sm font-medium">
                            {org.subscription?.name ?? 'No plan'}
                            {org.subscription?.expiresOn && (
                              <p className="text-xs text-text-muted">
                                Expires {org.subscription.expiresOn} (UTC)
                              </p>
                            )}
                            {org.subscription?.amountMinor != null && (
                              <p className="text-xs text-text-muted">
                                {money(
                                  org.subscription.amountMinor,
                                  org.subscription.amountCurrency,
                                )}{' '}
                                · {org.subscription.priceInterval}
                              </p>
                            )}
                          </td>
                          <td>
                            <span
                              className={cn(
                                'inline-flex rounded-full px-2.5 py-1 text-xs font-semibold',
                                org.enabled === false || expired
                                  ? 'bg-danger-soft text-danger-ink'
                                  : 'bg-success-soft text-success',
                              )}
                            >
                              {org.enabled === false ? 'Disabled' : expired ? 'Expired' : 'Enabled'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap text-text-muted">
                            {org.createdAt ? (
                              <time dateTime={org.createdAt}>{formatDate(org.createdAt)}</time>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <div className="flex gap-2 whitespace-nowrap">
                              <button
                                type="button"
                                className={cn(button('secondary', 'sm'), 'gap-1.5')}
                                aria-label={'Billing for ' + org.name}
                                onClick={() => openPanel('billing', org)}
                                disabled={busy}
                              >
                                <CalendarDays size={15} aria-hidden="true" /> Billing
                              </button>
                              <button
                                type="button"
                                className={button('secondary', 'sm')}
                                aria-label={'Manage ' + org.name}
                                onClick={() => openPanel('manage', org)}
                                disabled={busy}
                              >
                                Manage
                              </button>
                              <a
                                className={cn(button('secondary', 'sm'), 'gap-1.5')}
                                href={'/' + org.slug + '/login'}
                              >
                                Open login <ArrowUpRight size={15} aria-hidden="true" />
                              </a>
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
                {query
                  ? 'No organisations match your search.'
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
        {section.to === '/plans' && (
          <nav className="flex flex-wrap gap-2" aria-label="Plan audience">
            <Link
              to="/plans"
              aria-current={!showIndividualPlans ? 'page' : undefined}
              className={button(showIndividualPlans ? 'secondary' : 'primary')}
            >
              Organisation plans
            </Link>
            <Link
              to="/plans?audience=individual"
              aria-current={showIndividualPlans ? 'page' : undefined}
              className={button(showIndividualPlans ? 'primary' : 'secondary')}
            >
              Individual plans
            </Link>
          </nav>
        )}
        {section.to === '/plans' && showIndividualPlans && <IndividualPlansSection />}
        {section.to === '/plans' && !showIndividualPlans && (
          <section
            className="overflow-hidden rounded-lg border border-border bg-surface"
            aria-labelledby="organisation-plans-title"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
              <h2 id="organisation-plans-title" className="text-base font-semibold">
                Organisation plans
              </h2>
              <button
                type="button"
                className={button('primary')}
                disabled={busy}
                onClick={() => openPanel('plan')}
              >
                <Plus size={18} aria-hidden="true" /> Create organisation plan
              </button>
            </div>
            {plans.length ? (
              <ul className="divide-y divide-border">
                {planPages.rows.map((plan) => (
                  <li
                    key={plan._id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                  >
                    <div>
                      <p className="font-semibold">{plan.name}</p>
                      <p className="mt-1 text-sm text-text-muted">
                        {plan.studentLimit ?? 'Unlimited'} students and{' '}
                        {plan.examLimit ?? 'unlimited'} exams per month
                      </p>
                      <p className="mt-1 text-xs text-text-muted">
                        {plan.tier === 'custom'
                          ? 'Manual assignment'
                          : plan.available
                            ? 'Available for self-registration'
                            : 'Hidden from self-registration'}
                      </p>
                    </div>
                    <button
                      className={button('secondary', 'sm')}
                      disabled={busy}
                      aria-label={'Edit ' + plan.name}
                      onClick={() => openPanel('plan', plan)}
                    >
                      Edit
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-8 text-center text-sm text-text-muted">
                Create a subscription plan to get started.
              </p>
            )}
            <Pagination {...planPages.controls} />
          </section>
        )}
      </div>
      {panel?.kind === 'plan' && (
        <Dialog
          key="plan-editor"
          title={selected ? 'Edit ' + selected.name : 'Create organisation plan'}
          description="Existing organisations keep their saved terms until you assign the plan again."
          busy={busy}
          onClose={closePanel}
        >
          <PlatformPlanForm
            plan={selected}
            busy={busy}
            error={error}
            onSubmit={submit(async (fields) => {
              const payload = {
                ...priceOf(fields),
                name: fields.name,
                tier: fields.tier,
                available: fields.available === 'on',
                studentLimit: fields.studentLimit ? Number(fields.studentLimit) : null,
                examLimit: fields.examLimit ? Number(fields.examLimit) : null,
              };
              if (selected) await api.patch('/plans/' + selected._id, payload);
              else await api.post('/plans', payload);
              closePanel();
              setMessage('Plan saved.');
              await load();
            })}
          />
        </Dialog>
      )}
      {panel?.kind === 'manage' && (
        <Dialog
          title={'Manage ' + selected.name}
          description="Edit branding, assign a plan, or manage workspace access."
          busy={busy}
          onClose={closePanel}
        >
          <PlatformOrganisationForm
            organisation={selected}
            plans={plans}
            busy={busy}
            error={error}
            onSubmit={submit(async (fields) => {
              const { planId, enabled, logoFile, logoUrl, name, themeColor, tagline } = fields;
              const path = '/organisations/' + selected.slug;
              const savedLogoUrl = await resolveLogoUrl({ logoFile, logoUrl }, path + '/logo');
              await api.patch(path, {
                name,
                themeColor,
                tagline,
                logoUrl: savedLogoUrl,
                enabled: enabled === 'on',
                ...subscriptionFields(
                  plans.find((plan) => plan._id === planId),
                  fields,
                ),
              });
              closePanel();
              setMessage('Organisation updated.');
              await load();
            })}
          />
        </Dialog>
      )}
      {panel?.kind === 'create' && (
        <Dialog
          title="Create organisation"
          description="Set up the organisation’s login page, first administrator, and starting rates."
          busy={busy}
          onClose={closePanel}
        >
          <form
            className="grid gap-5"
            onSubmit={submit(async (fields) => {
              const {
                slug,
                name,
                logoFile,
                logoUrl,
                themeColor,
                tagline,
                fullName,
                email,
                password,
              } = fields;
              await api.post('/organisations', {
                slug,
                name,
                logoUrl: await resolveLogoUrl({ logoFile, logoUrl }, '/organisations/logo'),
                themeColor,
                tagline,
                ...subscriptionFields(selectedPlan, fields),
                owner: { fullName, email, password },
              });
              closePanel();
              setFilter('');
              setMessage('Organisation created.');
              await load();
            })}
          >
            <fieldset className="platform-fieldset">
              <legend>Organisation and branding</legend>
              <Input
                name="slug"
                label="Login URL slug"
                placeholder="example-academy"
                pattern="[a-z](?:[a-z0-9]|-){0,47}"
              />
              <BrandFields />
            </fieldset>
            <fieldset className="platform-fieldset">
              <legend>First administrator</legend>
              <Input label="Full name" name="fullName" />
              <Input label="Email" name="email" type="email" />
              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={10}
              />
            </fieldset>
            <fieldset className="platform-fieldset">
              <legend>Subscription plan</legend>
              <label className="col-span-full grid gap-1 text-sm">
                Subscription plan
                <select
                  className="h-10 rounded border border-border-strong bg-surface px-2"
                  required
                  value={createPlanId}
                  onChange={(event) => setCreatePlanId(event.target.value)}
                >
                  <option value="" disabled>
                    Select a plan
                  </option>
                  {plans.map((plan) => (
                    <option key={plan._id} value={plan._id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </label>
              {selectedPlan?.tier === 'custom' && (
                <CustomPlanFields key={selectedPlan._id} plan={selectedPlan} />
              )}
            </fieldset>
            {error && (
              <p className={notice.error} role="alert">
                {error}
              </p>
            )}
            <button className={cn(button('primary'), 'justify-self-end')} disabled={busy}>
              {busy ? 'Creating…' : 'Create organisation'}
            </button>
          </form>
        </Dialog>
      )}
      {panel?.kind === 'billing' && (
        <Dialog
          title={selected.name + ' billing'}
          description="View usage and the estimated total for a UTC billing month."
          busy={busy}
          onClose={closePanel}
        >
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={submit(async ({ month }) => {
              setUsage(null);
              setUsage(await getUsage(selected.slug, month));
            })}
          >
            <Input label="Billing month" name="month" type="month" defaultValue={currentMonth()} />
            <button className={button('secondary')} disabled={busy}>
              View usage
            </button>
          </form>
          {busy && (
            <p role="status" className="text-sm text-text-muted">
              Loading usage…
            </p>
          )}
          {error && (
            <p className={notice.error} role="alert">
              {error}
            </p>
          )}
          {usage && (
            <>
              <p className="text-sm font-semibold">Usage for {usage.month}</p>
              <BillingSummary data={usage} />
            </>
          )}
        </Dialog>
      )}
    </WorkspaceShell>
  );
}
