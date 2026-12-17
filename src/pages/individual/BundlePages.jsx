import { ArrowLeft, ArrowRight, Infinity as Lifetime, RotateCcw } from 'lucide-react';
import { TestAccess, IncludedTests } from './TestAccess.jsx';
import { bundleAction } from './login-action.js';
import { useLoginAction } from './useLoginAction.js';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { useEnrolMockExam } from '../../features/attempts/queries.js';
import { button, card, cardTitle, page, pageTitle, tag } from '../../lib/ui.js';
import { formatDateTime } from '../../lib/format.js';

import { money } from './bundle-price.js';
import { useBundles } from './useBundles.js';

const demo = import.meta.env.DEV && import.meta.env.VITE_BUNDLE_DEMO === 'true';
let checkoutScript;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => {
      checkoutScript = null;
      reject(new Error('Checkout could not load. Please retry.'));
    };
    document.head.append(script);
  });
  return checkoutScript;
}
function usePurchase(bundle) {
  const client = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async () => {
      const path = '/bundles/' + bundle.id;
      if (demo || bundle.preview) {
        if (
          !window.confirm(
            'Simulate a ' +
              money(bundle.amountMinor) +
              ' purchase of ' +
              bundle.name +
              '? No money will be charged.',
          )
        )
          return false;
        if (demo) await api.post(path + '/demo-purchase');
        else {
          const { data } = await api.post(path + '/checkout', { simulate: true });
          if (!data.simulated || data.status !== 'paid')
            throw new Error('Test purchase was not confirmed');
        }
        return true;
      }
      const { data: order } = await api.post(path + '/checkout');
      if (
        order.amount !== bundle.amountMinor ||
        order.testIds.join() !== bundle.tests.map((t) => t.mockId).join()
      )
        throw new Error('The bundle has changed. Review the refreshed details before paying.');
      await loadCheckout();
      const response = await new Promise((resolve) => {
        const checkout = new window.Razorpay({
          key: order.key,
          order_id: order.order_id,
          amount: order.amount,
          currency: order.currency,
          description: order.description,
          handler: resolve,
          modal: { ondismiss: () => resolve(null) },
        });
        checkout.open();
      });
      if (!response) return false;
      await api.post(path + '/verify', response);
      return true;
    },
    onSettled: async (success) => {
      await Promise.all(
        ['bundles', 'attempts'].map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
      if (success) navigate('/exam/bundles/' + bundle.id);
    },
  });
}

export function BundleSummary({ bundle, detail = false }) {
  const done = bundle.tests.filter((t) => t.completed).length;
  const trials = bundle.tests.filter((t) => t.access === 'trial').length;
  return (
    <>
      {bundle.thumbnailUrl && (
        <img
          className="aspect-video w-full bg-surface-muted object-contain"
          alt=""
          src={bundle.thumbnailUrl}
        />
      )}
      {!detail && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={cardTitle}>{bundle.name}</h2>
          <strong>{money(bundle.amountMinor)}</strong>
        </div>
      )}
      {bundle.categories?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {bundle.categories.map((c) => (
            <span key={c.id} className={tag}>
              {c.name}
            </span>
          ))}
        </div>
      )}
      {detail && (
        <>
          <h1 id="bundle-title">{bundle.name}</h1>
          <div className="ls-bundle-benefits">
            <span>
              <Lifetime size={17} aria-hidden="true" /> Lifetime access
            </span>
            <span>
              <RotateCcw size={14} aria-hidden="true" /> Unlimited retakes
            </span>
          </div>
        </>
      )}
      {bundle.description && (
        <p className="whitespace-pre-wrap text-sm text-text-muted">{bundle.description}</p>
      )}
      {!detail && (
        <p className="text-sm">
          {bundle.tests.length} tests · Lifetime access · Unlimited paid retakes
        </p>
      )}
      {bundle.preview && !bundle.purchase && (
        <p className="text-sm font-semibold">Test checkout enabled · No money will be charged.</p>
      )}
      {bundle.pending && (
        <p className="text-sm text-text-muted">
          Your open order reserves the price and tests shown here.
        </p>
      )}
      {bundle.purchase ? (
        <>
          <progress
            className="h-2 w-full"
            value={done}
            max={bundle.tests.length}
            aria-label="Bundle progress"
          />
          <p>
            {done} completed · {bundle.tests.length - done} remaining
          </p>
          <p className="break-all text-xs text-text-muted">
            {bundle.purchase.simulated ? 'Simulated purchase' : 'Purchased'}{' '}
            {formatDateTime(bundle.purchase.paidAt)} · {bundle.purchase.paymentId}
          </p>
        </>
      ) : (
        <span className={detail ? 'ls-trial-note' : tag}>
          {trials
            ? trials + ' free trial ' + (trials === 1 ? 'test' : 'tests') + ' · One attempt each'
            : 'No free trials remaining'}
        </span>
      )}
    </>
  );
}

export function BundleList({ owned = false }) {
  const query = useBundles(owned ? '/owned' : '');
  const [params, setParams] = useSearchParams();
  const all = query.data;
  const categories = new Map(
    all?.flatMap((b) => b.categories?.map((c) => [c.id, c.name]) ?? []) ?? [],
  );
  const category = categories.has(params.get('exam')) ? params.get('exam') : '';
  const search = params.get('q') || '';
  const term = search.trim().toLowerCase();
  const access = params.get('access') || '';
  function update(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  const rows = all?.filter((b) => {
    if (category && !b.categories?.some((c) => c.id === category)) return false;
    if (access === 'trial' && !b.tests.some((t) => t.access === 'trial')) return false;
    if (
      access === 'open' &&
      !b.tests.some((t) => ['trial', 'available', 'resume'].includes(t.access))
    )
      return false;
    return (
      !term ||
      [b.name, b.description, ...b.tests.map((t) => t.title)].some((text) =>
        text?.toLowerCase().includes(term),
      )
    );
  });
  return (
    <div className={page}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={pageTitle}>{owned ? 'My Bundles' : 'Explore Bundles'}</h1>
          <p className="text-sm text-text-muted">
            {owned
              ? 'Track your progress, resume a test or practise again.'
              : 'Compare test series and try a free mock before you buy.'}
          </p>
        </div>
        {!query.guest && (
          <Link className={button('secondary')} to={owned ? '/exam/bundles' : '/exam/my-bundles'}>
            {owned ? 'Explore Bundles' : 'My Bundles'}
          </Link>
        )}
      </header>
      {!owned && (
        <div className="ls-tools ls-bundle-filters">
          <label>
            <input
              type="search"
              aria-label="Search bundles and included tests"
              placeholder="Search bundles and included tests"
              value={search}
              onChange={(event) => update('q', event.target.value)}
            />
          </label>
          <select
            aria-label="Bundle access"
            value={access}
            onChange={(event) => update('access', event.target.value)}
          >
            <option value="">All bundles</option>
            <option value="trial">With free trials</option>
            {!query.guest && <option value="open">Available to me</option>}
          </select>
        </div>
      )}
      {categories.size > 0 && (
        <div className="ls-tabs">
          {[['', 'All exams'], ...categories].map(([id, name]) => (
            <button key={id} aria-pressed={category === id} onClick={() => update('exam', id)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <ErrorNotice title="Could not load bundles" error={query.error} onRetry={query.refetch} />
      {query.isPending && <p role="status">Loading bundles…</p>}
      {rows?.length === 0 && (
        <p className={card}>
          {all?.length ? (
            <button className="ls-link" onClick={() => setParams({})}>
              No matching bundles. Clear filters
            </button>
          ) : owned ? (
            'Your purchased bundles will appear here.'
          ) : (
            'No bundles are available for your academic profile.'
          )}
        </p>
      )}
      <BundleGrid rows={rows} />
    </div>
  );
}

export function BundleGrid({ rows }) {
  return (
    <div className="ls-grid">
      {rows?.map((b) => (
        <section key={b.id} className="ls-card">
          {b.thumbnailUrl ? (
            <img src={b.thumbnailUrl} alt="" />
          ) : (
            <div className="ls-pack">
              <span>{b.categories?.map((c) => c.name).join(' · ') || 'Practice'}</span>
              <strong>{b.tests.length} mock tests</strong>
              <small>
                {b.purchase
                  ? 'Purchased'
                  : b.tests.filter((t) => t.access === 'trial').length + ' free to try'}
              </small>
            </div>
          )}
          <div className="ls-body">
            <h2>{b.name}</h2>
            <p>
              {b.purchase
                ? b.tests.filter((t) => t.completed).length + ' of ' + b.tests.length + ' completed'
                : b.tests.length + ' tests · Lifetime access · Unlimited retakes'}
            </p>
            <IncludedTests bundle={b} />
            <Link className="ls-action" to={'/exam/bundles/' + b.id}>
              {b.purchase ? 'Continue practising' : 'View bundle · ' + money(b.amountMinor)}
            </Link>
          </div>
        </section>
      ))}
    </div>
  );
}

export function BundleDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [notice, setNotice] = useState(null);
  const chosen = params.get('test');
  const [trialOnly, setTrialOnly] = useState(false);
  const query = useBundles('/' + id);
  const b = query.data;
  const buy = usePurchase(b);
  const enrol = useEnrolMockExam();
  const navigate = useNavigate();
  function open(test) {
    const go = () => navigate('/exam/mock/' + test.mockId + '?bundle=' + id);
    if (test.access === 'resume') go();
    else enrol.mutate({ mockId: test.mockId, bundleId: id }, { onSuccess: go });
  }
  const loginFor = useLoginAction(!query.guest && !!b, (action) => {
    if (action.bundleId !== b.id) return;
    if (action.type === 'buy') {
      if (b.purchase) return;
      if (
        action.amount !== b.amountMinor ||
        action.tests.join() !== b.tests.map((t) => t.mockId).join()
      ) {
        setNotice(
          'The bundle changed while you signed in. Review the tests and price before buying.',
        );
        return;
      }
      buy.mutate();
    } else if (action.type === 'start') {
      const test = b.tests.find((t) => t.mockId === action.mockId);
      if (test && ['available', 'trial', 'resume'].includes(test.access)) open(test);
      else
        setNotice('This trial is unavailable or has already been used. Review your access below.');
    }
  });
  if (query.isPending) return <p role="status">Loading bundle…</p>;
  if (!b)
    return <ErrorNotice title="Bundle unavailable" error={query.error} onRetry={query.refetch} />;
  const trials = b.tests.filter((t) => t.access === 'trial').length;
  const filtered = trialOnly && trials > 0;
  return (
    <div className={page + ' ls-bundle-page'}>
      <Link className="ls-link" to={b.purchase ? '/exam/my-bundles' : '/exam/bundles'}>
        <ArrowLeft size={16} aria-hidden="true" />
        {b.purchase ? 'My Bundles' : 'Explore Bundles'}
      </Link>
      {notice && <p role="status">{notice}</p>}
      <div className="ls-detail">
        <section className="ls-bundle-info" aria-labelledby="bundle-title">
          <div className="ls-bundle-summary">
            <BundleSummary bundle={b} detail />
          </div>
          <div className="ls-bundle-checkout">
            <div>
              <span>Bundle price</span>
              <strong>{money(b.amountMinor)}</strong>
            </div>
            {!b.purchase && (
              <button
                type="button"
                className="ls-action"
                disabled={buy.isPending}
                onClick={() => (query.guest ? loginFor(bundleAction(b)) : buy.mutate())}
              >
                {buy.isPending
                  ? 'Opening checkout…'
                  : !query.guest && (demo || b.preview)
                    ? 'Simulate purchase'
                    : 'Buy Bundle'}
                {!buy.isPending && <ArrowRight size={17} aria-hidden="true" />}
              </button>
            )}
          </div>
          <ErrorNotice error={buy.error} title="Purchase not confirmed" onRetry={query.refetch} />
          <ErrorNotice error={enrol.error} title="Unable to open test" onRetry={query.refetch} />
        </section>
        <section className="ls-test-panel">
          <div className="ls-test-toolbar">
            <h2 id="included-tests">
              Included tests <span>({filtered ? trials : b.tests.length})</span>
            </h2>
            {trials > 0 && (
              <button type="button" aria-pressed={filtered} onClick={() => setTrialOnly(!filtered)}>
                {filtered ? 'Show all tests' : 'Free trials (' + trials + ')'}
              </button>
            )}
          </div>
          <ol className="ls-test-list" aria-labelledby="included-tests">
            {b.tests.map((t, i) => {
              if (filtered && t.access !== 'trial') return null;
              const locked = !['available', 'trial', 'resume'].includes(t.access);
              return (
                <li
                  key={t.mockId}
                  ref={
                    chosen === t.mockId
                      ? (el) => {
                          el?.scrollIntoView({ block: 'nearest' });
                        }
                      : undefined
                  }
                  className={card + (chosen === t.mockId ? ' ring-2 ring-primary' : '')}
                >
                  <div className="ls-test-row">
                    <div className="min-w-0 flex-[1_1_12rem]">
                      <div className="ls-test-meta">
                        <span>Test {String(i + 1).padStart(2, '0')}</span>
                        <TestAccess test={t} bundle={b} />
                      </div>
                      <h3 className={cardTitle}>{t.title}</h3>
                      <p className="text-sm text-text-muted">
                        {t.durationMinutes && t.durationMinutes + ' min'}
                        {t.completed && ' · Completed'}
                      </p>
                      {t.attemptId && (
                        <Link className="ls-link" to={'/exam/attempts/' + t.attemptId + '/done'}>
                          View result {t.score != null && ' · ' + t.score + '/' + t.maxScore}
                        </Link>
                      )}
                    </div>
                    {query.guest ? (
                      <button
                        className={locked ? 'ls-action ls-soft' : 'ls-action'}
                        onClick={() => loginFor(bundleAction(b, locked ? null : t.mockId))}
                      >
                        {locked ? 'Buy Bundle' : 'Start Test'}
                      </button>
                    ) : (
                      t.access !== 'hidden' && (
                        <button
                          className={locked ? 'ls-action ls-soft' : 'ls-action'}
                          disabled={buy.isPending || enrol.isPending}
                          onClick={() => (locked ? buy.mutate() : open(t))}
                        >
                          {locked
                            ? 'Unlock Bundle'
                            : t.access === 'resume'
                              ? 'Resume'
                              : t.access === 'trial'
                                ? 'Try free'
                                : t.completed
                                  ? 'Retake'
                                  : 'Start test'}
                        </button>
                      )
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}

export function TrialOffer({ mockId, bundleId }) {
  const { data } = useBundles('');
  const available = data?.filter(
    (b) =>
      !b.purchase && b.tests.some((t) => t.mockId === mockId && t.access === 'bundle_required'),
  );
  const b = bundleId ? available?.find((row) => row.id === bundleId) : available?.[0];
  const buy = usePurchase(b);
  if (!b)
    return (
      <Link to={'/exam/mock/' + mockId} className={button('secondary')}>
        Open test
      </Link>
    );
  return (
    <div className={card}>
      <strong>Ready to continue practising?</strong>
      <p>
        Unlock all {b.tests.length} tests in {b.name} for {money(b.amountMinor)}.
      </p>
      <button className={button('primary')} disabled={buy.isPending} onClick={() => buy.mutate()}>
        {demo || b.preview ? 'Simulate purchase' : 'Buy Complete Bundle'}
      </button>
      <ErrorNotice title="Purchase not confirmed" error={buy.error} />
    </div>
  );
}
