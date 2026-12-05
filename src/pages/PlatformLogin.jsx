import { Breadcrumbs } from '../layout/Breadcrumbs.jsx';
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

import { Field } from '../components/Field.jsx';
import { button, cn, control, iconButtonSm, notice } from '../lib/ui.js';

export function PlatformLogin({ onSubmit, busy, message }) {
  const [showPassword, setShowPassword] = useState(false);
  const input = cn(control, 'h-12 rounded-xl px-4 text-base');

  return (
    <main className="relative isolate grid min-h-svh place-items-center overflow-hidden bg-[#101524] px-5 py-10 text-white sm:px-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_18%_22%,#303b72_0%,transparent_54%),radial-gradient(ellipse_at_85%_90%,#19394a_0%,transparent_52%)]"
      />
      <div className="grid w-full max-w-[27rem] grid-cols-[minmax(0,1fr)] items-center gap-8 lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-16">
        <section className="grid justify-items-start gap-4 lg:gap-6">
          <div className="grid size-12 place-items-center rounded-2xl border border-white/20 bg-white/10 text-[#d7deff]">
            <ShieldCheck size={24} aria-hidden="true" />
          </div>
          <h1 className="max-w-[12ch] text-4xl leading-[1.05] font-semibold tracking-[-0.055em] [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl">
            Platform administration
          </h1>
          <p className="max-w-[34ch] text-sm leading-relaxed text-[#c7d0e5] sm:text-base">
            Manage organisations, pricing, and billing with your Super-admin account.
          </p>
        </section>
        <section
          className="rounded-3xl bg-white p-6 text-text shadow-2xl shadow-black/30 sm:p-9"
          aria-labelledby="platform-sign-in"
        >
          <Breadcrumbs area="platform-auth" />
          <h2 id="platform-sign-in" className="text-2xl font-bold tracking-[-0.035em]">
            Super-admin sign-in
          </h2>
          <form className="mt-6 grid gap-4" onSubmit={onSubmit}>
            <Field label="Email">
              {(field) => (
                <input
                  {...field}
                  className={input}
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                />
              )}
            </Field>
            <Field label="Password">
              {(field) => (
                <div className="relative flex items-center">
                  <input
                    {...field}
                    className={cn(input, 'pr-12')}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className={cn(iconButtonSm, 'absolute right-1.5 size-9')}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((shown) => !shown)}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              )}
            </Field>
            {message && (
              <p role="alert" className={notice.error}>
                {message}
              </p>
            )}
            <button
              className={cn(button('primary', 'lg'), 'mt-1 h-12 justify-center gap-2 rounded-xl')}
              disabled={busy}
            >
              {busy ? 'Signing inâ€¦' : 'Sign in to platform'}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
          <div className="mt-6 border-t border-border pt-5">
            <a
              className="inline-flex items-center gap-2 text-sm font-semibold text-accent-text hover:underline"
              href="/"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Go to organisation sign-in
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
