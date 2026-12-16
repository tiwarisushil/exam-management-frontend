import { useLocalPagination } from '../lib/pagination.js';
import { Pagination } from '../components/Pagination.jsx';
import { useDebouncedValue } from '../lib/useDebouncedValue.js';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { DateRangeFilter } from '../components/DateRangeFilter.jsx';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FullPageState } from '../components/FullPageState.jsx';
import {
  PlatformOrganisationCreateForm,
  PlatformOrganisationForm,
  PlatformPlanForm,
} from './PlatformManagement.jsx';
import { subscriptionFields } from '../lib/custom-plan.js';
import { formatDate } from '../lib/format.js';
import { applyDateRange, readDateRange } from '../lib/date-range.js';
import { ArrowUpRight, CalendarDays, Plus, Search, X } from 'lucide-react';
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
import { QuestionGenerationQuota } from '../features/questions/QuestionGenerationQuota.jsx';
import { useQuestionGeneration } from '../features/questions/useQuestionGeneration.js';
import {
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
import { Input } from './OrganisationSettings.jsx';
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
    <dl className="grid grid-cols-2 gap-px overflow-hidden border border-border bg-border">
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
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const dates = readDateRange(params);
  const showIndividualPlans = params.get('audience') === 'individual';
  const section = PLATFORM_NAVIGATION.find(({ to }) => matchPath(to, location.pathname));
  const organisationAnalyticsId = matchPath('/organisations/:id', location.pathname)?.params.id;
  const [signedIn, setSignedIn] = useState(false);
  const platformAuthorId = signedIn ? decodeTokenClaims(api.getAccessToken()).sub : null;
  const mockGeneration = useQuestionGeneration(platformAuthorId, Boolean(platformAuthorId), {
    mockExam: true,
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [usage, setUsage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [panel, setPanel] = useState(null);
  const [plans, setPlans] = useState([]);

  const [directoryPage, setDirectoryPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const query = useDebouncedValue(filter.trim(), 300);
  const directory = useQuery({
    queryKey: ['platform-directory', directoryPage, pageSize, query, dates],
    queryFn: () =>
      api.get('/organisations', {
        query: { page: directoryPage, limit: pageSize, search: query || undefined, ...dates },
      }),
    enabled: signedIn && section?.to === '/organisations' && !params.get('analytics'),
    refetchInterval: 30_000,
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
                Set up the organisation’s sign-in page, first administrator, and subscription.
              </p>
            </div>
          </header>
          {plans.length ? (
            <PlatformOrganisationCreateForm
              plans={plans}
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
                  monthlyAiQuestionLimit: Number(fields.monthlyAiQuestionLimit),
                  ...subscriptionFields(
                    plans.find((plan) => plan._id === fields.planId),
                    fields,
                  ),
                  owner: { fullName, email, password },
                });
                setFilter('');
                setDirectoryPage(1);
                setMessage('Organisation created.');
                await queryClient.invalidateQueries({ queryKey: ['platform-directory'] });
                navigate('/organisations', { replace: true });
              })}
            />
          ) : (
            <FullPageState
              title="A Subscription Plan Is Required"
              action={
                <Link to="/plans" className={button('primary')}>
                  Open subscription plans
                </Link>
              }
            />
          )}
        </div>
      </WorkspaceShell>
    );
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
                <table className={cn(table, 'min-w-[60rem]! [&_td]:px-6 [&_th]:px-6')}>
                  <thead>
                    <tr>
                      <th scope="col" className="min-w-48">
                        Organisation
                      </th>
                      <th scope="col" className="min-w-28">
                        Plan
                      </th>
                      <th scope="col">Status</th>
                      <th scope="col" className="min-w-52">
                        Monthly AI questions
                      </th>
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
                            <Link
                              className="font-semibold text-primary-ink wrap-anywhere hover:underline"
                              to={'/organisations/' + org._id}
                            >
                              {org.name}
                            </Link>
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
                                'inline-flex px-2.5 py-1 text-xs font-semibold',
                                org.enabled === false || expired
                                  ? 'bg-danger-soft text-danger-ink'
                                  : 'bg-success-soft text-success',
                              )}
                            >
                              {org.enabled === false ? 'Disabled' : expired ? 'Expired' : 'Enabled'}
                            </span>
                          </td>
                          <td>
                            <QuestionGenerationQuota quota={org.aiQuestionQuota} />
                            <button
                              type="button"
                              className={cn(linkQuiet, 'mt-2 text-xs')}
                              aria-label={`AI usage history for ${org.name}`}
                              onClick={() => openPanel('ai-history', org)}
                            >
                              View AI usage history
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
          <nav className="flex flex-wrap gap-2" aria-label="Plan Audience">
            <Link
              to="/plans"
              aria-current={!showIndividualPlans ? 'page' : undefined}
              className={button(showIndividualPlans ? 'secondary' : 'primary')}
            >
              Organisation Plans
            </Link>
            <Link
              to="/plans?audience=individual"
              aria-current={showIndividualPlans ? 'page' : undefined}
              className={button(showIndividualPlans ? 'primary' : 'secondary')}
            >
              Individual Plans
            </Link>
          </nav>
        )}
        {section.to === '/plans' && showIndividualPlans && <IndividualPlansSection />}
        {section.to === '/plans' && !showIndividualPlans && (
          <section
            className="overflow-hidden border border-border bg-surface"
            aria-labelledby="organisation-plans-title"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
              <h2 id="organisation-plans-title" className="text-base font-semibold">
                Organisation Plans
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
                            ? 'Listed in the public catalogue'
                            : 'Hidden from the public catalogue'}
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
          title={selected ? 'Edit ' + selected.name : 'Create Organisation Plan'}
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
              const { planId, enabled, name, themeColor, tagline } = fields;
              const path = '/organisations/' + selected.slug;
              await api.patch(path, {
                name,
                themeColor,
                tagline,
                enabled: enabled === 'on',
                monthlyAiQuestionLimit:
                  fields.monthlyAiQuestionLimit === ''
                    ? null
                    : Number(fields.monthlyAiQuestionLimit),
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
      {panel?.kind === 'ai-history' && (
        <OrganisationAiUsageHistory
          key={selected.slug}
          organisation={selected}
          onClose={closePanel}
        />
      )}
      {panel?.kind === 'billing' && (
        <Dialog
          title={selected.name + ' Billing'}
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
