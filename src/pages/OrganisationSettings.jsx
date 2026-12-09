import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { resolveLogoUrl } from '../api/organisation-logo.js';
import { workspaceColor } from '../config/brand.js';
import { button, card, cn, control } from '../lib/ui.js';

export function Input({ label, ...props }) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <input className={cn(control, 'min-h-10 px-3')} required {...props} />
    </label>
  );
}
export function BrandFields({ brand = {} }) {
  const [logoUrl, setLogoUrl] = useState(brand.logoUrl ?? '');
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const fileInput = useRef(null);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function clearSelection() {
    fileInput.current.value = '';
    setPreview('');
    setError('');
  }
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
      <div className="grid min-w-0 gap-2">
        <input type="hidden" name="logoUrl" value={logoUrl} />
        <label className="grid gap-1 text-sm">
          Organisation logo
          <input
            ref={fileInput}
            className={cn(
              control,
              'min-w-0 p-2 file:mr-2 file:rounded-sm file:border-0 file:bg-primary-soft file:px-2 file:py-1 file:font-medium file:text-primary-ink',
            )}
            type="file"
            name="logoFile"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(event) => {
              const next = event.target.files[0];
              if (
                next &&
                (!/^image\/(png|jpeg|webp|gif)$/.test(next.type) ||
                  !next.size ||
                  next.size >= 10 * 1024 * 1024)
              ) {
                clearSelection();
                setError('Choose a non-empty PNG, JPEG, WebP or GIF under 10 MB.');
                return;
              }
              setPreview(next ? URL.createObjectURL(next) : '');
              setError('');
            }}
          />
          <span className="text-xs text-text-muted">PNG, JPEG, WebP or GIF, under 10 MB</span>
        </label>
        {error && (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        {(logoUrl || preview) && (
          <div className="flex flex-wrap items-center gap-2">
            <OrganisationLogo
              key={preview || logoUrl}
              url={preview || logoUrl}
              className="size-16"
              label={preview ? 'New logo preview' : 'Current logo'}
            />
            <button
              className={button('secondary', 'sm')}
              type="button"
              onClick={() => {
                clearSelection();
                if (!preview) setLogoUrl('');
              }}
            >
              {preview ? 'Discard selection' : 'Remove logo'}
            </button>
          </div>
        )}
      </div>
      <Input
        name="themeColor"
        label="Theme colour"
        defaultValue={workspaceColor(brand.themeColor)}
        type="color"
      />
    </>
  );
}

export function OrganisationLogo({ url, className = 'size-10', label = '' }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={cn(
        'relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-surface-muted text-primary-ink',
        className,
      )}
    >
      {url && !failed ? (
        <img
          src={url}
          alt={label}
          className="absolute inset-0 size-full object-contain p-1"
          onError={() => setFailed(true)}
        />
      ) : (
        <Building2 size={19} aria-hidden="true" />
      )}
    </span>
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
  async function save(e) {
    e.preventDefault();
    const { logoFile, logoUrl, ...fields } = Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    setMessage('');
    try {
      const { data } = await api.patch('/branding', {
        ...fields,
        logoUrl: await resolveLogoUrl({ logoFile, logoUrl }, '/branding/logo'),
      });
      client.setQueryData(['branding'], data);
      setMessage('Branding saved');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="mx-auto grid w-full max-w-xl gap-5 p-6">
      <h1>Organisation settings</h1>
      {brand.data && (
        <form className={card} onSubmit={save}>
          <fieldset className="grid gap-3" disabled={saving}>
            <BrandFields key={brand.data.logoUrl} brand={brand.data} />
            <button className={button()}>{saving ? 'Saving…' : 'Save branding'}</button>
          </fieldset>
        </form>
      )}
      <p role="status">{message || brand.error?.message || usage.error?.message}</p>
      {usage.data && <Usage data={usage.data} />}
    </div>
  );
}
