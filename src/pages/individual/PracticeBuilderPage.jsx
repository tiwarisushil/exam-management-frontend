import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, BookOpen, CircleAlert, Search, SlidersHorizontal } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { api } from '../../api/client.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import {
  button,
  cn,
  fieldLabel,
  input,
  linkQuiet,
  notice,
  page,
  pageSubtitle,
  pageTitle,
  searchField,
  searchIcon,
  searchInput,
  segment,
  segmented,
  select,
} from '../../lib/ui.js';

const MAX_TOPICS = 100;
const difficulties = ['Easy', 'Medium', 'Hard'];
const panel = 'min-w-0 rounded-xl border border-border bg-surface shadow-xs';
const sectionIcon =
  'grid size-9 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-ink';

export function PracticeBuilderPage() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const request = useRef(null);
  const [topicIds, setTopicIds] = useState(() => new Set());
  const [settings, setSettings] = useState({
    difficulty: 'medium',
    count: '10',
    durationMinutes: '20',
  });
  const catalog = useQuery({
    queryKey: ['practice-topics'],
    queryFn: async () => (await api.get('/practice/topics')).data,
  });
  const generate = useMutation({
    mutationFn: (input) => {
      const signature = JSON.stringify(input);
      if (request.current?.signature !== signature) {
        request.current = { signature, id: crypto.randomUUID() };
      }
      return api.post('/practice', { ...input, requestId: request.current.id });
    },
    onSuccess: async ({ data }) => {
      await client.invalidateQueries();
      navigate('/exam/mock/' + data.id);
    },
  });

  function updateTopics(next) {
    setTopicIds(next);
    if (generate.isError) generate.reset();
  }

  function updateSetting(name, value) {
    setSettings((current) => ({ ...current, [name]: value }));
    if (generate.isError) generate.reset();
  }

  function submit(event) {
    event.preventDefault();
    if (generate.isPending || !topicIds.size) return;
    generate.mutate({
      topicIds: [...topicIds].sort(),
      difficulty: settings.difficulty,
      count: Number(settings.count),
      durationMinutes: Number(settings.durationMinutes),
    });
  }

  return (
    <div className={cn(page, 'max-w-[1440px]')}>
      <header>
        <h1 className={pageTitle}>Build a practice mock</h1>
        <p className={pageSubtitle}>Choose what to study and set up a timed mock for yourself.</p>
      </header>

      <ErrorNotice
        error={catalog.error}
        title="Could not load practice topics"
        onRetry={catalog.refetch}
      />
      {catalog.isPending && <FullPageState loading title="Loading practice topics" />}
      {catalog.data && (
        <form
          className="grid items-start gap-5 min-[1140px]:grid-cols-[minmax(0,1fr)_340px] min-[1500px]:grid-cols-[minmax(0,1fr)_375px]"
          onSubmit={submit}
        >
          <TopicPicker
            catalog={catalog.data}
            selected={topicIds}
            onChange={updateTopics}
            busy={generate.isPending}
          />
          <MockSettings
            settings={settings}
            onChange={updateSetting}
            topicCount={topicIds.size}
            busy={generate.isPending}
            error={generate.error}
          />
        </form>
      )}
    </div>
  );
}

function TopicPicker({ catalog, selected, onChange, busy }) {
  const [search, setSearch] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [showSelected, setShowSelected] = useState(false);
  const searchTerms = search.trim().toLowerCase().split(/\s+/);
  const subjects = new Map(
    catalog.subjects.map((subject) => [subject._id, { ...subject, topics: [] }]),
  );
  for (const topic of catalog.topics) subjects.get(topic.subjectId)?.topics.push(topic);

  const groups = [...subjects.values()].filter((subject) => subject.topics.length > 0);
  const visibleGroups = groups
    .filter((subject) => showSelected || !subjectId || subject._id === subjectId)
    .map((subject) => ({
      ...subject,
      topics: subject.topics.filter((topic) => {
        if (showSelected) return selected.has(topic._id);
        const text = [topic.name, subject.name, subject.code].join(' ').toLowerCase();
        return searchTerms.every((term) => text.includes(term));
      }),
    }))
    .filter((subject) => subject.topics.length > 0);
  const visibleCount = visibleGroups.reduce((total, subject) => total + subject.topics.length, 0);

  function toggle(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else if (next.size < MAX_TOPICS) next.add(id);
    onChange(next);
  }

  return (
    <section className={panel} aria-labelledby="practice-topics-heading">
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className={sectionIcon}>
            <BookOpen size={18} aria-hidden="true" />
          </span>
          <h2 id="practice-topics-heading" className="text-lg font-semibold">
            Topics
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className={segmented} role="group" aria-label="Topic view">
            <button
              type="button"
              className={segment(!showSelected)}
              aria-pressed={!showSelected}
              onClick={() => setShowSelected(false)}
            >
              Browse
            </button>
            <button
              type="button"
              className={segment(showSelected)}
              aria-pressed={showSelected}
              onClick={() => setShowSelected(true)}
            >
              Selected ({selected.size})
            </button>
          </div>
          {selected.size > 0 && (
            <button
              type="button"
              className={cn(linkQuiet, 'text-sm')}
              disabled={busy}
              onClick={() => onChange(new Set())}
            >
              Clear selection
            </button>
          )}
        </div>

        {!showSelected && groups.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(150px,1fr)]">
            <label className={searchInput}>
              <Search className={searchIcon} size={16} aria-hidden="true" />
              <span className="sr-only">Search topics or subjects</span>
              <input
                type="search"
                className={searchField}
                placeholder="Search topics or subjects"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault();
                }}
              />
            </label>
            <select
              className={select}
              aria-label="Filter by subject"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
            >
              <option value="">All subjects</option>
              {groups.map((subject) => (
                <option key={subject._id} value={subject._id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {!showSelected && groups.length > 0 && (
          <p className="text-sm text-text-muted" aria-live="polite">
            {visibleCount} {visibleCount === 1 ? 'topic' : 'topics'}
          </p>
        )}
        {selected.size >= MAX_TOPICS && (
          <p className="text-sm text-text-muted">You can select up to {MAX_TOPICS} topics.</p>
        )}
      </div>

      {visibleCount > 0 ? (
        <div
          key={JSON.stringify([showSelected, subjectId, search])}
          className="max-h-[min(45svh,420px)] overflow-y-auto border-t border-border bg-surface-muted/45 p-4 focus-visible:outline-primary min-[1140px]:max-h-[min(57svh,540px)] sm:p-5"
          role="region"
          aria-label={showSelected ? 'Selected topics' : 'Available topics'}
          tabIndex={0}
        >
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] items-start gap-3">
            {visibleGroups.map((subject) => (
              <div key={subject._id} className="rounded-lg border border-border bg-surface">
                <h3 className="rounded-t-lg border-b border-border bg-surface-muted/55 px-3.5 py-2.5 text-sm font-semibold">
                  {subject.name}
                </h3>
                <ul className="space-y-0.5 p-1.5" aria-label={subject.name + ' topics'}>
                  {subject.topics.map((topic) => {
                    const checked = selected.has(topic._id);
                    const disabled = busy || (!checked && selected.size >= MAX_TOPICS);
                    return (
                      <li key={topic._id}>
                        <label
                          className={cn(
                            'flex min-h-10 items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-sm leading-snug focus-within:outline-2 focus-within:outline-primary',
                            checked
                              ? 'bg-primary-soft font-medium text-primary-ink'
                              : 'hover:bg-surface-muted',
                            disabled ? 'opacity-65' : 'cursor-pointer',
                          )}
                        >
                          <input
                            type="checkbox"
                            className="size-4 shrink-0 accent-primary"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggle(topic._id)}
                          />
                          <span className="min-w-0 wrap-break-word">{topic.name}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="border-t border-border">
          <EmptyState
            title={
              showSelected
                ? 'No topics selected'
                : groups.length
                  ? 'No matching topics'
                  : 'No practice topics available'
            }
            description={
              showSelected ? 'Choose topics from Browse to add them to your mock.' : undefined
            }
            action={
              !showSelected &&
              groups.length > 0 && (
                <button
                  type="button"
                  className={button('secondary', 'sm')}
                  onClick={() => {
                    setSearch('');
                    setSubjectId('');
                  }}
                >
                  Clear filters
                </button>
              )
            }
          />
        </div>
      )}
    </section>
  );
}

function MockSettings({ settings, onChange, topicCount, busy, error }) {
  const countInput = useRef(null);
  const available =
    error?.code === 'INSUFFICIENT_QUESTIONS' ? error.details?.availableCount : undefined;
  const hasAvailability = Number.isInteger(available);

  return (
    <section
      className={cn(panel, 'min-[1140px]:sticky min-[1140px]:top-5')}
      aria-labelledby="practice-settings-heading"
    >
      <div className="flex items-center gap-3 border-b border-border px-4 py-4 sm:px-5">
        <span className={sectionIcon}>
          <SlidersHorizontal size={18} aria-hidden="true" />
        </span>
        <h2 id="practice-settings-heading" className="text-lg font-semibold">
          Mock settings
        </h2>
      </div>

      <fieldset className="grid gap-5 p-4 sm:p-5" disabled={busy}>
        <fieldset className="grid gap-2">
          <legend className={cn(fieldLabel, 'mb-2')}>Difficulty</legend>
          <div className="grid grid-cols-3 gap-1.5 rounded-md border border-border bg-surface-muted p-1">
            {difficulties.map((label) => (
              <label key={label} className="min-w-0">
                <input
                  type="radio"
                  name="difficulty"
                  className="peer sr-only"
                  value={label.toLowerCase()}
                  checked={settings.difficulty === label.toLowerCase()}
                  onChange={(event) => onChange('difficulty', event.target.value)}
                />
                <span className="flex min-h-9 cursor-pointer items-center justify-center rounded-sm border border-transparent px-1 text-sm font-medium text-text-muted hover:bg-surface peer-checked:border-primary-soft-border peer-checked:bg-surface peer-checked:text-primary-ink peer-checked:shadow-xs peer-focus-visible:outline-2 peer-focus-visible:outline-primary peer-disabled:cursor-default">
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Questions" hint="1–100 questions">
            {(props) => (
              <input
                {...props}
                ref={countInput}
                name="count"
                type="number"
                inputMode="numeric"
                className={input}
                min="1"
                max="100"
                required
                value={settings.count}
                onChange={(event) => onChange('count', event.target.value)}
              />
            )}
          </Field>
          <Field label="Duration" hint="1–600 minutes">
            {(props) => (
              <input
                {...props}
                name="durationMinutes"
                type="number"
                inputMode="numeric"
                className={input}
                min="1"
                max="600"
                required
                value={settings.durationMinutes}
                onChange={(event) => onChange('durationMinutes', event.target.value)}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 rounded-b-xl border-t border-border bg-surface-muted/45 p-4 sm:p-5">
        {hasAvailability ? (
          <div className={cn(notice.warning, 'text-sm')} role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <div className="flex flex-col items-start gap-2">
              <p>
                {available > 0
                  ? `Only ${available} ${available === 1 ? 'question matches' : 'questions match'} these settings.`
                  : 'No questions match. Choose more topics or change the difficulty.'}
              </p>
              {available > 0 && (
                <button
                  type="button"
                  className={button('secondary', 'sm')}
                  onClick={() => {
                    onChange('count', String(available));
                    countInput.current?.focus();
                  }}
                >
                  Use {available} {available === 1 ? 'question' : 'questions'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <ErrorNotice error={error} title="Could not create your practice mock" />
        )}

        <p className="text-sm text-text-muted">
          {topicCount === 0
            ? 'Select at least one topic to continue.'
            : 'Questions are drawn at random from your selected topics.'}
        </p>
        <button type="submit" className={button('primary', 'lg')} disabled={busy || !topicCount}>
          {busy ? (
            <>
              <Spinner size={16} label="Creating practice mock" /> Creating mock…
            </>
          ) : (
            <>
              Create practice mock <ArrowRight size={16} aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
