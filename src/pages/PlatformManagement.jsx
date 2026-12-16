import { useState } from 'react';
import { Link } from 'react-router';
import { Field } from '../components/Field.jsx';
import { button, cn, notice } from '../lib/ui.js';
import { BrandFields, Input } from './OrganisationSettings.jsx';
import { currencyScale } from '../lib/custom-plan.js';

export function CustomPlanFields({ plan, subscription }) {
  const scale = currencyScale(plan.currency);
  return (
    <>
      <Input
        label="Allowed regular exams per month"
        name="examLimit"
        type="number"
        min="1"
        max="1000000"
        defaultValue={subscription?.examLimit ?? plan.examLimit ?? ''}
      />
      <Input
        label="Allowed active students"
        name="studentLimit"
        type="number"
        min="1"
        max="1000000"
        defaultValue={subscription?.studentLimit ?? plan.studentLimit ?? ''}
      />
      <label className="grid gap-1 text-sm">
        Price interval
        <select
          className="h-10 border border-border-strong bg-surface px-2"
          name="priceInterval"
          defaultValue={subscription?.priceInterval ?? 'monthly'}
        >
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </select>
      </label>
      <Input
        label={`Fixed price (${plan.currency}, optional)`}
        name="amount"
        type="number"
        min="0"
        max={100_000_000 / scale}
        step={1 / scale}
        required={false}
        defaultValue={
          subscription?.amountMinor != null && subscription.amountCurrency === plan.currency
            ? subscription.amountMinor / scale
            : ''
        }
      />
      <Input
        label="Expiry date (inclusive, UTC)"
        name="expiresOn"
        type="date"
        min={new Date().toISOString().slice(0, 10)}
        defaultValue={subscription?.expiresOn ?? ''}
      />
      <p className="col-span-full text-sm text-text-muted">
        Payments are settled outside the platform.
      </p>
    </>
  );
}

export function PlatformOrganisationCreateForm({ plans, onSubmit, busy, error }) {
  const [planId, setPlanId] = useState('');
  const selectedPlan = plans.find((plan) => plan._id === planId);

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
        <legend>Subscription Plan</legend>
        <Field label="Subscription plan" className="col-span-full [&>label]:sr-only">
          {(props) => (
            <select
              {...props}
              name="planId"
              className="h-10 border border-border-strong bg-surface px-2"
              required
              value={planId}
              onChange={(event) => setPlanId(event.target.value)}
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
          )}
        </Field>
        {selectedPlan?.tier === 'custom' && (
          <CustomPlanFields key={selectedPlan._id} plan={selectedPlan} />
        )}
        <Input
          label="AI-generated questions per UTC month"
          name="monthlyAiQuestionLimit"
          type="number"
          min="0"
          max="1000000"
          step="1"
        />
        <p className="col-span-full text-sm text-text-muted">
          Each generated question counts once. Enter 0 to disable AI generation for this
          organisation.
        </p>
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

export function PlatformPlanForm({ plan, onSubmit, busy, error }) {
  const [tier, setTier] = useState(plan?.tier ?? 'basic');
  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <fieldset className="platform-fieldset">
        <legend>Plan and Limits</legend>
        <Input
          label="Plan name"
          name="name"
          defaultValue={plan?.name}
          placeholder="Basic"
          maxLength={80}
          minLength={2}
        />
        <label className="grid gap-1 text-sm">
          Tier
          <select
            name="tier"
            className="h-10 border border-border-strong bg-surface px-2"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
          >
            <option value="basic">Basic</option>
            <option value="pro">Pro</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <Input
          label="Active student limit"
          name="studentLimit"
          type="number"
          min="1"
          max="1000000"
          required={tier !== 'custom'}
          defaultValue={plan?.studentLimit ?? ''}
        />
        <Input
          label="Regular exams per UTC month"
          name="examLimit"
          type="number"
          min="1"
          max="1000000"
          required={tier !== 'custom'}
          defaultValue={plan?.examLimit ?? ''}
        />
        {tier === 'custom' && (
          <p className="col-span-full text-sm text-text-muted">
            Leave a limit blank for unlimited use. Assign Custom plans from the organisation
            directory.
          </p>
        )}
      </fieldset>
      <fieldset className="platform-fieldset">
        <legend>Usage Rates</legend>
        <Input
          label="Currency code"
          name="currency"
          pattern="[A-Z]{3}"
          defaultValue={plan?.currency ?? 'INR'}
        />
        <Input
          label="Student rate in minor units"
          name="studentRate"
          type="number"
          min="0"
          max="100000000"
          defaultValue={plan?.studentRate ?? 0}
        />
        <Input
          label="Regular exam rate in minor units"
          name="examRate"
          type="number"
          min="0"
          max="100000000"
          defaultValue={plan?.examRate ?? 0}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="available" defaultChecked={plan?.available ?? true} /> List
          this plan in the public catalogue (Basic and Pro only)
        </label>
      </fieldset>
      {error && (
        <p className={notice.error} role="alert">
          {error}
        </p>
      )}
      <button className={cn(button('primary'), 'justify-self-end')} disabled={busy}>
        {busy ? 'Saving?' : 'Save plan'}
      </button>
    </form>
  );
}

export function PlatformOrganisationForm({ organisation, plans, onSubmit, busy, error }) {
  const [planId, setPlanId] = useState('');
  const plan = plans.find((item) => item._id === planId);
  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <fieldset className="platform-fieldset" disabled={busy}>
        <legend>Organisation Details</legend>
        <BrandFields brand={organisation} />
      </fieldset>
      <fieldset className="platform-fieldset" disabled={busy}>
        <legend>Access and Subscription</legend>
        <label className="grid gap-1 text-sm">
          Assign a plan
          <select
            className="h-10 border border-border-strong bg-surface px-2"
            name="planId"
            value={planId}
            onChange={(event) => setPlanId(event.target.value)}
          >
            <option value="">Keep {organisation.subscription?.name ?? 'current billing'}</option>
            {plans.map((plan) => (
              <option key={plan._id} value={plan._id}>
                {plan.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="enabled" defaultChecked={organisation.enabled !== false} />{' '}
          Organisation enabled
        </label>
        <Input
          label="AI-generated questions per UTC month"
          name="monthlyAiQuestionLimit"
          type="number"
          min="0"
          max="1000000"
          step="1"
          required={false}
          defaultValue={organisation.monthlyAiQuestionLimit ?? ''}
        />
        <p className="col-span-full text-sm text-text-muted">
          Leave blank for unlimited generation or enter 0 to disable it.
        </p>
        {plan?.tier === 'custom' && (
          <CustomPlanFields
            key={planId}
            plan={plan}
            subscription={
              organisation.subscription?.planId === planId ? organisation.subscription : undefined
            }
          />
        )}
      </fieldset>
      <p className="text-sm text-text-muted">
        Plan limits apply when saved. New rates begin next month. Disabling an organisation blocks
        sign-in and workspace access.
      </p>
      {error && (
        <p className={notice.error} role="alert">
          {error}
        </p>
      )}
      <button className={cn(button('primary'), 'justify-self-end')} disabled={busy}>
        {busy ? 'Saving?' : 'Save organisation'}
      </button>
    </form>
  );
}
