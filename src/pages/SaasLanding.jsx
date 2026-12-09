import { ArrowRight, Building2, CheckCircle2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { BRAND, DEFAULT_THEME_COLOR } from '../config/brand.js';
import { saasApi } from '../api/client.js';
import { INDIVIDUAL_LOGIN_PATH } from '../config/individual-navigation.js';
import { button, card, cn, notice } from '../lib/ui.js';
import { Input } from './OrganisationSettings.jsx';

export function SaasLanding() {
  const plans = useQuery({
    queryKey: ['public-plans'],
    queryFn: async () => (await saasApi.get('/plans')).data,
  });
  const [selected, setSelected] = useState(null);
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function register(event) {
    event.preventDefault();
    const { name, slug, fullName, email, password } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    setBusy(true);
    setError('');
    try {
      const { data } = await saasApi.post('/register', {
        planId: selected._id,
        name,
        slug,
        tagline: '',
        logoUrl: '',
        themeColor: DEFAULT_THEME_COLOR,
        owner: { fullName, email, password },
      });
      setCreated(data.loginPath);
    } catch (caught) {
      setError(Object.values(caught.fieldErrors ?? {}).join('. ') || caught.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-svh bg-bg">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href="/" aria-label={BRAND.name + ' home'} className="shrink-0">
            <img src={BRAND.wordmark} alt="" className="h-12 w-auto sm:h-14" />
          </a>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={INDIVIDUAL_LOGIN_PATH}
              className="text-sm font-medium text-accent-text hover:underline"
            >
              Individual sign-in
            </a>
            <a href="/platform" className="text-sm font-medium text-accent-text hover:underline">
              Platform sign-in
            </a>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid items-end gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <h1 className="max-w-[16ch] text-[clamp(2.25rem,6vw,4.5rem)] leading-none font-semibold tracking-[-0.06em]">
              Manage exams for your organisation
            </h1>
            <p className="mt-4 max-w-lg text-text-muted">
              Set up your workspace and share a dedicated sign-in page with staff and students.
            </p>
          </div>
          <form
            className={cn(card, 'saas-form')}
            onSubmit={(event) => {
              event.preventDefault();
              window.location.assign(
                '/' + encodeURIComponent(new FormData(event.currentTarget).get('slug')) + '/login',
              );
            }}
          >
            <h2 className="text-lg font-semibold">Open your organisation</h2>
            <div className="flex flex-wrap items-end gap-2">
              <Input
                name="slug"
                label="Organisation slug"
                pattern="[a-z](?:[a-z0-9]|-){0,47}"
                placeholder="your-school"
              />
              <button className={cn(button('secondary'), 'gap-2')}>
                Continue <ArrowRight size={15} />
              </button>
            </div>
          </form>
        </div>
        {created ? (
          <section className={card} aria-live="polite">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <CheckCircle2 className="text-success" /> Your organisation is ready
            </h2>
            <p>Share this URL with your staff and students.</p>
            <a className="font-semibold break-all text-accent-text underline" href={created}>
              {window.location.origin + created}
            </a>
            <a className={cn(button('primary'), 'self-start')} href={created}>
              Open sign-in page
            </a>
          </section>
        ) : selected ? (
          <form className={cn(card, 'saas-form max-w-2xl')} onSubmit={register}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Register on {selected.name}</h2>
              <button
                type="button"
                className={button('secondary', 'sm')}
                disabled={busy}
                onClick={() => {
                  setSelected(null);
                  setError('');
                }}
              >
                Change plan
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input name="name" label="Organisation name" maxLength={100} />
              <Input
                name="slug"
                label="Login URL slug"
                pattern="[a-z](?:[a-z0-9]|-){0,47}"
                placeholder="your-school"
              />
              <Input name="fullName" label="Administrator name" autoComplete="name" />
              <Input name="email" label="Administrator email" type="email" autoComplete="email" />
              <Input
                name="password"
                label="Administrator password"
                type="password"
                autoComplete="new-password"
                minLength={10}
              />
            </div>
            <p className="text-sm text-text-muted">
              Use at least 10 characters with uppercase, lowercase, and a number.
            </p>
            {error && (
              <p className={notice.error} role="alert">
                {error}
              </p>
            )}
            <button className={cn(button('primary'), 'self-start')} disabled={busy}>
              {busy ? 'Creating?' : 'Create organisation'}
            </button>
          </form>
        ) : (
          <section className="grid gap-4" aria-labelledby="plans">
            <h2 id="plans" className="text-2xl font-semibold tracking-tight">
              Choose a plan
            </h2>
            {plans.isPending && <p role="status">Loading plans?</p>}
            {plans.error && <p role="alert">{plans.error.message}</p>}
            {plans.data?.length === 0 && (
              <p className="text-text-muted">Self-registration is currently closed.</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {plans.data?.map((plan) => {
                const formatter = new Intl.NumberFormat(undefined, {
                  style: 'currency',
                  currency: plan.currency,
                });
                const factor = 10 ** formatter.resolvedOptions().maximumFractionDigits;
                return (
                  <article className={card} key={plan._id}>
                    <Building2 className="text-primary-ink" aria-hidden="true" />
                    <h3 className="text-xl font-semibold">{plan.name}</h3>
                    <ul className="grid gap-2 text-sm text-text-muted">
                      <li>Up to {plan.studentLimit} active students</li>
                      <li>Up to {plan.examLimit} regular exams per UTC month</li>
                      <li>{formatter.format(plan.studentRate / factor)} per peak student seat</li>
                      <li>{formatter.format(plan.examRate / factor)} per published regular exam</li>
                    </ul>
                    <button
                      className={cn(button('primary'), 'mt-auto self-start')}
                      onClick={() => setSelected(plan)}
                    >
                      Choose {plan.name}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
