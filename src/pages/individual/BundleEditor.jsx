import { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Check, Plus, X } from 'lucide-react';
import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { button, card, cardTitle, input, select, tag } from '../../lib/ui.js';
import { BundleSummary } from './BundlePages.jsx';
import {
  useThumbnailSelection,
  THUMBNAIL_TYPES,
} from '../../features/exams/useThumbnailSelection.js';
import {
  bundleDraft,
  bundlePayload,
  bundleRequestBody,
  publishingIssues,
} from './bundle-editor.js';
import { money } from './bundle-price.js';

const steps = ['Details', 'Mock tests', 'Review'];
const row = 'flex flex-wrap items-center justify-between gap-3';
const hint = 'text-sm text-text-muted';

export function BundleEditor({ initial, categories, mocks, save, close }) {
  const [draft, setDraft] = useState(() => bundleDraft(initial));
  const thumbnail = useThumbnailSelection();
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState(initial.status ?? 'published');
  const heading = useRef(null);
  const titles = new Map(mocks.map((m) => [m._id, m.title]));
  const payload = bundlePayload(draft, status);
  const issues = publishingIssues(payload, titles);
  const trials = draft.tests.filter((t) => t.trial).length;
  const canDraft = !initial._id || initial.status === 'draft';
  const update = (key, value) => {
    save.reset();
    setDraft((previous) => ({ ...previous, [key]: value }));
  };
  function go(index) {
    setStep(index);
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: 'nearest' });
  }
  function submit(nextStatus) {
    if (save.isPending || draft.name.trim().length < 2) return;
    if (nextStatus === 'published' && issues.length) return;
    save.mutate({
      id: initial._id,
      body: bundleRequestBody(bundlePayload(draft, nextStatus), thumbnail.file),
    });
  }
  return (
    <form
      className={card}
      onSubmit={(event) => {
        event.preventDefault();
        if (save.isPending || thumbnail.error) return;
        if (step < 2) go(step + 1);
        else submit(status);
      }}
    >
      <div className={row}>
        <h2 ref={heading} tabIndex={-1} className={cardTitle + ' outline-none'}>
          {initial._id ? 'Edit bundle' : 'Create bundle'}
        </h2>
        <button type="button" className={button()} disabled={save.isPending} onClick={close}>
          Cancel
        </button>
      </div>
      <ol className="grid grid-cols-3 gap-1 text-sm font-semibold">
        {steps.map((label, i) => (
          <li
            key={label}
            aria-current={step === i ? 'step' : undefined}
            className={
              'flex items-center gap-2 border-b-2 px-2 py-3 sm:px-4 ' +
              (step === i
                ? 'border-primary bg-primary-soft text-primary-ink'
                : 'border-border bg-surface-muted text-text-muted')
            }
          >
            <span className="grid size-6 shrink-0 place-items-center border border-current text-xs">
              {step > i ? <Check size={16} aria-hidden="true" /> : i + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>
      <fieldset disabled={save.isPending} className="grid min-w-0 gap-4">
        {step === 0 && (
          <Details thumbnail={thumbnail} draft={draft} categories={categories} update={update} />
        )}
        {step === 1 && (
          <TestPicker
            tests={draft.tests}
            mocks={mocks}
            titles={titles}
            change={(value) => update('tests', value)}
          />
        )}
        {step === 2 && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(260px,2fr)_3fr]">
            <section className={card}>
              <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                Learner preview
              </p>
              <BundleSummary
                bundle={{
                  ...payload,
                  thumbnailUrl: thumbnail.previewUrl ?? draft.thumbnailUrl,
                  categories: categories.filter((c) => draft.categoryIds.includes(c._id)),
                  tests: draft.tests.map((t) => ({
                    ...t,
                    access: t.trial ? 'trial' : 'bundle_required',
                  })),
                }}
              />
              <p className={hint}>
                {draft.classIds.length + draft.boardIds.length
                  ? draft.classIds.length + ' classes · ' + draft.boardIds.length + ' boards'
                  : 'No class or board restrictions'}
              </p>
              <button type="button" className={button()} onClick={() => go(0)}>
                Edit details
              </button>
            </section>
            <section className="grid min-w-0 gap-4">
              <div className={row}>
                <h3 className={cardTitle}>Included tests ({draft.tests.length})</h3>
                <button type="button" className={button('secondary', 'sm')} onClick={() => go(1)}>
                  Edit tests
                </button>
              </div>
              <ol className="max-h-72 divide-y divide-border overflow-auto border border-border">
                {draft.tests.map((t, i) => (
                  <li key={t.mockId} className={row + ' p-3'}>
                    <span>
                      {i + 1}. {titles.get(t.mockId) ?? 'Unavailable test'}
                    </span>
                    <span className={tag}>{t.trial ? 'Free trial' : 'Paid'}</span>
                  </li>
                ))}
              </ol>
              {initial._id && (
                <label>
                  Bundle status
                  <select
                    className={select}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
              )}
              {status === 'published' && (
                <p className={hint}>
                  Publishing reserves these tests for bundles, even if you remove them later.
                  Existing buyers keep their original tests.
                </p>
              )}
              {status === 'archived' && (
                <p className={hint}>
                  New learners will no longer see this bundle. Existing buyers keep access.
                </p>
              )}
              {status === 'published' && issues.length > 0 && (
                <div
                  role="alert"
                  className="border border-warning-border bg-warning-soft p-4 text-warning-ink"
                >
                  <strong>Before publishing</strong>
                  <ul className="list-disc pl-5">
                    {issues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        )}
      </fieldset>
      <ErrorNotice title="Could not save bundle" error={save.error} />
      <div
        className={
          row + ' sticky bottom-0 z-10 -mx-5 -mb-5 border-t border-border bg-surface px-5 py-3'
        }
      >
        <p className={hint} aria-live="polite">
          {draft.tests.length} tests · {trials} free · {draft.tests.length - trials} paid ·{' '}
          {draft.price ? money(payload.amountMinor) : 'Price unset'}
        </p>
        <div className="flex flex-wrap gap-2">
          {step > 0 && (
            <button
              type="button"
              disabled={save.isPending}
              className={button()}
              onClick={() => go(step - 1)}
            >
              Back
            </button>
          )}
          {canDraft && (step < 2 || status !== 'draft') && (
            <button
              type="button"
              className={button()}
              disabled={save.isPending || !!thumbnail.error || draft.name.trim().length < 2}
              onClick={(e) => {
                if (e.currentTarget.form.reportValidity()) submit('draft');
              }}
            >
              Save draft
            </button>
          )}
          <button
            key={step}
            type="submit"
            className={button('primary')}
            disabled={
              save.isPending ||
              !!thumbnail.error ||
              (step === 2 && status === 'published' && issues.length > 0)
            }
          >
            {save.isPending
              ? 'Saving…'
              : step === 0
                ? 'Choose tests'
                : step === 1
                  ? 'Review bundle'
                  : status === 'archived'
                    ? 'Archive bundle'
                    : status === 'draft'
                      ? 'Save draft'
                      : initial.status === 'published'
                        ? 'Update published bundle'
                        : 'Publish bundle'}
          </button>
        </div>
      </div>
    </form>
  );
}

function Details({ draft, categories, update, thumbnail }) {
  const curriculum = useQuery({
    queryKey: ['platform-curriculum'],
    queryFn: async () => (await api.get('/curriculum')).data,
  });
  function choices(field, rows) {
    return rows.map((c) => {
      const checked = draft[field].includes(c._id);
      return (
        <label
          key={c._id}
          className={
            'flex cursor-pointer items-center gap-2 border px-3 py-2 ' +
            (checked ? 'border-primary bg-primary-soft' : 'border-border')
          }
        >
          <input
            type="checkbox"
            checked={checked}
            onChange={() =>
              update(
                field,
                checked ? draft[field].filter((id) => id !== c._id) : [...draft[field], c._id],
              )
            }
          />
          {c.name}
          {field === 'categoryIds' && !c.active ? ' (hidden)' : ''}
        </label>
      );
    });
  }
  const targets = draft.classIds.length + draft.boardIds.length;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <label>
          Bundle name
          <input
            className={input}
            required
            pattern=".*\S.*\S.*"
            title="Enter at least two non-space characters"
            maxLength={160}
            placeholder="JEE Main 2027 Practice Series"
            value={draft.name}
            onChange={(e) => update('name', e.target.value)}
          />
        </label>
        <label>
          One-time price (₹)
          <input
            className={input}
            type="number"
            min="0"
            max="1000000"
            step="0.01"
            placeholder="499"
            value={draft.price}
            onChange={(e) => update('price', e.target.value)}
          />
        </label>
      </div>
      <fieldset className="grid gap-2">
        <legend className={cardTitle}>Exam categories</legend>
        <p className={hint}>
          Choose the exams this bundle appears under. Leave blank to list it only under All exams.
        </p>
        <div className="flex flex-wrap gap-2">{choices('categoryIds', categories)}</div>
      </fieldset>
      <label>
        Description
        <textarea
          className={input + ' min-h-20 py-2'}
          placeholder="What will learners practise?"
          maxLength={5000}
          value={draft.description}
          onChange={(e) => update('description', e.target.value)}
        />
      </label>
      <div className="flex flex-wrap items-center gap-4 border border-border p-4">
        {(thumbnail.previewUrl || draft.thumbnailUrl) && (
          <img
            className="aspect-video w-52 max-w-full border border-border bg-surface-muted object-contain"
            src={thumbnail.previewUrl ?? draft.thumbnailUrl}
            alt="Bundle thumbnail preview"
          />
        )}
        <div className="grid min-w-0 flex-1 basis-64 gap-2">
          <label className="font-semibold" htmlFor="bundle-thumbnail">
            Bundle thumbnail (optional)
          </label>
          <p id="bundle-thumbnail-help" className={hint}>
            Use a 16:9 image. PNG, JPEG, WebP or GIF up to 5 MB.
          </p>
          <input
            id="bundle-thumbnail"
            ref={thumbnail.inputRef}
            type="file"
            aria-describedby="bundle-thumbnail-help"
            aria-invalid={!!thumbnail.error}
            className="min-w-0 w-full text-sm file:mr-3 file:cursor-pointer file:border file:border-border file:bg-surface-muted file:px-3 file:py-2"
            accept={THUMBNAIL_TYPES.join(',')}
            onChange={thumbnail.choose}
          />
          {thumbnail.error && (
            <p role="alert" className="text-danger">
              {thumbnail.error}
            </p>
          )}
          {thumbnail.file && (
            <p className="wrap-anywhere text-xs text-text-muted">
              {thumbnail.file.name} · Uploads when you save
            </p>
          )}
          {thumbnail.file || thumbnail.error ? (
            <button
              type="button"
              className={button('secondary', 'sm') + ' justify-self-start'}
              onClick={thumbnail.clear}
            >
              Discard selection
            </button>
          ) : (
            draft.thumbnailUrl && (
              <button
                type="button"
                className={button('dangerText', 'sm') + ' justify-self-start'}
                onClick={() => update('thumbnailUrl', '')}
              >
                Remove thumbnail
              </button>
            )
          )}
        </div>
      </div>
      <details className="border border-border p-4">
        <summary className="cursor-pointer font-semibold">
          Class and board filters · {targets ? targets + ' selected' : 'All eligible learners'}
        </summary>
        <p className={hint + ' my-3'}>
          Learners must match a selected class or board and qualify for every included test.
        </p>
        <ErrorNotice
          title="Could not load curriculum"
          error={curriculum.error}
          onRetry={curriculum.refetch}
        />
        {curriculum.isPending && <p>Loading filters…</p>}
        {['classes', 'boards'].map((key) => (
          <fieldset key={key} className="mb-3 flex max-h-44 flex-wrap gap-2 overflow-auto">
            <legend className="mb-2 font-medium capitalize">{key}</legend>
            {choices(key === 'classes' ? 'classIds' : 'boardIds', curriculum.data?.[key] ?? [])}
          </fieldset>
        ))}
      </details>
    </>
  );
}

function TestPicker({ tests, mocks, titles, change }) {
  const [search, setSearch] = useState('');
  const selected = new Set(tests.map((t) => t.mockId));
  const matches = mocks.filter(
    (m) => !selected.has(m._id) && m.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  function move(i, delta) {
    const next = [...tests];
    next.splice(i + delta, 0, ...next.splice(i, 1));
    change(next);
  }
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[2fr_3fr]">
      <section className="grid min-w-0 gap-3">
        <h3 className={cardTitle}>Published mocks</h3>
        <input
          type="search"
          placeholder="Search by test name"
          aria-label="Search published mocks"
          className={input}
          value={search}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault();
          }}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="max-h-96 divide-y divide-border overflow-auto border border-border">
          {!matches.length && (
            <p className="p-4">
              {!mocks.length
                ? 'Publish a test in Platform Mocks first.'
                : 'No more matching tests.'}
            </p>
          )}
          {matches.map((m) => (
            <button
              type="button"
              key={m._id}
              disabled={tests.length >= 500}
              className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-surface-muted"
              onClick={() => change([...tests, { mockId: m._id, trial: false }])}
            >
              <span>
                {m.title}
                <small className="block text-text-muted">{m.durationMinutes} min</small>
              </span>
              <Plus size={18} className="shrink-0" aria-label="Add" />
            </button>
          ))}
        </div>
      </section>
      <section className="grid min-w-0 gap-3">
        <h3 className={cardTitle}>Selected tests ({tests.length})</h3>
        <p className={hint}>
          Arrange the tests in learner order. Mark a free trial and keep at least one paid test.
        </p>
        <ol className="max-h-96 divide-y divide-border overflow-auto border border-border">
          {!tests.length && (
            <li className="bg-surface-muted p-8 text-center text-text-muted">
              Choose a published mock to add it here.
            </li>
          )}
          {tests.map((t, i) => {
            const title = titles.get(t.mockId) ?? 'Unavailable test';
            return (
              <li key={t.mockId} className="grid gap-2 p-3">
                <strong className="wrap-anywhere">
                  {i + 1}. {title}
                </strong>
                <div className={row}>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={t.trial}
                      aria-label={'Free trial for ' + title}
                      onChange={() =>
                        change(tests.map((item) => (item === t ? { ...t, trial: !t.trial } : item)))
                      }
                    />
                    Free trial
                  </label>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className={button('secondary', 'sm')}
                      aria-label={'Move up ' + title}
                      disabled={!i}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className={button('secondary', 'sm')}
                      aria-label={'Move down ' + title}
                      disabled={i === tests.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className={button('dangerText', 'sm')}
                      aria-label={'Remove ' + title}
                      onClick={() => change(tests.filter((item) => item !== t))}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
