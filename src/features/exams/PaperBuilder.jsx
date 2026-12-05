import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { isPlatform } from '../../config/organisation.js';
import { ArrowDown, ArrowUp, Check, Layers, Lock, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DetailEditToggle } from '../../components/DetailEditToggle.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { RichText } from '../../components/RichText.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/Toast.jsx';
import { toPlainText } from '../../lib/rich-text.js';
import {
  button,
  card,
  cardHead,
  cn,
  emptyInline,
  fieldError,
  fieldHint,
  fieldLabel,
  iconButtonSm,
  inputNarrow,
  inputSm,
  levelText,
  muted,
  rowBetween,
  searchField,
  searchIcon,
  searchInput,
  sectionTitle,
  select,
  small,
  strong,
  badge,
  tone,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { questionApi } from '../../api/endpoints.js';
import {
  DIFFICULTIES,
  TYPE_META,
  TYPE_ORDER,
  hasImages,
  refId,
} from '../questions/question-model.js';
import { TypeIcon } from '../questions/TypeIcon.jsx';
import { useUnsavedChangesGuard } from '../questions/useUnsavedChangesGuard.js';
import {
  newSection,
  paperPayload,
  paperStateFromExam,
  questionMarks,
  sectionTotal,
  validatePaper,
} from './exam-form.js';
import { useSetExamPaper } from './queries.js';

const stemClass = 'line-clamp-2 font-medium [&_p+p]:mt-0';
const metaClass = 'flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-text-muted';
const itemClass = 'flex items-start gap-2.5 rounded-md border px-3 py-2.5';
const sectionTitleInput =
  'h-8 min-w-0 flex-1 rounded-sm border border-border-strong bg-surface px-3 font-semibold transition-[border-color,box-shadow] duration-[120ms] hover:border-border-hover focus:border-primary focus:shadow-focus focus:outline-none aria-invalid:border-danger read-only:bg-surface-muted read-only:text-text-muted';
const inputNarrowCompact =
  'h-[34px] w-14 rounded-sm border border-border-strong bg-surface px-2 transition-[border-color,box-shadow] duration-[120ms] hover:border-border-hover focus:border-primary focus:shadow-focus focus:outline-none aria-invalid:border-danger read-only:bg-surface-muted read-only:text-text-muted';

const SCHEMES = [
  {
    value: 'section',
    label: 'Section-wise',
    hint: 'Every question in a section earns the same marks and negative marks.',
  },
  {
    value: 'question',
    label: 'Question-wise',
    hint: 'Each question has its own marks and negative marks.',
  },
];

/**
 * Two panes: the question bank (filtered to the exam's subjects) on the left,
 * the paper on the right. The paper is a list of sections, and exactly one
 * marking scheme applies to the whole paper. Edits are local until "Save paper".
 */
function questionKey(questionId, source) {
  return (source ?? 'private') + ':' + questionId;
}

export function PaperBuilder({ exam, canEdit = false, editable, savePaper }) {
  // `editable` kept as an alias while call sites migrate to canEdit.
  const allowed = canEdit || editable;
  const toast = useToast();
  const examSave = useSetExamPaper(exam.id);
  const save = savePaper ?? examSave;
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState(() => paperStateFromExam(exam));
  const [activeUid, setActiveUid] = useState(() => state.sections[0]?.uid);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const { blocker, markClean } = useUnsavedChangesGuard(dirty);
  const isEditing = allowed && editing;

  function cancelEditing() {
    const next = paperStateFromExam(exam);
    setState(next);
    setActiveUid(next.sections[0]?.uid);
    setErrors({});
    setDirty(false);
    markClean();
    setEditing(false);
  }

  const bySection = state.markingScheme === 'section';
  const active = state.sections.find((section) => section.uid === activeUid) ?? state.sections[0];

  const inPaper = useMemo(
    () =>
      new Set(
        state.sections.flatMap((section) =>
          section.questions.map((entry) => questionKey(entry.questionId, entry.source)),
        ),
      ),
    [state],
  );

  function change(updater) {
    setState(updater);
    setDirty(true);
  }

  function updateSection(uid, changes) {
    change((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.uid === uid ? { ...section, ...changes } : section,
      ),
    }));
  }

  function updateEntry(sectionUid, questionId, changes) {
    change((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.uid !== sectionUid
          ? section
          : {
              ...section,
              questions: section.questions.map((entry) =>
                questionKey(entry.questionId, entry.source) === questionId
                  ? { ...entry, ...changes }
                  : entry,
              ),
            },
      ),
    }));
  }

  function addSection() {
    const section = newSection(state.sections.length);
    change((current) => ({ ...current, sections: [...current.sections, section] }));
    setActiveUid(section.uid);
  }

  function removeSection(uid) {
    change((current) => ({
      ...current,
      sections: current.sections.filter((section) => section.uid !== uid),
    }));
    if (activeUid === uid) setActiveUid(state.sections.find((section) => section.uid !== uid)?.uid);
  }

  function moveSection(index, delta) {
    change((current) => {
      const sections = [...current.sections];
      const target = index + delta;
      if (target < 0 || target >= sections.length) return current;
      [sections[index], sections[target]] = [sections[target], sections[index]];
      return { ...current, sections };
    });
  }

  function addQuestion(question) {
    if (!active) return;
    // Question-wise papers start a new question at the section's marks, a sensible default.
    const entry = {
      questionId: question.id,
      source: question.source,
      marks: bySection ? '' : active.marksPerQuestion || '1',
      negativeMarks: bySection ? '' : active.negativeMarksPerQuestion || '0',
      question,
    };
    updateSection(active.uid, { questions: [...active.questions, entry] });
  }

  function removeQuestion(sectionUid, questionId) {
    const section = state.sections.find((item) => item.uid === sectionUid);
    updateSection(sectionUid, {
      questions: section.questions.filter(
        (entry) => questionKey(entry.questionId, entry.source) !== questionId,
      ),
    });
  }

  function moveQuestion(sectionUid, index, delta) {
    const section = state.sections.find((item) => item.uid === sectionUid);
    const questions = [...section.questions];
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    [questions[index], questions[target]] = [questions[target], questions[index]];
    updateSection(sectionUid, { questions });
  }

  function setScheme(value) {
    if (value === state.markingScheme) return;
    change((current) => ({
      ...current,
      markingScheme: value,
      // Switching to question-wise seeds each question with its section's marks.
      sections:
        value === 'question'
          ? current.sections.map((section) => ({
              ...section,
              questions: section.questions.map((entry) => ({
                ...entry,
                marks: entry.marks === '' ? section.marksPerQuestion : entry.marks,
                negativeMarks:
                  entry.negativeMarks === ''
                    ? section.negativeMarksPerQuestion
                    : entry.negativeMarks,
              })),
            }))
          : current.sections,
    }));
    setErrors({});
  }

  async function submit() {
    if (state.sections.length === 0) {
      toast.error('Add a section first', 'A paper needs at least one section.');
      return;
    }
    const found = validatePaper(state);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error('Some marks need attention', 'Check the highlighted fields.');
      return;
    }

    try {
      const updated = await save.mutateAsync(paperPayload(state));
      markClean();
      setDirty(false);
      setEditing(false);
      const next = paperStateFromExam(updated);
      const activeIndex = state.sections.findIndex((section) => section.uid === activeUid);
      setState(next);
      setActiveUid(next.sections[Math.max(activeIndex, 0)]?.uid);
      toast.success(
        'Paper saved',
        `${updated.questionCount} questions · ${updated.totalMarks} marks`,
      );
    } catch (error) {
      const fieldErrors = {};
      for (const issue of Array.isArray(error.details) ? error.details : []) {
        if (issue.field) fieldErrors[issue.field.replace(/^body\./, '')] = issue.message;
      }
      setErrors(fieldErrors);
      const detail =
        error.code === 'INVALID_QUESTIONS'
          ? 'Some questions were deactivated or removed. Take them out and save again.'
          : error.code === 'QUESTION_SUBJECT_MISMATCH'
            ? 'Some questions are outside this exam’s subjects.'
            : error.code === 'QUESTION_CLASS_MISMATCH'
              ? 'Some questions are not tagged with any of this exam’s classes.'
              : error.code === 'DUPLICATE_QUESTION'
                ? 'A question appears in more than one section.'
                : error.message;
      toast.error('Could not save the paper', detail);
    }
  }

  const totalMarks = state.sections.reduce((sum, section) => sum + sectionTotal(state, section), 0);
  const totalQuestions = state.sections.reduce((sum, section) => sum + section.questions.length, 0);

  return (
    <div className="grid grid-cols-2 items-start gap-4 max-[1100px]:grid-cols-1">
      {isEditing && active ? (
        <QuestionPicker
          exam={exam}
          inPaper={inPaper}
          onAdd={addQuestion}
          targetLabel={active.title || 'this section'}
        />
      ) : (
        <div className="flex flex-row items-center gap-3 rounded-lg border border-border bg-surface p-5 text-text-muted">
          <Lock size={18} aria-hidden="true" />
          <p className={muted}>
            {!allowed
              ? 'The paper is frozen while the exam is published. Unpublish it to change questions.'
              : editing
                ? 'Add a section to start picking questions.'
                : 'Click Edit paper to change sections and questions.'}
          </p>
        </div>
      )}

      <section
        className={cn(card, 'sticky top-4 max-[1100px]:static')}
        aria-labelledby="paper-heading"
      >
        <div className={cardHead}>
          <h2 id="paper-heading" className={sectionTitle}>
            Paper
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <span className="whitespace-nowrap text-text-muted">
              {totalQuestions} questions · <span className={strong}>{totalMarks}</span> marks
            </span>
            <DetailEditToggle
              editing={editing}
              onEdit={() => setEditing(true)}
              onCancel={cancelEditing}
              canEdit={allowed}
              editLabel="Edit paper"
              hint={allowed ? undefined : 'Published'}
            />
          </div>
        </div>

        <fieldset className="flex flex-col gap-1.5" disabled={!isEditing}>
          <legend className={fieldLabel}>Marking</legend>
          <div
            className="grid grid-cols-2 gap-2 max-sm:grid-cols-1"
            role="radiogroup"
            aria-label="Marking scheme"
          >
            {SCHEMES.map((scheme) => (
              <button
                key={scheme.value}
                type="button"
                role="radio"
                aria-checked={state.markingScheme === scheme.value}
                className={cn(
                  'flex flex-col items-start gap-0.5 rounded-md border px-3 py-2.5 text-left',
                  state.markingScheme === scheme.value
                    ? 'border-primary bg-primary-soft shadow-[0_0_0_1px_var(--color-primary)]'
                    : 'border-border-strong bg-surface',
                )}
                onClick={() => setScheme(scheme.value)}
              >
                <span className={strong}>{scheme.label}</span>
                <span className={cn(muted, small)}>{scheme.hint}</span>
              </button>
            ))}
          </div>
          <p className={fieldHint}>Only one rule applies to the whole paper.</p>
        </fieldset>

        <ol className="flex flex-col gap-3">
          {state.sections.map((section, sectionIndex) => {
            const isActive = section.uid === active?.uid;
            const prefix = `sections.${sectionIndex}`;
            return (
              <li
                key={section.uid}
                className={cn(
                  'flex flex-col gap-2 rounded-md border p-3',
                  isActive
                    ? 'border-primary bg-surface shadow-[0_0_0_1px_var(--color-primary-soft-border)]'
                    : 'border-border bg-surface-muted',
                )}
              >
                <div className="flex items-center gap-2 max-sm:flex-wrap">
                  <button
                    type="button"
                    className={cn(
                      'inline-flex h-7 items-center gap-1 rounded-full border px-2 text-xs font-semibold whitespace-nowrap',
                      isActive
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-border-strong bg-surface text-text-muted',
                    )}
                    onClick={() => setActiveUid(section.uid)}
                    aria-pressed={isActive}
                    title="Add questions from the bank to this section"
                    disabled={!isEditing}
                  >
                    <Layers size={14} aria-hidden="true" />
                    {isActive ? 'Adding here' : 'Add here'}
                  </button>
                  <input
                    className={sectionTitleInput}
                    aria-invalid={errors[`${prefix}.title`] ? true : undefined}
                    value={section.title}
                    onChange={(event) => updateSection(section.uid, { title: event.target.value })}
                    aria-label={`Section ${sectionIndex + 1} name`}
                    maxLength={120}
                    disabled={!isEditing}
                  />
                  <span className={cn(muted, small, 'whitespace-nowrap')}>
                    {section.questions.length} q · {sectionTotal(state, section)} marks
                  </span>
                  {isEditing && (
                    <span className="flex gap-0.5">
                      <button
                        type="button"
                        className={iconButtonSm}
                        onClick={() => moveSection(sectionIndex, -1)}
                        disabled={sectionIndex === 0}
                        aria-label="Move section up"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className={iconButtonSm}
                        onClick={() => moveSection(sectionIndex, 1)}
                        disabled={sectionIndex === state.sections.length - 1}
                        aria-label="Move section down"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className={iconButtonSm}
                        onClick={() => removeSection(section.uid)}
                        disabled={state.sections.length === 1}
                        aria-label="Remove section"
                        title={
                          section.questions.length
                            ? 'Removes the section and its questions from the paper'
                            : 'Remove section'
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  )}
                </div>

                <input
                  className={inputSm}
                  value={section.instructions}
                  onChange={(event) =>
                    updateSection(section.uid, { instructions: event.target.value })
                  }
                  placeholder="Instructions for this section (optional)"
                  aria-label={`Section ${sectionIndex + 1} instructions`}
                  maxLength={1000}
                  disabled={!isEditing}
                />

                {bySection && (
                  <div className="flex flex-wrap gap-3">
                    <MarksInput
                      label="Marks per question"
                      value={section.marksPerQuestion}
                      error={errors[`${prefix}.marksPerQuestion`]}
                      onChange={(value) => updateSection(section.uid, { marksPerQuestion: value })}
                      disabled={!isEditing}
                    />
                    <MarksInput
                      label="Negative per wrong answer"
                      value={section.negativeMarksPerQuestion}
                      error={errors[`${prefix}.negativeMarksPerQuestion`]}
                      onChange={(value) =>
                        updateSection(section.uid, { negativeMarksPerQuestion: value })
                      }
                      disabled={!isEditing}
                    />
                  </div>
                )}

                {section.questions.length === 0 ? (
                  <p className={emptyInline}>
                    {isEditing
                      ? 'No questions yet. Pick this section, then add questions from the bank.'
                      : 'No questions.'}
                  </p>
                ) : (
                  <ol className="flex flex-col gap-2">
                    {section.questions.map((entry, index) => {
                      const qPrefix = `${prefix}.questions.${index}`;
                      const problem = !entry.question || entry.question.isActive === false;
                      return (
                        <li
                          key={questionKey(entry.questionId, entry.source)}
                          className={cn(
                            itemClass,
                            problem
                              ? 'border-warning-border bg-warning-soft'
                              : 'border-border bg-surface',
                          )}
                        >
                          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-bold text-text-muted">
                            {index + 1}
                          </span>
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            {entry.question?.stem ? (
                              <RichText html={entry.question.stem} className={stemClass} />
                            ) : (
                              <p className={cn('line-clamp-2 font-medium', muted)}>
                                {entry.question
                                  ? 'Image-only question'
                                  : 'Question no longer exists'}
                              </p>
                            )}
                            <p className={metaClass}>
                              {entry.question && (
                                <>
                                  <span>{TYPE_META[entry.question.type]?.label}</span>
                                  <span className={levelText[entry.question.difficulty]}>
                                    {entry.question.difficulty}
                                  </span>
                                  {hasImages(entry.question) && <span>Has images</span>}
                                </>
                              )}
                              {entry.source === 'global' && (
                                <span className={metaClass}>Global bank</span>
                              )}
                              {entry.question?.isActive === false && (
                                <span className={cn(badge, tone.amber)}>Deactivated</span>
                              )}
                            </p>
                          </div>

                          {bySection ? (
                            <span className={cn(muted, small, 'self-center whitespace-nowrap')}>
                              {questionMarks(state, section, entry)} marks
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5">
                              <MarksInput
                                compact
                                label={`Marks for question ${index + 1}`}
                                value={entry.marks}
                                error={errors[`${qPrefix}.marks`]}
                                onChange={(value) =>
                                  updateEntry(
                                    section.uid,
                                    questionKey(entry.questionId, entry.source),
                                    { marks: value },
                                  )
                                }
                                disabled={!isEditing}
                              />
                              <MarksInput
                                compact
                                negative
                                label={`Negative marks for question ${index + 1}`}
                                value={entry.negativeMarks}
                                error={errors[`${qPrefix}.negativeMarks`]}
                                onChange={(value) =>
                                  updateEntry(
                                    section.uid,
                                    questionKey(entry.questionId, entry.source),
                                    {
                                      negativeMarks: value,
                                    },
                                  )
                                }
                                disabled={!isEditing}
                              />
                            </span>
                          )}

                          {isEditing && (
                            <span className="flex gap-0.5">
                              <button
                                type="button"
                                className={iconButtonSm}
                                onClick={() => moveQuestion(section.uid, index, -1)}
                                disabled={index === 0}
                                aria-label="Move up"
                              >
                                <ArrowUp size={14} />
                              </button>
                              <button
                                type="button"
                                className={iconButtonSm}
                                onClick={() => moveQuestion(section.uid, index, 1)}
                                disabled={index === section.questions.length - 1}
                                aria-label="Move down"
                              >
                                <ArrowDown size={14} />
                              </button>
                              <button
                                type="button"
                                className={iconButtonSm}
                                onClick={() =>
                                  removeQuestion(
                                    section.uid,
                                    questionKey(entry.questionId, entry.source),
                                  )
                                }
                                aria-label="Remove from paper"
                              >
                                <Trash2 size={14} />
                              </button>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </li>
            );
          })}
        </ol>

        {isEditing && (
          <>
            <button type="button" className={button('dashed', 'sm')} onClick={addSection}>
              <Plus size={14} aria-hidden="true" />
              Add section
            </button>
            <div className={rowBetween}>
              <span className={cn(muted, small)}>
                {dirty ? 'Unsaved changes' : 'All changes saved'}
              </span>
              <div className="flex gap-2">
                <button type="button" className={button('secondary')} onClick={cancelEditing}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={button('primary')}
                  onClick={submit}
                  disabled={!dirty || save.isPending}
                >
                  {save.isPending ? 'Saving…' : 'Save paper'}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Discard paper changes?"
        description="You have unsaved changes to this paper."
        confirmLabel="Discard"
        tone="danger"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
    </div>
  );
}

function MarksInput({
  label,
  value,
  onChange,
  error,
  disabled,
  compact = false,
  negative = false,
}) {
  return (
    <label className="flex flex-col gap-1" title={error}>
      <span
        className={
          compact
            ? 'sr-only'
            : 'flex flex-wrap items-baseline gap-2 text-xs font-semibold text-text'
        }
      >
        {label}
      </span>
      <span className="inline-flex items-center gap-0.5">
        {negative && compact && (
          <span className="font-bold text-danger" aria-hidden="true">
            −
          </span>
        )}
        <input
          className={compact ? inputNarrowCompact : inputNarrow}
          type="number"
          min="0"
          max="100"
          step="0.25"
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          placeholder={negative ? '0' : ''}
        />
      </span>
      {error && !compact && <span className={fieldError}>{error}</span>}
    </label>
  );
}
function QuestionPicker({ exam, inPaper, onAdd, targetLabel }) {
  const [source, setSource] = useState('private');
  const global = source === 'global';
  const curriculum = useQuery({
    queryKey: ['global-bank', 'curriculum'],
    queryFn: async () => (await api.get('/global-bank/curriculum')).data,
    enabled: global,
  });
  const subjects = global ? (curriculum.data?.subjects ?? []) : exam.subjectIds;
  const examClasses = global ? (curriculum.data?.classes ?? []) : (exam.classIds ?? []);
  const [subjectId, setSubjectId] = useState(refId(exam.subjectIds[0]));
  const [classId, setClassId] = useState(refId(exam.classIds?.[0]));
  const [boardId, setBoardId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [type, setType] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const debounced = useDebouncedValue(search.trim(), 300);

  const query = {
    page,
    limit: pageSize,
    sort: '-updatedAt',
    subjectId: subjectId || undefined,
    classId: classId || undefined,
    type: type || undefined,
    difficulty: difficulty || undefined,
    search: debounced || undefined,
    isActive: true,
    boardId: (global && boardId) || undefined,
    topicId: (global && topicId) || undefined,
  };
  const list = useQuery({
    queryKey: ['paper-picker', source, query],
    queryFn: ({ signal }) =>
      global
        ? api.get('/global-bank/questions', { signal, query })
        : questionApi.list(query, { signal }),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === source ? keepPreviousData(previous) : undefined,
  });

  const items = list.data?.data ?? [];

  function switchBank(nextSource) {
    setSource(nextSource);
    setSubjectId(nextSource === 'global' ? '' : refId(exam.subjectIds[0]));
    setClassId(nextSource === 'global' ? '' : refId(exam.classIds?.[0]));
    setBoardId('');
    setTopicId('');
    setPage(1);
  }

  function filter(setter) {
    return (event) => {
      setter(event.target.value);
      setPage(1);
    };
  }

  return (
    <section className={card} aria-labelledby="picker-heading">
      <div className={cardHead}>
        <h2 id="picker-heading" className={sectionTitle}>
          Question bank
        </h2>
        <span className={cn(muted, small)}>Adding to {targetLabel}</span>
        {list.isFetching && <Spinner size={14} />}
      </div>

      {!isPlatform && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Question bank source">
          {['private', 'global'].map((bank) => (
            <button
              key={bank}
              type="button"
              className={button(source === bank ? 'primary' : 'secondary', 'sm')}
              aria-pressed={source === bank}
              onClick={() => switchBank(bank)}
            >
              {bank === 'private' ? 'Private Question Bank' : 'Global Question Bank'}
            </button>
          ))}
        </div>
      )}
      <ErrorNotice
        error={curriculum.error}
        title="Could not load Global filters"
        onRetry={curriculum.refetch}
      />

      <div className="grid grid-cols-3 gap-2">
        <label className={cn(searchInput, 'col-span-full')}>
          <Search size={16} className={searchIcon} aria-hidden="true" />
          <span className="sr-only">Search questions</span>
          <input
            className={searchField}
            type="search"
            placeholder="Search question text"
            value={search}
            onChange={filter(setSearch)}
          />
        </label>
        <select
          className={select}
          value={subjectId}
          onChange={filter(setSubjectId)}
          aria-label="Subject"
        >
          {global && <option value="">All Global subjects</option>}
          {subjects.map((subject) => (
            <option key={refId(subject)} value={refId(subject)}>
              {subject.code} · {subject.name}
            </option>
          ))}
        </select>
        {examClasses.length > 0 && (
          <select
            className={select}
            value={classId}
            onChange={filter(setClassId)}
            aria-label="Class"
          >
            {global && <option value="">All Global classes</option>}
            {examClasses.map((item) => (
              <option key={refId(item)} value={refId(item)}>
                {item.code} · {item.name}
              </option>
            ))}
          </select>
        )}
        {global && (
          <>
            <select
              className={select}
              value={boardId}
              onChange={filter(setBoardId)}
              aria-label="Global board"
            >
              <option value="">All Global boards</option>
              {(curriculum.data?.boards ?? []).map((board) => (
                <option key={refId(board)} value={refId(board)}>
                  {board.name}
                </option>
              ))}
            </select>
            <select
              className={select}
              value={topicId}
              onChange={filter(setTopicId)}
              aria-label="Global topic"
            >
              <option value="">All Global topics</option>
              {(curriculum.data?.topics ?? []).map((topic) => (
                <option key={refId(topic)} value={refId(topic)}>
                  {topic.name}
                </option>
              ))}
            </select>
          </>
        )}
        <select className={select} value={type} onChange={filter(setType)} aria-label="Type">
          <option value="">All types</option>
          {TYPE_ORDER.map((value) => (
            <option key={value} value={value}>
              {TYPE_META[value].label}
            </option>
          ))}
        </select>
        <select
          className={select}
          value={difficulty}
          onChange={filter(setDifficulty)}
          aria-label="Difficulty"
        >
          <option value="">Any difficulty</option>
          {DIFFICULTIES.map((level) => (
            <option key={level} value={level}>
              {level[0].toUpperCase() + level.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <ErrorNotice error={list.error} title="Couldn't load questions" onRetry={list.refetch} />

      <ul className="flex flex-col gap-2">
        {!list.isPending && items.length === 0 && (
          <li className={emptyInline}>No active questions match in this subject.</li>
        )}
        {items.map((question) => {
          const added = inPaper.has(questionKey(question.id, source));
          return (
            <li
              key={question.id}
              className={cn(itemClass, 'border-border', added ? 'bg-surface-muted' : 'bg-surface')}
            >
              <TypeIcon type={question.type} size={14} tile="sm" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {question.stem ? (
                  <RichText html={question.stem} className={stemClass} />
                ) : (
                  <p className={cn('line-clamp-2 font-medium', muted)}>Image-only question</p>
                )}
                <p className={metaClass}>
                  <span>{TYPE_META[question.type]?.label}</span>
                  <span className={levelText[question.difficulty]}>{question.difficulty}</span>
                  {hasImages(question) && <span>Has images</span>}
                </p>
              </div>
              <button
                type="button"
                className={button(added ? 'secondary' : 'primary', 'sm')}
                onClick={() => onAdd(global ? { ...question, source } : question)}
                disabled={added}
                aria-label={
                  added
                    ? 'Already in paper'
                    : `Add to ${targetLabel}: ${toPlainText(question.stem) || 'image question'}`
                }
              >
                {added ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Plus size={14} aria-hidden="true" />
                )}
                {added ? 'Added' : 'Add'}
              </button>
            </li>
          );
        })}
      </ul>

      <Pagination
        page={page}
        totalPages={list.data?.meta?.totalPages}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        onChange={setPage}
      />
    </section>
  );
}
