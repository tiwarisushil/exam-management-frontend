import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Shuffle } from 'lucide-react';
import { useEffect, useId, useState } from 'react';

import { examApi, mockExamApi } from '../../api/endpoints.js';
import { DetailDialog } from '../../components/DetailDialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import {
  button,
  field,
  fieldError,
  fieldHint,
  fieldLabel,
  inputSm,
  rowEnd,
  sectionTitle,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { DIFFICULTIES, refId } from '../questions/question-model.js';
import { allocateSectionSlots, examBoards, sectionSlotsLeft } from './exam-form.js';

const choiceClass = 'flex cursor-pointer items-start gap-2 py-1 text-sm';
const checkboxClass = 'mt-0.5 size-4 shrink-0 accent-primary';
const emptyTopics = [];
const topicBanks = [
  { source: 'organisation', label: 'Organisation topics' },
  { source: 'global', label: 'Global topics' },
];

function toggleChoice(values, value) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function isValidCount(value, limit) {
  const count = Number(value);
  return Number.isInteger(count) && count >= 1 && count <= limit;
}

function isValidHistory(value) {
  const count = Number(value);
  return value !== '' && Number.isInteger(count) && count >= 0 && count <= 50;
}

function SelectAllTopics({ label, selectedCount, totalCount, disabled, onChange }) {
  return (
    <label className={`${choiceClass} shrink-0 font-medium`}>
      <input
        type="checkbox"
        aria-label={label}
        className={checkboxClass}
        checked={totalCount > 0 && selectedCount === totalCount}
        disabled={disabled || totalCount === 0}
        ref={(input) => {
          if (input) input.indeterminate = selectedCount > 0 && selectedCount < totalCount;
        }}
        onChange={(event) => onChange(event.target.checked)}
      />
      Select all
    </label>
  );
}

export function RandomPaperQuestionsDialog({
  source = 'private',
  mockExam = false,
  exam,
  section,
  sections,
  existingQuestionIds,
  globalQuestionIds,
  questionCounts,
  onSelect,
  onClose,
}) {
  const panelId = useId();
  const api = mockExam ? mockExamApi : examApi;
  const mixed = source === 'all';
  const openPaperSlots = sections.reduce((sum, item) => sum + sectionSlotsLeft(item), 0);
  const [replace, setReplace] = useState(false);
  const mode = replace ? 'replace' : 'add';
  const selectionSource = replace ? 'private' : source;
  const [topicIds, setTopicIds] = useState([]);
  const [difficulties, setDifficulties] = useState(DIFFICULTIES);
  const [counts, setCounts] = useState({});
  const [excludeLastExams, setExcludeLastExams] = useState('0');
  const validHistory = isValidHistory(excludeLastExams);
  const debouncedHistory = useDebouncedValue(excludeLastExams, 250);
  const topicFilters = {
    source: selectionSource,
    difficulties: [...difficulties].sort(),
    excludeLastExams: Number(debouncedHistory),
    existingQuestionIds,
    ...(selectionSource === 'all' && { globalQuestionIds }),
  };
  const topics = useQuery({
    queryKey: [
      'topics',
      'list',
      'random-paper',
      mockExam ? 'mock' : 'exam',
      exam.id,
      exam.subjectIds.map(refId),
      exam.classIds?.map(refId),
      examBoards(exam).map(refId),
      topicFilters,
    ],
    queryFn: async ({ signal }) =>
      (await api.randomPaperTopics(exam.id, topicFilters, signal)).data,
    enabled: validHistory && isValidHistory(debouncedHistory),
    placeholderData: keepPreviousData,
  });
  const countsUpdating =
    validHistory && (debouncedHistory !== excludeLastExams || topics.isPlaceholderData);
  const countsReady = validHistory && !countsUpdating && topics.isSuccess;
  const topicChoices = topics.data ?? emptyTopics;
  useEffect(() => {
    if (!countsReady) return;
    const available = new Set(
      topicChoices.filter(({ questionCount }) => questionCount > 0).map(({ id }) => id),
    );
    setTopicIds((current) => {
      const eligible = current.filter((id) => available.has(id));
      return eligible.length === current.length ? current : eligible;
    });
  }, [countsReady, topicChoices]);

  const draw = useMutation({
    mutationFn: async (filters) => (await api.randomPaperQuestions(exam.id, filters)).data,
  });
  const replaceable = section.questions.filter(
    (entry) => entry.source !== 'global' && entry.question,
  );
  const targets = new Map(
    (exam.subjectQuestionTargets ?? []).map(({ subjectId, count }) => [refId(subjectId), count]),
  );
  const subjects = new Map(exam.subjectIds.map((subject) => [refId(subject), subject]));
  for (const topic of topicChoices) {
    const id = refId(topic.subjectId);
    if (!subjects.has(id)) subjects.set(id, { id, name: topic.subjectName });
  }
  const groups = [...subjects.values()].map((subject) => {
    const id = refId(subject);
    const items = topicChoices.filter((topic) => refId(topic.subjectId) === id);
    const replacements = replaceable.filter((entry) => refId(entry.question.subjectId) === id);
    const remaining = targets.size
      ? Math.max(0, (targets.get(id) ?? 0) - (questionCounts.get(id) ?? 0))
      : openPaperSlots;
    const capacity = replace ? replacements.length : Math.min(remaining, openPaperSlots);
    const available = items.filter((topic) => topic.questionCount > 0 && capacity > 0);
    const selected = available.filter((topic) => topicIds.includes(topic.id));
    const limit = replace
      ? capacity
      : Math.min(
          capacity,
          selected.reduce((sum, topic) => sum + topic.questionCount, 0),
        );
    return {
      id,
      name: subject.name ?? subject.code ?? 'Subject',
      items,
      available,
      selected,
      replacements,
      limit,
      value: counts[mode]?.[id] ?? String(limit),
    };
  });
  const availableTopics = groups.flatMap(({ available }) => available);
  const selectedTopicCount = groups.reduce((sum, { selected }) => sum + selected.length, 0);
  const selectedGroups = groups.filter(({ selected, limit }) => selected.length > 0 && limit > 0);
  const subjectCounts = selectedGroups.map(({ id, value }) => ({
    subjectId: id,
    count: Number(value),
  }));
  const requested = subjectCounts.reduce((sum, { count }) => sum + count, 0);
  const overPaperLimit = !replace && requested > openPaperSlots;
  const validCounts = selectedGroups.every(({ limit }, index) =>
    isValidCount(String(subjectCounts[index].count), limit),
  );
  const pastExams = Number(excludeLastExams);
  const allocation = !replace && validCounts && allocateSectionSlots(sections, requested);
  const canDraw =
    selectedGroups.length > 0 &&
    difficulties.length > 0 &&
    validCounts &&
    countsReady &&
    !overPaperLimit &&
    !draw.isPending;

  function changeMode(next) {
    setReplace(next);
    if (mixed) setTopicIds([]);
    draw.reset();
  }

  function setSubjectTopics(items, checked) {
    const subjectTopics = new Set(items.map((topic) => topic.id));
    setTopicIds((current) =>
      checked
        ? [...new Set([...current, ...subjectTopics])]
        : current.filter((id) => !subjectTopics.has(id)),
    );
  }

  function submit(event) {
    event.preventDefault();
    if (!canDraw) return;
    draw.mutate(
      {
        source: selectionSource,
        topicIds: selectedGroups.flatMap(({ selected }) => selected.map(({ id }) => id)),
        difficulties,
        count: requested,
        subjectCounts,
        excludeLastExams: pastExams,
        existingQuestionIds,
        ...(selectionSource === 'all' && { globalQuestionIds }),
        ...(replace && {
          replaceQuestionIds: selectedGroups.flatMap(({ replacements }) =>
            replacements.map((entry) => entry.questionId),
          ),
        }),
      },
      {
        onSuccess: (questions) => {
          if (questions.length) onSelect(questions, subjectCounts, replace);
        },
      },
    );
  }

  return (
    <DetailDialog title="Bulk Question Selection" onClose={onClose} containScroll extraWide>
      <form className="flex min-h-0 flex-col gap-4" onSubmit={submit} noValidate>
        <div className="min-h-0 flex-auto space-y-3 overflow-y-auto overscroll-contain pr-1 [scroll-padding-block:0.5rem] md:flex md:flex-col md:overflow-hidden md:pr-0">
          <p className="shrink-0 text-sm text-text-muted">
            {replace
              ? `Select topics and set the replacement count for each subject in ${section.title || 'the selected section'}.`
              : 'Select topics and set the question count for each subject. The draw is distributed across sections based on their open slots.'}
          </p>
          {!replace && (
            <p className={fieldHint}>
              {openPaperSlots === 0
                ? 'The paper has no open slots. Review the section limits to make room.'
                : `${openPaperSlots} open ${openPaperSlots === 1 ? 'slot' : 'slots'} across the paper.`}
            </p>
          )}
          <div className="grid border border-border md:min-h-0 md:flex-auto md:grid-cols-[clamp(17rem,29%,21rem)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
            <section
              className="flex min-w-0 flex-col gap-2.5 bg-surface-muted p-3 md:overflow-y-auto md:overscroll-contain md:[scrollbar-gutter:stable] md:[&>*]:shrink-0"
              aria-labelledby={`${panelId}-options`}
            >
              <h3 id={`${panelId}-options`} className={sectionTitle}>
                Options
              </h3>
              <fieldset disabled={draw.isPending}>
                <legend className={fieldLabel}>Selection Mode</legend>
                <div className="flex flex-wrap gap-x-3">
                  <label className={choiceClass}>
                    <input
                      type="radio"
                      name="draw-mode"
                      className={checkboxClass}
                      checked={!replace}
                      onChange={() => changeMode(false)}
                    />
                    Add questions
                  </label>
                  <label className={choiceClass}>
                    <input
                      type="radio"
                      name="draw-mode"
                      className={checkboxClass}
                      checked={replace}
                      disabled={!replaceable.length}
                      onChange={() => changeMode(true)}
                    />
                    {mixed ? 'Replace organisation questions' : 'Replace in section'}
                  </label>
                </div>
                {replace && (
                  <p className={fieldHint}>Replacements keep the same subject and position.</p>
                )}
              </fieldset>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <fieldset disabled={draw.isPending}>
                  <legend className={fieldLabel}>Difficulty Levels</legend>
                  <div className="flex flex-wrap gap-x-2">
                    {DIFFICULTIES.map((level) => (
                      <label key={level} className={choiceClass}>
                        <input
                          type="checkbox"
                          className={checkboxClass}
                          checked={difficulties.includes(level)}
                          onChange={() =>
                            setDifficulties((current) => toggleChoice(current, level))
                          }
                        />
                        <span className="capitalize">{level}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <label className={field}>
                  <span className={fieldLabel}>
                    Past {mockExam ? 'mock exams' : 'exams'} to exclude
                  </span>
                  <input
                    className={`${inputSm} w-16`}
                    type="number"
                    min={0}
                    max={50}
                    required
                    value={excludeLastExams}
                    disabled={draw.isPending}
                    aria-invalid={!validHistory || undefined}
                    onChange={(event) => setExcludeLastExams(event.target.value)}
                  />
                  <span className="sr-only">
                    {mockExam
                      ? 'Counts earlier published mock exams.'
                      : 'Counts published exams with an earlier start time that have already started.'}{' '}
                    Use 0 to skip.
                  </span>
                  {!validHistory && (
                    <span className={fieldError}>Enter a whole number from 0 to 50.</span>
                  )}
                </label>
              </div>

              <fieldset className="min-w-0 border-t border-border pt-2" disabled={draw.isPending}>
                <legend className={fieldLabel}>
                  {replace ? 'Questions to Replace by Subject' : 'Questions to Add by Subject'}
                </legend>
                {!replace && selectedGroups.length === 0 && (
                  <p className={fieldHint}>Select topics to set a quantity for their subject.</p>
                )}
                <div className="space-y-0.5">
                  {groups.map(({ id, name, items, selected, limit, value }) => {
                    const invalid = selected.length > 0 && limit > 0 && !isValidCount(value, limit);
                    const noTopics = topics.isSuccess && items.length === 0;
                    return (
                      <label key={id} className="flex items-center justify-between gap-3">
                        <span className="min-w-0 text-sm">
                          <span className="block">{name}</span>
                          {noTopics && <span className={fieldHint}>No active topics</span>}
                          {invalid && (
                            <span className={fieldError}>
                              Enter a whole number from 1 to {limit}.
                            </span>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          <input
                            aria-label={`${replace ? 'Questions to replace' : 'Questions to add'} for ${name}`}
                            aria-invalid={invalid || undefined}
                            className={`${inputSm} w-16`}
                            type="number"
                            min={limit ? 1 : 0}
                            max={limit}
                            disabled={!limit || noTopics}
                            value={limit ? value : '0'}
                            onChange={(event) => {
                              const { value } = event.target;
                              setCounts((current) => ({
                                ...current,
                                [mode]: { ...current[mode], [id]: value },
                              }));
                            }}
                          />
                          <span className="min-w-[3ch] text-sm text-text-muted tabular-nums">
                            /{limit}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              {allocation && (
                <div className="border-t border-border pt-2">
                  <p className={fieldLabel}>Questions to Add by Section</p>
                  <ul className="space-y-0.5 text-sm text-text-muted">
                    {sections.map((item, index) =>
                      allocation[index] > 0 ? (
                        <li key={item.uid} className="flex justify-between gap-3">
                          <span>{item.title || `Section ${index + 1}`}</span>
                          <span className="tabular-nums">{allocation[index]}</span>
                        </li>
                      ) : null,
                    )}
                  </ul>
                </div>
              )}
              {overPaperLimit && (
                <p className={fieldError} role="status">
                  The paper has {openPaperSlots} open slots. Reduce the requested subject counts.
                </p>
              )}
            </section>

            <section
              className="flex min-w-0 flex-col gap-3 border-t border-border p-4 md:overflow-hidden md:border-l md:border-t-0"
              aria-labelledby={`${panelId}-topics`}
            >
              <div className="flex shrink-0 items-center justify-between gap-3">
                <h3 id={`${panelId}-topics`} className={sectionTitle}>
                  Topics
                </h3>
                <SelectAllTopics
                  label="Select all topics across subjects"
                  selectedCount={selectedTopicCount}
                  totalCount={availableTopics.length}
                  disabled={draw.isPending || !countsReady}
                  onChange={(checked) =>
                    setTopicIds(checked ? availableTopics.map(({ id }) => id) : [])
                  }
                />
              </div>
              {topics.isPending && <Spinner size={16} />}
              <ErrorNotice
                error={topics.error}
                title="Could Not Load Topic Counts"
                onRetry={topics.refetch}
              />
              {topics.data?.length === 0 && (
                <p className={fieldHint}>No active topics are available for this exam.</p>
              )}
              {countsReady && topics.data.length > 0 && availableTopics.length === 0 && (
                <p className={fieldHint}>No topics have eligible questions for this selection.</p>
              )}
              <div className="@container/topics min-h-0 md:flex-auto md:overflow-y-auto md:overscroll-contain md:pr-2 md:[scroll-padding-block:0.5rem] md:[scrollbar-gutter:stable]">
                <fieldset
                  aria-label="Topic choices"
                  aria-busy={countsUpdating || undefined}
                  className="min-w-0 space-y-3"
                  disabled={draw.isPending || !countsReady}
                >
                  {groups
                    .filter(({ items }) => items.length)
                    .map(({ id, name, items, available, selected }) => (
                      <fieldset key={id} className="min-w-0 border border-border px-3 py-2">
                        <legend className="sr-only">{name}</legend>
                        <div className="mb-1 flex items-center justify-between gap-3 border-b border-border pb-1">
                          <span className="min-w-0 text-sm font-medium" aria-hidden="true">
                            {name}
                          </span>
                          <SelectAllTopics
                            label={`Select all topics for ${name}`}
                            selectedCount={selected.length}
                            totalCount={available.length}
                            onChange={(checked) => setSubjectTopics(available, checked)}
                          />
                        </div>
                        {(selectionSource === 'all'
                          ? topicBanks.map((bank) => ({
                              ...bank,
                              topics: items.filter(
                                (topic) =>
                                  (topic.source === 'global' ? 'global' : 'organisation') ===
                                  bank.source,
                              ),
                            }))
                          : [{ source: 'organisation', topics: items }]
                        )
                          .filter((bank) => bank.topics.length)
                          .map(({ source, label, topics: bankTopics }) => (
                            <div
                              key={source}
                              className="py-1"
                              role={label ? 'group' : undefined}
                              aria-label={label}
                            >
                              {label && <p className={fieldLabel}>{label}</p>}
                              <div className="grid gap-x-3 @min-[22rem]/topics:grid-cols-2 @min-[34rem]/topics:grid-cols-3 @min-[51rem]/topics:grid-cols-4">
                                {bankTopics.map((topic) => (
                                  <label
                                    key={topic.id}
                                    className={`${choiceClass} has-[:disabled]:cursor-default has-[:disabled]:text-text-muted`}
                                  >
                                    <input
                                      type="checkbox"
                                      className={checkboxClass}
                                      checked={selected.some(({ id }) => id === topic.id)}
                                      disabled={!available.some(({ id }) => id === topic.id)}
                                      onChange={() =>
                                        setTopicIds((current) => toggleChoice(current, topic.id))
                                      }
                                    />
                                    <span className="min-w-0 wrap-anywhere">
                                      {topic.name}
                                      {topic.questionCount != null && (
                                        <span
                                          className="whitespace-nowrap text-text-muted"
                                          title="Unused questions matching the current filters"
                                        >
                                          {' '}
                                          (
                                          {!validHistory
                                            ? '–'
                                            : countsUpdating
                                              ? '…'
                                              : topic.questionCount.toLocaleString()}
                                          )
                                        </span>
                                      )}
                                    </span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          ))}
                      </fieldset>
                    ))}
                </fieldset>
              </div>
            </section>
          </div>
          <ErrorNotice error={draw.error} title="Could Not Select Questions" />
          {draw.isSuccess && draw.data.length === 0 && (
            <p className={fieldHint} role="status">
              No unused questions match these filters. Try more topics or difficulty levels, or
              exclude fewer past exams.
            </p>
          )}
        </div>
        <div className={`${rowEnd} shrink-0 border-t border-border pt-3`}>
          <button type="button" className={button('secondary')} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={button('primary')} disabled={!canDraw}>
            <Shuffle size={16} aria-hidden="true" />
            {draw.isPending ? 'Selecting…' : replace ? 'Select replacements' : 'Add questions'}
          </button>
        </div>
      </form>
    </DetailDialog>
  );
}
