import { useId, useState } from 'react';
import { Link } from 'react-router';
import { button, cn, control, notice } from '../lib/ui.js';
import { BrandFields, Input } from './OrganisationSettings.jsx';
import { currencyScale } from '../lib/organisation-configuration.js';

function LimitField({ label, name, initialValue, type = 'number', min }) {
  const id = useId();
  const [unlimited, setUnlimited] = useState(initialValue == null);
  const [value, setValue] = useState(initialValue ?? '');
  return (
    <div className="flex min-w-0 flex-col justify-end gap-1 text-sm">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id}>{label}</label>
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs text-text-muted">
          <input
            type="checkbox"
            className="size-3.5 cursor-pointer accent-primary"
            aria-label={'Unlimited for ' + label}
            aria-controls={id}
            checked={unlimited}
            onChange={(event) => setUnlimited(event.target.checked)}
          />
          Unlimited
        </label>
      </div>
      <input
        id={id}
        name={name}
        type={type}
        min={min}
        max={type === 'number' ? 1000000 : undefined}
        required={!unlimited}
        disabled={unlimited}
        value={unlimited ? '' : value}
        onChange={(event) => setValue(event.target.value)}
        className={cn(
          control,
          'min-h-10 min-w-0 px-3 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-60',
        )}
      />
    </div>
  );
}

function OrganisationConfiguration({ organisation }) {
  const settings = organisation?.subscription;
  const currency = settings?.amountCurrency ?? 'INR';
  const scale = currencyScale(currency);
  return (
    <>
      <LimitField
        label="Active student limit"
        name="studentLimit"
        min="1"
        initialValue={settings?.studentLimit}
      />
      <LimitField
        label="Regular exams per UTC month"
        name="examLimit"
        min="1"
        initialValue={settings?.examLimit}
      />
      <LimitField
        label="Mock exams per UTC month"
        name="mockExamLimit"
        min="0"
        initialValue={settings?.mockExamLimit}
      />
      <LimitField
        label="AI-generated questions per UTC month"
        name="monthlyAiQuestionLimit"
        min="0"
        initialValue={organisation?.monthlyAiQuestionLimit}
      />
      <LimitField
        label="Access expiry (inclusive, UTC)"
        name="expiresOn"
        type="date"
        initialValue={settings?.expiresOn || null}
      />
      <Input
        label={'Amount (' + currency + ')'}
        name="amount"
        type="number"
        min="0"
        step={1 / scale}
        defaultValue={settings?.amountMinor == null ? '' : settings.amountMinor / scale}
      />
      <p className="col-span-full text-sm text-text-muted">
        Payments are handled externally. This amount is for tracking only. Enter 0 for free access.
      </p>
    </>
  );
}

export function PlatformOrganisationCreateForm({ onSubmit, busy, error }) {
  return (
    <form className="platform-organisation-create grid max-w-4xl gap-5" onSubmit={onSubmit}>
      <fieldset className="platform-fieldset">
        <legend>Organisation and Branding</legend>
        <Input
          name="slug"
          label="Login URL slug"
          placeholder="example-academy"
          pattern="[a-z](?:[a-z0-9]|-){0,47}"
        />
        <BrandFields />
      </fieldset>
      <fieldset className="platform-fieldset">
        <legend>First Administrator</legend>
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
        <legend>Limits and Payment</legend>
        <OrganisationConfiguration />
      </fieldset>
      {error && (
        <p className={notice.error} role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Link to="/organisations" className={button('secondary')}>
          Cancel
        </Link>
        <button type="submit" className={button('primary')} disabled={busy}>
          {busy ? 'Creating…' : 'Create organisation'}
        </button>
      </div>
    </form>
  );
}

export function PlatformOrganisationForm({ organisation, onSubmit, busy, error }) {
  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <fieldset className="platform-fieldset" disabled={busy}>
        <legend>Organisation Details</legend>
        <BrandFields brand={organisation} />
      </fieldset>
      <fieldset className="platform-fieldset" disabled={busy}>
        <legend>Access, Limits and Payment</legend>
        <OrganisationConfiguration organisation={organisation} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="enabled" defaultChecked={organisation.enabled !== false} />{' '}
          Organisation enabled
        </label>
      </fieldset>
      <p className="text-sm text-text-muted">
        Limits apply when saved. Disabling an organisation blocks sign-in and workspace access.
      </p>
      {error && (
        <p className={notice.error} role="alert">
          {error}
        </p>
      )}
      <button className={cn(button('primary'), 'justify-self-end')} disabled={busy}>
        {busy ? 'Saving…' : 'Save organisation'}
      </button>
    </form>
  );
}
