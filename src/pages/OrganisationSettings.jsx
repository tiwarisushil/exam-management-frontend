import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import {
  logoFileError,
  organisationLogoAccept,
  uploadOrganisationLogo,
} from '../api/organisation-logo.js';
import { workspaceColor } from '../config/brand.js';
import {
  DEFAULT_LOGIN_ACCENT_COLOR,
  DEFAULT_LOGIN_PANEL_COLOR,
  organisationLoginPresentation,
} from '../config/organisation-login.js';
import { button, card, cn, control } from '../lib/ui.js';
import { AuthLayout } from './AuthLayout.jsx';
import { PasswordSignInForm } from './PasswordSignInForm.jsx';

export function Input({ label, ...props }) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <input className={cn(control, 'min-h-10 px-3')} required {...props} />
    </label>
  );
}
export function BrandFields({ brand = {} }) {
  return (
    <>
      <Input name="name" label="Organisation name" defaultValue={brand.name} maxLength={100} />
      <Input
        name="tagline"
        label="Login tagline"
        defaultValue={brand.tagline}
        required={false}
        maxLength={180}
      />
      <Input
        name="themeColor"
        label="Theme colour"
        defaultValue={workspaceColor(brand.themeColor)}
        type="color"
      />
    </>
  );
}

export function Usage({ data }) {
  const money = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: data.price.currency,
  });
  const divisor = 10 ** money.resolvedOptions().maximumFractionDigits;
  return (
    <section className={card}>
      <h2>Usage for {data.month} (UTC)</h2>
      <p>
        {data.peakSeats} peak active students and {data.exams} regular exams first published
      </p>
      <p>
        {data.price.externalSettlement
          ? 'Settled outside the platform'
          : money.format(data.amountMinor / divisor)}
      </p>
    </section>
  );
}

function readBranding(form) {
  const { title, message, panelColor, accentColor, ...branding } = Object.fromEntries(
    new FormData(form),
  );
  return { ...branding, loginPage: { title, message, panelColor, accentColor } };
}

// The sign-in page is laid out at this desktop size, then scaled to the card.
const PREVIEW_WIDTH = 1040;
const PREVIEW_HEIGHT = 640;

function useFitScale() {
  const ref = useRef(null);
  const [scale, setScale] = useState(0.45);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setScale(Math.min(1, element.clientWidth / PREVIEW_WIDTH));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, scale];
}

/**
 * Renders the real sign-in page (same layout, form and styles as /login) with
 * the unsaved branding, so admins see exactly what students will see.
 * It is inert: nothing inside can be focused, clicked or submitted.
 */
function LoginPagePreview({ branding, fallbackName, logoUrl }) {
  const name = branding.name.trim() || fallbackName;
  const presentation = organisationLoginPresentation(name, branding.loginPage);
  const [frame, scale] = useFitScale();

  return (
    <section className={cn(card, 'lg:sticky lg:top-4')} aria-labelledby="login-preview-title">
      <div>
        <h2 className="font-semibold" id="login-preview-title">
          Sign-In Preview
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          How your sign-in page looks on a computer. Changes show here before you save.
        </p>
      </div>
      <div
        ref={frame}
        className="organisation-login-preview"
        style={{ height: PREVIEW_HEIGHT * scale }}
        role="img"
        aria-label={`Sign-in page preview: ${name}, ${presentation.title}. ${presentation.message}`}
      >
        <div
          className="organisation-login-preview__stage"
          style={{ width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT, transform: `scale(${scale})` }}
          inert
          aria-hidden="true"
        >
          <AuthLayout
            title={presentation.title}
            description={presentation.message}
            appearance={presentation.style}
            brand={{ name, description: branding.tagline?.trim() }}
            logoUrl={logoUrl}
            showHomeLink
          >
            <PasswordSignInForm
              onSubmit={() => {}}
              recovery={<span className="auth-page__recovery">Forgot password?</span>}
            />
          </AuthLayout>
        </div>
      </div>
    </section>
  );
}

export function OrganisationSettings() {
  const client = useQueryClient();
  const brand = useQuery({
    queryKey: ['branding'],
    queryFn: async () => (await api.get('/branding', { auth: false })).data,
  });
  const usage = useQuery({
    queryKey: ['billing'],
    queryFn: async () => (await api.get('/billing')).data,
  });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(null);
  const [logoChange, setLogoChange] = useState(null);
  const logoInput = useRef(null);
  const uploadedLogo = useRef(null);
  const logoPreview = logoChange?.preview;

  useEffect(() => {
    if (logoPreview) return () => URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);

  function clearLogoInput() {
    if (logoInput.current) logoInput.current.value = '';
    uploadedLogo.current = null;
  }

  function chooseLogo(event) {
    const file = event.currentTarget.files[0];
    if (!file) return;
    uploadedLogo.current = null;
    const error = logoFileError(file);
    if (error) {
      clearLogoInput();
      setLogoChange({ error });
      return;
    }
    setLogoChange({ file, preview: URL.createObjectURL(file) });
  }

  function changeStoredLogo(remove) {
    clearLogoInput();
    setLogoChange(remove ? { remove: true } : null);
  }

  async function save(e) {
    e.preventDefault();
    if (saving || logoChange?.error) return;
    const fields = readBranding(e.currentTarget);
    setSaving(true);
    setMessage('');
    try {
      if (logoChange?.file) {
        uploadedLogo.current ??= await uploadOrganisationLogo(logoChange.file);
        fields.logoUrl = uploadedLogo.current;
      } else if (logoChange?.remove) {
        fields.logoUrl = '';
      }
      const { data } = await api.patch('/branding', fields);
      await client.cancelQueries({ queryKey: ['branding'] });
      client.setQueryData(['branding'], data);
      setDraft(null);
      changeStoredLogo(false);
      setMessage('Branding saved');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-5 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Organisation Settings</h1>
      {brand.data && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <form
            className={card}
            onSubmit={save}
            onChange={(event) => setDraft(readBranding(event.currentTarget))}
          >
            <fieldset className="grid gap-5" disabled={saving}>
              <fieldset className="grid gap-3">
                <legend className="mb-2 font-semibold">Organisation Branding</legend>
                <BrandFields brand={brand.data} />
              </fieldset>
              <fieldset className="grid gap-3 border-t border-border pt-3">
                <legend className="pr-2 font-semibold">Sign-In Page</legend>
                <label className="grid gap-1 text-sm">
                  Sign-in logo
                  <input
                    ref={logoInput}
                    type="file"
                    accept={organisationLogoAccept}
                    className={cn(
                      control,
                      'w-full p-2 file:mr-2 file:border-0 file:bg-primary-soft file:px-2 file:py-1',
                    )}
                    onChange={chooseLogo}
                  />
                  <span className="text-xs text-text-muted">
                    PNG, JPEG, WebP or GIF, under 10 MB.
                  </span>
                </label>
                {logoChange?.error && (
                  <p className="text-sm text-danger" role="alert">
                    {logoChange.error}
                  </p>
                )}
                {(brand.data.logoUrl || logoChange) && (
                  <div className="flex flex-wrap gap-2">
                    {brand.data.logoUrl && !logoChange?.remove && (
                      <button
                        type="button"
                        className={button('secondary', 'sm')}
                        onClick={() => changeStoredLogo(true)}
                      >
                        Remove logo
                      </button>
                    )}
                    {logoChange && (
                      <button
                        type="button"
                        className={button('secondary', 'sm')}
                        onClick={() => changeStoredLogo(false)}
                      >
                        Cancel logo change
                      </button>
                    )}
                  </div>
                )}
                <Input
                  label="Sign-in heading"
                  name="title"
                  defaultValue={brand.data.loginPage?.title}
                  placeholder="Sign in"
                  maxLength={60}
                  required={false}
                />
                <Input
                  label="Sign-in instructions"
                  name="message"
                  defaultValue={brand.data.loginPage?.message}
                  maxLength={160}
                  required={false}
                />
                <p className="text-xs text-text-muted">
                  Leave the heading or instructions blank to use the default.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Side panel colour"
                    name="panelColor"
                    type="color"
                    defaultValue={brand.data.loginPage?.panelColor || DEFAULT_LOGIN_PANEL_COLOR}
                  />
                  <Input
                    label="Sign-in button colour"
                    name="accentColor"
                    type="color"
                    defaultValue={brand.data.loginPage?.accentColor || DEFAULT_LOGIN_ACCENT_COLOR}
                  />
                </div>
              </fieldset>
              <button
                type="submit"
                className={button('primary')}
                disabled={Boolean(logoChange?.error)}
              >
                {saving ? 'Saving…' : 'Save branding'}
              </button>
            </fieldset>
          </form>
          <LoginPagePreview
            branding={draft ?? brand.data}
            fallbackName={brand.data.name}
            logoUrl={logoChange?.remove ? '' : (logoPreview ?? brand.data.logoUrl)}
          />
        </div>
      )}
      <p role="status">{message || brand.error?.message || usage.error?.message}</p>
      {usage.data && <Usage data={usage.data} />}
    </div>
  );
}
