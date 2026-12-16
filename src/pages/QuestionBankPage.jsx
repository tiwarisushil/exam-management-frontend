import {Classification} from '../features/questions/Classification.jsx';
import { readPageSize } from '../lib/pagination.js';
import { Library, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { isPlatform } from '../config/organisation.js';
import { PERMISSIONS, useAuth } from '../auth/useAuth.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { DateRangeFilter } from '../components/DateRangeFilter.jsx';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { Field } from '../components/Field.jsx';
import { FormDialog } from '../components/FormDialog.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { Spinner } from '../components/Spinner.jsx';
import {
  GenerateQuestionsButton,
  GenerationProgress,
} from '../features/questions/QuestionGeneration.jsx';
import { QuestionGenerationQuota } from '../features/questions/QuestionGenerationQuota.jsx';
import { QuestionInfoDialog } from '../features/questions/QuestionInfo.jsx';
import { QuestionRow } from '../features/questions/QuestionRow.jsx';
import {
  DIFFICULTIES,
  TYPE_META,
  TYPE_ORDER,
  refId,
} from '../features/questions/question-model.js';
import { useBoardCatalog, useClassCatalog } from '../features/admin/queries.js';
import {
  useGlobalQuestionCurriculum,
  useMySubjects,
  useQuestionList,
} from '../features/questions/queries.js';
import { useQuestionGeneration } from '../features/questions/useQuestionGeneration.js';
import { useTopic, useTopicCatalog } from '../features/topics/queries.js';
import {
  button,
  card,
  cn,
  iconButtonSm,
  linkQuiet,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  searchField,
  searchIcon,
  searchInput as searchInputClass,
  select,
  small,
} from '../lib/ui.js';
import { useDebouncedValue } from '../lib/useDebouncedValue.js';
import { DATE_OPTIONS, readDateRange } from '../lib/date-range.js';

const DEFAULT_FILTERS = {
  bank: '',
  subjectId: '',
  topicId: '',
  boardId: '',
  classId: '',
  type: '',
  difficulty: '',
  source: '',
  aiGenerated: '',
  status: 'active',
};
const BANK_OPTIONS = [
  { value: '', label: 'All questions' },
  { value: 'organisation', label: 'Organisation questions' },
  { value: 'global', label: 'Global Question Bank' },
];
const FILTER_GROUPS = [
  { label: 'Curriculum', keys: ['subjectId', 'topicId', 'subtopicId', 'boardId', 'classId'] },
  { label: 'Question Details', keys: ['type', 'difficulty', 'source', 'status', 'aiGenerated'] },
];

function selectedFilters(filters) {
  return Object.keys(DEFAULT_FILTERS).filter((key) => filters[key] !== DEFAULT_FILTERS[key]);
}

/** Filters live in the URL so they survive reloads, back/forward and shared links. */
function useFilters() {
  const [params, setParams] = useSearchParams();
  const selectedBank = params.get('bank');
  const bank = isPlatform
    ? 'organisation'
    : ['organisation', 'global'].includes(selectedBank)
      ? selectedBank
      : 'all';

  const filters = {
    ...Object.fromEntries(
      Object.entries(DEFAULT_FILTERS).map(([key, value]) => [key, params.get(key) ?? value]),
    ),
    q: params.get('q') ?? '',
    pageSize: readPageSize(params.get('limit')),
    page: Math.max(1, Number(params.get('page')) || 1),
    ...readDateRange(params),
    bank: !isPlatform && bank !== 'all' ? bank : '',
    ...(bank === 'global' && { source: '', status: 'active' }),
  };

  function update(changes) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value === '' || value === undefined || value === null) next.delete(key);
          else next.set(key, String(value));
        }
        // Any filter change starts from the first page again.
        if (!('page' in changes)) next.delete('page');
        if (next.get('status') === 'active') next.delete('status');
        return next;
      },
      { replace: true },
    );
  }

  return { filters, update, bank };
}

export function QuestionBankPage() {
  const { user, can } = useAuth();
  const canWrite = can(PERMISSIONS.QUESTION_WRITE);
  const generation = useQuestionGeneration(user.id, canWrite);
  const readsAll = can(PERMISSIONS.QUESTION_READ_ALL);

  const { filters, update, bank } = useFilters();
  const global = bank === 'global';
  const localSubjects = useMySubjects({ enabled: bank === 'all' });
  const { dateField, dateFrom, dateTo } = filters;
  const active = Boolean(filters.q || dateFrom || dateTo) || selectedFilters(filters).length > 0;
  const [detail, setDetail] = useState(null);
  const [searchInput, setSearchInput] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  useEffect(() => {
    if (debouncedSearch !== filters.q) update({ q: debouncedSearch });
    // `update` is recreated every render; only the debounced text should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Sync the box only when the URL changed from elsewhere (e.g. "Clear filters").
  // Syncing on our own debounced write would overwrite characters typed since.
  useEffect(() => {
    if (filters.q !== debouncedSearch) setSearchInput(filters.q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q]);

  const query = useMemo(
    () => ({
      page: filters.page,
      limit: filters.pageSize,
      dateField,
      dateFrom,
      dateTo,
      sort: '-updatedAt',
      search: filters.q || undefined,
      type: filters.type || undefined,
      difficulty: filters.difficulty || undefined,
      boardId: filters.boardId || undefined,
      subjectId: filters.subjectId || undefined,
      topicId: filters.topicId || undefined,
      classId: filters.classId || undefined,
      onlyMine: filters.source === 'mine' ? true : undefined,
      aiGenerated: filters.aiGenerated === 'true' ? true : undefined,
      isActive: filters.status === 'all' ? undefined : filters.status === 'active',
    }),
    [
      filters.page,
      filters.pageSize,
      dateField,
      dateFrom,
      dateTo,
      filters.q,
      filters.type,
      filters.difficulty,
      filters.boardId,
      filters.subjectId,
      filters.topicId,
      filters.classId,
      filters.source,
      filters.aiGenerated,
      filters.status,
    ],
  );

  const list = useQuestionList(query, { bank });
  const items = list.data?.data ?? [];
  const meta = list.data?.meta;
  const total = meta?.total ?? 0;
  const firstShown = total === 0 ? 0 : (filters.page - 1) * filters.pageSize + 1;
  const lastShown = Math.min(filters.page * filters.pageSize, total);
  const newQuestionParams = new URLSearchParams();
  if (
    filters.subjectId &&
    (bank !== 'all' || localSubjects.data?.some((subject) => refId(subject) === filters.subjectId))
  ) {
    newQuestionParams.set('subjectId', filters.subjectId);
    if (filters.topicId) newQuestionParams.set('topicId', filters.topicId);
  }
  const newQuestionHref = `/question-bank/new${newQuestionParams.size ? `?${newQuestionParams}` : ''}`;

  return (
    <div className={cn(page, 'min-w-0 max-sm:gap-4')}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>{isPlatform ? 'Global Question Bank' : 'Question Bank'}</h1>
          <p className={pageSubtitle}>
            {global
              ? 'Browse shared Global questions. These questions are read-only.'
              : bank === 'all'
                ? 'Browse organisation questions and read-only Global questions.'
                : readsAll
                  ? 'Every question across all subjects.'
                  : 'Questions in the subjects assigned to you.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          {isPlatform && (
            <Link to="/curriculum" className={cn(button('secondary'), 'max-sm:h-11 max-sm:grow')}>
              Manage curriculum
            </Link>
          )}
          {canWrite && !isPlatform && !global && generation.availability?.quota && (
            <QuestionGenerationQuota
              quota={generation.availability.quota}
              className="min-w-48 border border-border bg-surface px-3 py-2 max-sm:w-full"
              showTitle
            />
          )}
          {canWrite && !global && <GenerateQuestionsButton generation={generation} />}
          {canWrite && !global && (
            <Link to={newQuestionHref} className={cn(button('primary'), 'max-sm:h-11 max-sm:grow')}>
              <Plus size={18} aria-hidden="true" />
              Add question
            </Link>
          )}
        </div>
      </header>

      {canWrite && (
        <GenerationProgress key={generation.request?.payload.requestId} generation={generation} />
      )}

      <QuestionBankFilters
        key={bank}
        bank={bank}
        filters={filters}
        update={update}
        search={searchInput}
        setSearch={setSearchInput}
      />

      {user.role==='admin'&&canWrite&&!global&&<Classification/>}
      <div className="flex min-h-5 items-center gap-3">
        <p className={cn(muted, small)} aria-live="polite">
          {list.isPending
            ? 'Loading questions…'
            : `Showing ${firstShown === lastShown ? lastShown : `${firstShown}–${lastShown}`} of ${total} question${total === 1 ? '' : 's'}`}
        </p>
        {list.isFetching && !list.isPending && <Spinner size={14} label="Updating" />}
      </div>

      <ErrorNotice error={list.error} title="Couldn't Load Questions" onRetry={list.refetch} />

      {!list.isPending && !list.error && items.length === 0 && (
        <div className={card}>
          {active ? (
            <EmptyState
              icon={Search}
              title="No Questions Match These Filters"
              description="Try a different search, or clear the filters to see everything in your scope."
              action={
                <button
                  type="button"
                  className={button('secondary')}
                  onClick={() => {
                    setSearchInput('');
                    update({ ...DEFAULT_FILTERS, q: '', dateField: '', dateFrom: '', dateTo: '' });
                  }}
                >
                  Clear search and filters
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={Library}
              title={global ? 'No Active Global Questions' : 'Your Question Bank Is Empty'}
              description={
                global
                  ? undefined
                  : 'Questions you add here can be reused across any of your exams, so you only write them once.'
              }
              action={
                canWrite &&
                !global && (
                  <Link to={newQuestionHref} className={button('primary')}>
                    <Plus size={18} aria-hidden="true" />
                    Add a question
                  </Link>
                )
              }
            />
          )}
        </div>
      )}

      {items.length > 0 && (
        <ul
          className={cn(
            'flex min-w-0 flex-col gap-2.5 transition-opacity duration-[120ms]',
            list.isFetching && 'opacity-60',
          )}
        >
          {items.map((question) => (
            <QuestionRow
              key={`${question.source ?? bank}:${question.id}`}
              question={question}
              currentUserId={user.id}
              global={global || question.source === 'global'}
              onInspect={setDetail}
            />
          ))}
        </ul>
      )}

      {detail && <QuestionInfoDialog entry={detail} onClose={() => setDetail(null)} />}

      <Pagination
        page={filters.page}
        totalPages={meta?.totalPages}
        pageSize={filters.pageSize}
        onPageSizeChange={(limit) => update({ limit })}
        onChange={(page) => update({ page })}
      />
    </div>
  );
}

const namedOptions = (items = []) =>
  items.map((item) => ({
    value: refId(item),
    label: item.global ? `${item.name} · Global` : item.name,
  }));
const codedOptions = (items = []) =>
  namedOptions(items).map(({ value, label }, index) => ({
    value,
    label: `${items[index].code} · ${label}`,
    name: label,
  }));

function QuestionBankFilters({ filters, update, search, setSearch, bank }) {
  const [draft, setDraft] = useState(null);
  const searchRef = useRef(null);
  const initialFilterRef = useRef(null);
  const draftBank = draft ? (isPlatform ? 'organisation' : draft.bank || 'all') : bank;
  const showGlobal = bank !== 'organisation' || draftBank !== 'organisation';
  const showLocal = bank !== 'global' || draftBank !== 'global';
  const subjects = useMySubjects({ enabled: showLocal });
  const classes = useClassCatalog({ enabled: showLocal });
  const boards = useBoardCatalog({ enabled: showLocal });
  const curriculum = useGlobalQuestionCurriculum(showGlobal);
  const globalCatalogue = showGlobal ? curriculum.data : undefined;
  const catalogue = (scope, local = [], shared = []) => [
    ...(scope === 'global' ? [] : local),
    ...(scope === 'all'
      ? shared.map((item) => ({ ...item, global: true }))
      : scope === 'global'
        ? shared
        : []),
  ];
  const isGlobalSubject = (subjectId) =>
    !subjects.data?.some((subject) => refId(subject) === subjectId) &&
    globalCatalogue?.subjects?.some((subject) => refId(subject) === subjectId);
  const canLoadLocalTopics = (scope, subjectId) =>
    scope !== 'global' &&
    !isGlobalSubject(subjectId) &&
    (scope === 'organisation' || !curriculum.isPending);
  const topics = useTopicCatalog({
    allPages: true,
    subjectId: filters.subjectId || undefined,
    enabled: canLoadLocalTopics(bank, filters.subjectId),
  });
  const globalTopics = (subjectId) =>
    (globalCatalogue?.topics ?? []).filter(
      (topic) => !subjectId || refId(topic.subjectId) === subjectId,
    );
  const appliedTopics = catalogue(
    bank,
    isGlobalSubject(filters.subjectId) ? [] : topics.data,
    globalTopics(filters.subjectId),
  );
  const topicOptions = namedOptions(appliedTopics);
  const linkedTopic = useTopic(
    filters.topicId,
    canLoadLocalTopics(bank, filters.subjectId) &&
      !topics.isPending &&
      !topics.isPlaceholderData &&
      !topicOptions.some(({ value }) => value === filters.topicId),
  ).data;
  if (linkedTopic && !topicOptions.some(({ value }) => value === linkedTopic.id)) {
    topicOptions.push(...namedOptions([linkedTopic]));
  }
  const draftTopics = useTopicCatalog({
    allPages: true,
    subjectId: draft?.subjectId || undefined,
    enabled: draft !== null && canLoadLocalTopics(draftBank, draft.subjectId),
  });
  const loadingDraftTopics =
    (draftBank !== 'organisation' && curriculum.isPending) ||
    (canLoadLocalTopics(draftBank, draft?.subjectId) &&
      (draftTopics.isPending || draftTopics.isPlaceholderData));
  const draftRows = catalogue(
    draftBank,
    isGlobalSubject(draft?.subjectId) || draftTopics.isPlaceholderData ? [] : draftTopics.data,
    globalTopics(draft?.subjectId),
  );
  const selectedTopic =
    draftRows.find((row) => refId(row) === draft?.topicId) ??
    (draft?.topicId === linkedTopic?.id ? linkedTopic : null);
  // Keep one URL parameter for both levels, including existing accordion links.
  const parentId = refId(selectedTopic?.parentId) || draft?.topicId || '';
  const childId = selectedTopic?.parentId ? draft.topicId : '';
  const roots = namedOptions(draftRows.filter((row) => !row.parentId));
  const children = namedOptions(
    draftRows.filter((row) => parentId && refId(row.parentId) === parentId),
  );
  if (parentId && !roots.some((row) => row.value === parentId) && selectedTopic) {
    roots.push(...namedOptions([selectedTopic.parentId || selectedTopic]));
  }
  if (childId && !children.some((row) => row.value === childId))
    children.push(...namedOptions([selectedTopic]));
  const appliedTopic = appliedTopics.find((row) => refId(row) === filters.topicId) ?? linkedTopic;
  const appliedParent =
    appliedTopics.find((row) => refId(row) === refId(appliedTopic?.parentId)) ??
    appliedTopic?.parentId;
  const applied = selectedFilters(filters);
  const curriculumOptions = (scope) => ({
    subjectId: codedOptions(catalogue(scope, subjects.data, globalCatalogue?.subjects)),
    boardId: namedOptions(catalogue(scope, boards.data, globalCatalogue?.boards)),
    classId: codedOptions(catalogue(scope, classes.data, globalCatalogue?.classes)),
  });
  const currentOptions = curriculumOptions(bank);
  const draftOptions = draftBank === bank ? currentOptions : curriculumOptions(draftBank);

  const fields = {
    bank: { label: 'Question bank', options: BANK_OPTIONS },
    subjectId: {
      label: 'Subject',
      empty: 'All subjects',
      options: currentOptions.subjectId,
    },
    topicId: { label: 'Topic', empty: 'All topics', options: topicOptions },
    subtopicId: { label: 'Subtopic', empty: 'All subtopics', options: children },
    boardId: {
      label: 'Board',
      empty: 'All boards',
      options: currentOptions.boardId,
    },
    classId: {
      label: 'Class',
      empty: 'All classes',
      options: currentOptions.classId,
    },
    type: {
      label: 'Question type',
      empty: 'All types',
      options: TYPE_ORDER.map((value) => ({ value, label: TYPE_META[value].label })),
    },
    difficulty: {
      label: 'Difficulty',
      empty: 'Any difficulty',
      options: DIFFICULTIES.map((value) => ({
        value,
        label: value[0].toUpperCase() + value.slice(1),
      })),
    },
    source: {
      label: 'Created by',
      empty: 'Anyone',
      options: [{ value: 'mine', label: 'Me' }],
    },
    aiGenerated: {
      label: 'AI generation',
      empty: 'All questions',
      options: [{ value: 'true', label: 'AI-generated only' }],
    },
    status: {
      label: 'Status',
      options: [
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Deactivated' },
        { value: 'all', label: 'Active and deactivated' },
      ],
    },
  };

  function changeFilter(key, value) {
    if (key === 'bank') {
      return {
        bank: value,
        subjectId: '',
        topicId: '',
        boardId: '',
        classId: '',
        source: '',
        status: 'active',
      };
    }
    return { [key]: value, ...(key === 'subjectId' && { topicId: '' }) };
  }

  return (
    <DateRangeFilter
      label="Search and filter questions"
      applied={{
        dateField: filters.dateField,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
      }}
      onChange={update}
      options={DATE_OPTIONS.questions}
    >
      <div className="grid min-w-0 gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className={cn(searchInputClass, 'min-w-0 flex-1')}>
            <Search size={16} className={searchIcon} aria-hidden="true" />
            <input
              ref={searchRef}
              className={cn(
                searchField,
                'min-w-0 max-sm:h-11 [&::-webkit-search-cancel-button]:hidden',
                search && 'pr-10',
              )}
              type="search"
              aria-label="Search question text"
              placeholder="Search questions"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button
                type="button"
                className={cn(iconButtonSm, 'absolute right-1.5 max-sm:size-8')}
                aria-label="Clear search"
                onClick={() => {
                  setSearch('');
                  searchRef.current?.focus();
                }}
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="button"
            className={cn(
              button('secondary'),
              'h-10 shrink-0 max-sm:h-11 max-sm:gap-1.5 max-sm:px-2.5',
            )}
            aria-haspopup="dialog"
            aria-label={applied.length ? `Filters, ${applied.length} applied` : 'Filters'}
            onClick={() =>
              setDraft({
                ...DEFAULT_FILTERS,
                ...Object.fromEntries(applied.map((key) => [key, filters[key]])),
              })
            }
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Filters
            {applied.length > 0 && (
              <span
                className="bg-primary-soft px-1.5 py-0.5 text-xs text-primary-ink"
                aria-hidden="true"
              >
                {applied.length}
              </span>
            )}
          </button>
        </div>

        {applied.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-2 border-t border-border pt-2.5"
            aria-label="Applied filters"
            role="group"
          >
            {applied.map((key) => {
              const { label, options } = fields[key];
              const option = options.find((entry) => entry.value === filters[key]);
              const choice =
                key === 'topicId' && appliedParent?.name
                  ? appliedParent.name + ' › ' + option?.label
                  : (option?.name ?? option?.label ?? 'Unavailable');
              return (
                <button
                  key={key}
                  type="button"
                  className="inline-flex min-h-7 max-w-full items-center gap-1.5 border border-primary-soft-border bg-primary-soft px-2.5 py-1 text-left text-xs font-semibold text-primary-ink hover:border-primary"
                  aria-label={`Remove ${label.toLowerCase()} filter ${choice}`}
                  onClick={() => update(changeFilter(key, DEFAULT_FILTERS[key]))}
                >
                  <span className="min-w-0 wrap-anywhere">
                    <span className="font-normal">{label}</span> {choice}
                  </span>
                  <X size={13} className="shrink-0" aria-hidden="true" />
                </button>
              );
            })}
            <button
              type="button"
              className={cn(linkQuiet, small, 'px-1')}
              onClick={() => update(DEFAULT_FILTERS)}
            >
              Clear filters
            </button>
          </div>
        )}

        <FormDialog
          open={draft !== null}
          size="wide"
          title="Filter Questions"
          submitLabel="Apply filters"
          initialFocusRef={initialFilterRef}
          onClose={() => setDraft(null)}
          onSubmit={() => {
            update(draft);
            setDraft(null);
          }}
        >
          {draft && (
            <div className="flex min-w-0 max-h-[calc(100dvh-11rem)] flex-col gap-4 overflow-y-auto p-1">
              {!isPlatform && (
                <Field label="Question bank">
                  {(props) => (
                    <select
                      {...props}
                      ref={initialFilterRef}
                      className={cn(select, 'max-sm:h-11')}
                      value={draft.bank}
                      onChange={(event) => {
                        const next = changeFilter('bank', event.target.value);
                        setDraft((current) => ({ ...current, ...next }));
                      }}
                    >
                      {BANK_OPTIONS.map(({ value, label }) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              )}
              {draftBank !== 'organisation' && (
                <ErrorNotice
                  error={curriculum.error}
                  title="Couldn't Load Global Curriculum"
                  onRetry={curriculum.refetch}
                />
              )}
              {FILTER_GROUPS.map(({ label, keys }) => (
                <fieldset
                  key={label}
                  className="grid min-w-0 grid-cols-2 gap-3 border-t border-border pt-2 max-[520px]:grid-cols-1"
                >
                  <legend className="pr-2 text-sm font-semibold">{label}</legend>
                  {keys
                    .filter(
                      (key) => draftBank !== 'global' || (key !== 'source' && key !== 'status'),
                    )
                    .map((key) => {
                      const field = fields[key];
                      const isChild = key === 'subtopicId';
                      const isTopic = key === 'topicId' || isChild;
                      if (isChild && !parentId) return null;
                      const options =
                        key === 'topicId' ? roots : (draftOptions[key] ?? field.options);
                      const value = isChild ? childId : isTopic ? parentId : draft[key];
                      return (
                        <Field key={key} label={field.label}>
                          {(props) => (
                            <select
                              {...props}
                              ref={isPlatform && key === 'subjectId' ? initialFilterRef : undefined}
                              className={cn(select, 'min-w-0 truncate max-sm:h-11')}
                              value={value}
                              disabled={isTopic && loadingDraftTopics}
                              onChange={(event) => {
                                const next = isChild
                                  ? { topicId: event.target.value || parentId }
                                  : changeFilter(key, event.target.value);
                                setDraft((current) => ({ ...current, ...next }));
                              }}
                            >
                              {field.empty && (
                                <option value="">
                                  {isTopic && loadingDraftTopics ? 'Loading topics…' : field.empty}
                                </option>
                              )}
                              {options.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                              {value && !options.some((option) => option.value === value) && (
                                <option value={value}>Unavailable</option>
                              )}
                            </select>
                          )}
                        </Field>
                      );
                    })}
                </fieldset>
              ))}
              <button
                type="button"
                className={cn(linkQuiet, small, 'self-start disabled:opacity-50')}
                disabled={selectedFilters(draft).length === 0}
                onClick={() => setDraft(DEFAULT_FILTERS)}
              >
                Reset filters
              </button>
            </div>
          )}
        </FormDialog>
      </div>
    </DateRangeFilter>
  );
}
