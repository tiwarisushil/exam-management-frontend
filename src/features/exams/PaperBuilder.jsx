import { Blueprint } from './Blueprint.jsx';
import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { MarkingRulesFields } from './MarkingRulesFields.jsx';
import { SectionQuestionLimitField } from './SectionQuestionLimitField.jsx';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { isPlatform } from '../../config/organisation.js';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { QuestionMedia } from '../attempts/AnswerWidgets.jsx';
import { RichText } from '../../components/RichText.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { toPlainText } from '../../lib/rich-text.js';
import {
  button,
  card,
  cn,
  emptyInline,
  fieldHint,
  iconButtonSm,
  inputSm,
  levelText,
  linkQuiet,
  muted,
  rowBetween,
  searchField,
  searchIcon,
  searchInput,
  sectionTitle,
  select,
  small,
  badge,
  tone,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { questionApi } from '../../api/endpoints.js';
import { AiGeneratedBadge } from '../questions/AiGeneratedBadge.jsx';
import { GenerationProgress } from '../questions/QuestionGeneration.jsx';
import {
  DIFFICULTIES,
  TYPE_META,
  TYPE_ORDER,
  hasImages,
  refId,
} from '../questions/question-model.js';
import { DetailDialog } from '../../components/DetailDialog.jsx';
import { QuestionInfoButton, QuestionInfoDialog } from '../questions/QuestionInfo.jsx';
import { TypeIcon } from '../questions/TypeIcon.jsx';
import { useQuestion } from '../questions/queries.js';
import { useQuestionGeneration } from '../questions/useQuestionGeneration.js';
import { useUnsavedChangesGuard } from '../questions/useUnsavedChangesGuard.js';
import {
  allocateSectionSlots,
  examBoards,
  newSection,
  paperPayload,
  MARKING_MODE_LABELS,
  changeMarkingScheme,
  paperStateFromExam,
  questionMarkingRule,
  questionMarks,
  replaceSectionQuestions,
  sectionTotal,
  sectionLimitTotal,
  sectionSlotsLeft,
  validatePaper,
} from './exam-form.js';
import { useSetExamPaper } from './queries.js';
import { RandomPaperQuestionsDialog } from './RandomPaperQuestionsDialog.jsx';

const stemClass = 'line-clamp-2 font-medium [&_p+p]:mt-0';
const metaClass = 'flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-text-muted';
const itemClass = 'flex items-start gap-2.5 border px-3 py-2.5';
const sectionTitleInput =
  'h-8 min-w-0 flex-1 border border-border-strong bg-surface px-3 font-semibold transition-[border-color,box-shadow] duration-[120ms] hover:border-border-hover focus:border-primary focus:shadow-focus focus:outline-none aria-invalid:border-danger read-only:bg-surface-muted read-only:text-text-muted';
/**
 * The paper is a list of sections with one marking scheme.
 * Edits are local until "Save paper".
 */
function questionKey(questionId, source) {
  return (source ?? 'private') + ':' + questionId;
}

export function PaperTabActions({ canEdit, onOpen }) {
  return (
    <>
      {canEdit && (
        <button type="button" className={linkQuiet} onClick={() => onOpen('manage')}>
          <Layers size={15} aria-hidden="true" /> Sections
        </button>
      )}
      <button type="button" className={button('secondary', 'sm')} onClick={() => onOpen('preview')}>
        <Eye size={15} aria-hidden="true" /> Preview
      </button>
    </>
  );
}

export function PaperBuilder({
  exam,
  canEdit = false,
  editable,
  savePaper,
  detailsStep = false,
  paperStep = true,
  openPanel,
  setOpenPanel,
  onContinueToStudents,
  enableQuestionRegeneration = false,
  mockExam = false,
}) {
  // `editable` kept as an alias while call sites migrate to canEdit.
  const allowed = canEdit || editable;
  const { user, can } = useAuth();
  const canBrowseGlobal = !isPlatform && can(PERMISSIONS.EXAM_MANAGE);
  const toast = useToast();
  const examSave = useSetExamPaper(exam.id);
  const save = savePaper ?? examSave;
  const [detail, setDetail] = useState(null);
  const [state, setState] = useState(() => paperStateFromExam(exam));
  const [blueprint, setBlueprint] = useState(exam.curriculumTargets ?? []);
  const [activeUid, setActiveUid] = useState(() => state.sections[0]?.uid);
  const [pickerFilters, setPickerFilters] = useState(() => ({
    subjectId: canBrowseGlobal ? '' : refId(exam.subjectIds[0]),
    topicId: '',
    page: 1,
  }));
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const { blocker, markClean } = useUnsavedChangesGuard(dirty);
  const regeneration = useQuestionGeneration(user?.id, enableQuestionRegeneration, {
    replacementFor: enableQuestionRegeneration ? exam.id : undefined,
  });
  const completed = enableQuestionRegeneration && regeneration.job.data?.status === 'completed';
  const replacement = useQuestion(completed ? regeneration.job.data.questionIds[0] : undefined);
  const replacementQuestion = replacement.data;
  const target = regeneration.request?.payload;
  const { dismiss } = regeneration;
  const regenerating =
    enableQuestionRegeneration &&
    (regeneration.busy || regeneration.blocked || Boolean(completed && target));
  const isEditing = allowed && !regenerating;

  useEffect(() => {
    if (!target || !replacementQuestion) return;
    setState((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === target.sectionId
          ? {
              ...section,
              questions: section.questions.map((entry) =>
                entry.questionId === target.questionId && entry.source !== 'global'
                  ? { ...entry, questionId: replacementQuestion.id, question: replacementQuestion }
                  : entry,
              ),
            }
          : section,
      ),
    }));
    setDetail((current) => (current?.questionId === target.questionId ? null : current));
    dismiss();
    toast.success('Question replaced', 'The replacement was saved to the Global Question Bank.');
  }, [dismiss, replacementQuestion, target, toast]);

  async function regenerateQuestion(sectionId, questionId) {
    if (!allowed || dirty || save.isPending || regenerating) return;
    try {
      await regeneration.start({ sectionId, questionId });
    } catch (error) {
      toast.error('Could not regenerate the question', error.message);
    }
  }

  function regenerationButton(section, entry) {
    if (
      !enableQuestionRegeneration ||
      !allowed ||
      !regeneration.availability?.enabled ||
      !section.id ||
      !entry.question ||
      entry.source === 'global'
    )
      return null;
    const disabled = dirty || save.isPending || regenerating;
    const label = dirty ? 'Save paper changes before regenerating' : 'Regenerate question';
    return (
      <button
        type="button"
        className={cn(button('secondary', 'sm'), 'shrink-0')}
        title={label}
        disabled={disabled}
        onClick={() => regenerateQuestion(section.id, entry.questionId)}
      >
        <RefreshCw size={14} aria-hidden="true" />
        {regenerating && target?.questionId === entry.questionId ? 'Regenerating…' : 'Regenerate'}
      </button>
    );
  }

  const regenerationProgress =
    enableQuestionRegeneration &&
    (completed ? (
      replacement.error ? (
        <ErrorNotice
          error={replacement.error}
          title="Could Not Load the Replacement"
          onRetry={replacement.refetch}
        />
      ) : (
        <p role="status" className={fieldHint}>
          Loading the replacement…
        </p>
      )
    ) : (
      <GenerationProgress generation={regeneration} />
    ));

  function selectSubject(subjectId) {
    setPickerFilters({ subjectId, topicId: '', page: 1 });
  }

  function cancelEditing() {
    const next = paperStateFromExam(exam);
    setState(next);
    setBlueprint(exam.curriculumTargets ?? []);
    setActiveUid(next.sections[0]?.uid);
    setErrors({});
    setDirty(false);
    markClean();
    setOpenPanel(null);
  }

  const byQuestion = state.markingScheme === 'question';
  const active = state.sections.find((section) => section.uid === activeUid) ?? state.sections[0];
  const targets = exam.subjectQuestionTargets ?? [];
  const subjectTotal = targets.length
    ? targets.reduce((sum, { count }) => sum + count, 0)
    : undefined;
  const questionCounts = new Map();
  for (const section of state.sections) {
    for (const entry of section.questions) {
      const id = refId(entry.question?.subjectId);
      questionCounts.set(id, (questionCounts.get(id) ?? 0) + 1);
    }
  }
  const targetBySubject = new Map(targets.map(({ subjectId, count }) => [subjectId, count]));
  const outsideTargets = targets.length
    ? [...questionCounts].reduce(
        (sum, [id, count]) => sum + (targetBySubject.has(id) ? 0 : count),
        0,
      )
    : 0;

  function addRestriction(question) {
    if (!active || sectionSlotsLeft(active) === 0) return 'Section question limit reached';
    if (!targets.length) return '';
    const id = refId(question.subjectId);
    if (!targetBySubject.has(id)) return 'Subject is outside this paper’s targets';
    if ((questionCounts.get(id) ?? 0) >= targetBySubject.get(id)) return 'Subject target reached';
    return '';
  }

  const inPaper = useMemo(
    () =>
      new Map(
        state.sections.flatMap((section) =>
          section.questions.map((entry) => [
            questionKey(entry.questionId, entry.source),
            section.uid,
          ]),
        ),
      ),
    [state],
  );

  function change(updater) {
    if (regenerating) return;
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
    if (!active || addRestriction(question)) return;
    updateSection(active.uid, {
      questions: [...active.questions, entryForQuestion(question)],
    });
  }

  function entryForQuestion(question) {
    return {
      questionId: question.id,
      source: question.source,
      marks: byQuestion ? '1' : '',
      negativeMarks: byQuestion ? '0' : '',
      question,
    };
  }

  function reviewRandomQuestions(questions, subjectCounts, replace) {
    if (replace) {
      updateSection(active.uid, {
        questions: replaceSectionQuestions(active.questions, questions),
      });
    } else {
      const allocation = allocateSectionSlots(state.sections, questions.length);
      if (!allocation) {
        toast.error('The paper has too few open slots', 'Review the section limits and try again.');
        return;
      }
      const entries = questions.map(entryForQuestion);
      change((current) => {
        let offset = 0;
        const sections = current.sections.map((section, index) => {
          const count = allocation[index];
          if (!count) return section;
          const additions = entries.slice(offset, offset + count);
          offset += count;
          return { ...section, questions: [...section.questions, ...additions] };
        });
        return { ...current, sections };
      });
    }
    setOpenPanel('manage');
    const count = questions.length;
    const pickedBySubject = new Map();
    for (const question of questions) {
      const id = refId(question.subjectId);
      pickedBySubject.set(id, (pickedBySubject.get(id) ?? 0) + 1);
    }
    const shortages = subjectCounts.flatMap(({ subjectId, count: requested }) => {
      const picked = pickedBySubject.get(subjectId) ?? 0;
      if (picked === requested) return [];
      const subject = exam.subjectIds.find((item) => refId(item) === subjectId);
      return [`${subject?.name ?? subject?.code ?? 'Subject'} ${picked} of ${requested}`];
    });
    toast.success(
      `${count} ${count === 1 ? 'question' : 'questions'} ${replace ? 'replaced' : 'added'}`,
      shortages.length
        ? `Fewer eligible questions for ${shortages.join(', ')}. Review the selection before saving.`
        : 'Review the selection before saving your paper.',
    );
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

  async function submit(nextPaper = state, onSaved) {
    if (regenerating) return;
    if (nextPaper.markingScheme === 'question') {
      setOpenPanel('marking');
      toast.error(
        'Choose a marking rule',
        'Select Overall paper or Section-wise to save this draft.',
      );
      return;
    }
    if (nextPaper.sections.length === 0) {
      toast.error('Add a section first', 'A paper needs at least one section.');
      return;
    }
    const found = validatePaper(nextPaper, subjectTotal);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setOpenPanel(
        found.sectionQuestionLimits ||
          Object.keys(found).some((key) => /\.(title|questionLimit)$/.test(key))
          ? 'manage'
          : 'marking',
      );
      toast.error('Review the paper', 'Check the highlighted fields.');
      return;
    }

    try {
      const updated = await save.mutateAsync({
        ...paperPayload(nextPaper),
        curriculumTargets: blueprint,
      });
      markClean();
      setDirty(false);
      setOpenPanel(null);
      const next = paperStateFromExam(updated);
      const activeIndex = state.sections.findIndex((section) => section.uid === activeUid);
      setState(next);
      setBlueprint(updated.curriculumTargets ?? []);
      setActiveUid(next.sections[Math.max(activeIndex, 0)]?.uid);
      toast.success(
        detailsStep ? 'Marking rules saved' : 'Paper saved',
        `${updated.questionCount} questions · ${updated.totalMarks} marks`,
      );
      onSaved?.();
    } catch (error) {
      const fieldErrors = {};
      for (const issue of Array.isArray(error.details) ? error.details : []) {
        if (issue.field) fieldErrors[issue.field.replace(/^body\./, '')] = issue.message;
      }
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length > 0) setOpenPanel('manage');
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
    <div className="flex flex-col gap-4">
      {isEditing && paperStep && (
        <Blueprint
          exam={exam}
          mock={mockExam}
          state={state}
          targets={blueprint}
          canRecommend={!isPlatform && ['admin', 'teacher'].includes(user?.role)}
          globalAllowed={canBrowseGlobal}
          onChange={(rows) => {
            setBlueprint(rows);
            setDirty(true);
          }}
          onAdd={(rows) => reviewRandomQuestions(rows, [], false)}
        />
      )}
      {detailsStep && !allowed && (
        <div className="border-t border-border pt-4">
          <h3 className={sectionTitle}>Marking Rules</h3>
          <p className={muted}>
            {MARKING_MODE_LABELS[state.markingScheme] ?? 'Question-wise (legacy)'}
          </p>
          {state.markingScheme === 'paper' && <PreviewMarks rule={state} />}
          {state.markingScheme === 'section' &&
            state.sections.map((section) => (
              <div key={section.uid} className="flex justify-between gap-3">
                <span>{section.title}</span>
                <PreviewMarks rule={section} />
              </div>
            ))}
        </div>
      )}
      <div hidden={detailsStep}>
        <section
          aria-label="Paper actions"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-text-muted">
            <strong className="font-semibold text-text">
              {totalQuestions} {totalQuestions === 1 ? 'question' : 'questions'}
            </strong>
            <span className="mx-2">·</span>
            {totalMarks} {totalMarks === 1 ? 'mark' : 'marks'}
          </p>
          <div className="ml-auto flex max-w-full items-center gap-3 overflow-x-auto">
            {allowed && dirty && (
              <>
                <button
                  type="button"
                  className={linkQuiet}
                  disabled={save.isPending}
                  onClick={cancelEditing}
                >
                  Discard changes
                </button>
                <button
                  type="button"
                  className={button('primary', 'sm')}
                  disabled={save.isPending}
                  onClick={() => submit()}
                >
                  {save.isPending ? 'Saving…' : 'Save paper'}
                </button>
              </>
            )}
          </div>
        </section>
      </div>
      {allowed && (detailsStep || openPanel === 'marking') && (
        <MarkingRulesFields
          draft={state.markingScheme === 'question' ? changeMarkingScheme(state, 'section') : state}
          setDraft={(updater) => {
            change((current) =>
              updater(
                current.markingScheme === 'question'
                  ? changeMarkingScheme(current, 'section')
                  : current,
              ),
            );
          }}
          dirty={dirty || state.markingScheme === 'question'}
          saving={save.isPending || regenerating}
          configureSections={detailsStep}
          subjectTotal={subjectTotal}
          actionLabel={detailsStep ? 'Save paper settings' : 'Save paper'}
          onSave={() =>
            submit(
              state.markingScheme === 'question' ? changeMarkingScheme(state, 'section') : state,
            )
          }
          onCancel={cancelEditing}
        />
      )}
      <div hidden={detailsStep}>
        {openPanel !== 'preview' && openPanel !== 'manage' && regenerationProgress}
        {targets.length > 0 && (
          <section aria-label="Question targets" className="mb-3 flex flex-wrap items-center gap-2">
            {targets.map(({ subjectId, count }) => {
              const subject = exam.subjectIds.find((item) => refId(item) === subjectId);
              const added = questionCounts.get(subjectId) ?? 0;
              const canFilter = isEditing && Boolean(active);
              const selected = canFilter && pickerFilters.subjectId === subjectId;
              const Chip = canFilter ? 'button' : 'span';
              return (
                <Chip
                  key={subjectId}
                  className={cn(
                    'border px-3 py-1 text-sm',
                    selected
                      ? 'border-primary-soft-border bg-primary-soft text-primary-ink'
                      : 'border-border bg-surface',
                    canFilter &&
                      'cursor-pointer hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  )}
                  {...(canFilter && {
                    type: 'button',
                    'aria-pressed': selected,
                    onClick: () => selectSubject(subjectId),
                  })}
                >
                  {subject?.name || subject?.code || 'Subject'}{' '}
                  <strong>
                    {added}/{count}
                  </strong>
                </Chip>
              );
            })}
            {outsideTargets > 0 && (
              <p className="text-sm text-danger">
                {outsideTargets} {outsideTargets === 1 ? 'question is' : 'questions are'} outside
                the selected subjects.
              </p>
            )}
          </section>
        )}
        {isEditing && active && (
          <QuestionPicker
            visible={paperStep}
            canBrowseGlobal={canBrowseGlobal}
            exam={exam}
            filters={pickerFilters}
            setFilters={setPickerFilters}
            onSubjectChange={selectSubject}
            inPaper={inPaper}
            onInspect={setDetail}
            onAdd={addQuestion}
            onRandom={() => setOpenPanel('random')}
            saving={save.isPending}
            addRestriction={addRestriction}
            onRemove={removeQuestion}
            sections={state.sections}
            activeSection={active}
            onSectionChange={setActiveUid}
          />
        )}
      </div>
      {paperStep && allowed && openPanel === 'random' && active && (
        <RandomPaperQuestionsDialog
          source={canBrowseGlobal ? 'all' : 'private'}
          mockExam={mockExam}
          exam={exam}
          section={active}
          sections={state.sections}
          questionCounts={questionCounts}
          existingQuestionIds={state.sections.flatMap((section) =>
            section.questions
              .filter((entry) => entry.source !== 'global')
              .map((entry) => entry.questionId),
          )}
          globalQuestionIds={state.sections.flatMap((section) =>
            section.questions
              .filter((entry) => entry.source === 'global')
              .map((entry) => entry.questionId),
          )}
          onSelect={reviewRandomQuestions}
          onClose={() => setOpenPanel(null)}
        />
      )}
      {openPanel === 'preview' && (
        <DetailDialog title="Paper Preview" onClose={() => setOpenPanel(null)}>
          {regenerationProgress}
          <h3 className={sectionTitle}>{exam.title}</h3>
          {exam.description && <RichText html={exam.description} />}
          {totalQuestions === 0 && <p className={emptyInline}>No questions in this paper yet.</p>}
          {state.sections
            .filter((section) => section.questions.length > 0)
            .map((section) => (
              <section key={section.uid} className="flex flex-col gap-3">
                <h4 className={sectionTitle}>{section.title}</h4>
                {section.instructions && <RichText html={section.instructions} />}
                <ol className="list-decimal space-y-4 pl-6">
                  {section.questions.map((entry) => (
                    <li key={questionKey(entry.questionId, entry.source)}>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            {entry.question?.stem ? (
                              <RichText html={entry.question.stem} />
                            ) : (
                              !entry.question && 'Question no longer exists'
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <PreviewMarks rule={questionMarkingRule(state, section, entry)} />
                            {regenerationButton(section, entry)}
                          </div>
                        </div>
                        {entry.question && (
                          <QuestionMedia
                            media={entry.question.media}
                            optionsInImage={entry.question.optionsInImage}
                          />
                        )}
                        {!entry.question?.optionsInImage && entry.question?.options?.length > 0 && (
                          <ol className="list-[upper-alpha] space-y-2 pl-6">
                            {entry.question.options.map((option) => (
                              <li key={option.key}>
                                {option.text && <RichText html={option.text} />}
                                {option.image && <QuestionMedia media={[option.image]} />}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
        </DetailDialog>
      )}
      {openPanel === 'manage' && (
        <DetailDialog title="Manage Sections" onClose={() => setOpenPanel(null)}>
          {regenerationProgress}
          {subjectTotal != null && (
            <p
              role="status"
              className={
                sectionLimitTotal(state.sections) > subjectTotal
                  ? 'text-sm text-danger'
                  : 'text-sm text-text-muted'
              }
            >
              {sectionLimitTotal(state.sections)} of {subjectTotal} questions allocated to sections.
            </p>
          )}
          <ol className="flex flex-col gap-3">
            {state.sections.map((section, sectionIndex) => {
              const isActive = section.uid === active?.uid;
              const prefix = `sections.${sectionIndex}`;
              return (
                <li
                  key={section.uid}
                  className={cn(
                    'flex flex-col gap-2 border p-3',
                    isActive
                      ? 'border-primary bg-surface shadow-[0_0_0_1px_var(--color-primary-soft-border)]'
                      : 'border-border bg-surface-muted',
                  )}
                >
                  <div className="flex items-center gap-2 max-sm:flex-wrap">
                    <button
                      type="button"
                      className={cn(
                        'inline-flex h-7 items-center gap-1 border px-2 text-xs font-semibold whitespace-nowrap',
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
                      onChange={(event) =>
                        updateSection(section.uid, { title: event.target.value })
                      }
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

                  <SectionQuestionLimitField
                    section={section}
                    error={errors[`${prefix}.questionLimit`]}
                    disabled={!isEditing}
                    onChange={(questionLimit) => {
                      setErrors((current) => ({
                        ...current,
                        [`${prefix}.questionLimit`]: undefined,
                      }));
                      updateSection(section.uid, { questionLimit });
                    }}
                  />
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

                  {section.questions.length === 0 ? (
                    <p className={emptyInline}>
                      {isEditing
                        ? 'No questions yet. Pick this section, then add questions from the bank.'
                        : 'No questions.'}
                    </p>
                  ) : (
                    <ol className="flex flex-col gap-2">
                      {section.questions.map((entry, index) => {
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
                            <span className="inline-flex size-6 shrink-0 items-center justify-center bg-surface-muted text-xs font-bold text-text-muted">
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

                            {entry.question && (
                              <QuestionInfoButton entry={entry} onInspect={setDetail} />
                            )}
                            {regenerationButton(section, entry)}
                            <span className={cn(muted, small, 'self-center whitespace-nowrap')}>
                              {questionMarks(state, section, entry)} marks
                            </span>
                            {isEditing && state.sections.length > 1 && (
                              <select
                                className={cn(select, 'max-w-40')}
                                aria-label={`Section for question ${index + 1}`}
                                value={section.uid}
                                onChange={(event) => {
                                  const destination = event.target.value;
                                  const destinationSection = state.sections.find(
                                    (item) => item.uid === destination,
                                  );
                                  if (
                                    !destinationSection ||
                                    sectionSlotsLeft(destinationSection) === 0
                                  )
                                    return;
                                  change((current) => ({
                                    ...current,
                                    sections: current.sections.map((item) => {
                                      if (item.uid === section.uid)
                                        return {
                                          ...item,
                                          questions: item.questions.filter((q) => q !== entry),
                                        };
                                      if (item.uid === destination)
                                        return { ...item, questions: [...item.questions, entry] };
                                      return item;
                                    }),
                                  }));
                                }}
                              >
                                {state.sections.map((item) => (
                                  <option
                                    key={item.uid}
                                    value={item.uid}
                                    disabled={
                                      item.uid !== section.uid && sectionSlotsLeft(item) === 0
                                    }
                                  >
                                    {item.title}
                                  </option>
                                ))}
                              </select>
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
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={button('secondary')} onClick={cancelEditing}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={button(
                      onContinueToStudents && totalQuestions > 0 ? 'secondary' : 'primary',
                    )}
                    onClick={() => submit()}
                    disabled={!dirty || save.isPending}
                  >
                    {save.isPending ? 'Saving…' : 'Save paper'}
                  </button>
                  {onContinueToStudents && totalQuestions > 0 && (
                    <button
                      type="button"
                      className={button('primary')}
                      disabled={save.isPending}
                      onClick={() => {
                        if (dirty) submit(state, onContinueToStudents);
                        else {
                          setOpenPanel(null);
                          onContinueToStudents();
                        }
                      }}
                    >
                      {dirty ? 'Save and continue to Students' : 'Continue to Students'}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </DetailDialog>
      )}

      {detail && <QuestionInfoDialog entry={detail} onClose={() => setDetail(null)} />}
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Discard Paper Changes?"
        description="You have unsaved changes to this paper."
        confirmLabel="Discard"
        tone="danger"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
    </div>
  );
}

function PreviewMarks({ rule }) {
  const award = Number(rule.marksPerQuestion) || 0;
  const penalty = Number(rule.negativeMarksPerQuestion) || 0;
  return (
    <div
      className={cn(
        muted,
        small,
        'flex shrink-0 flex-col items-end gap-x-3 text-right tabular-nums sm:flex-row',
      )}
    >
      <span>
        Correct <strong>{award ? `+${award}` : '0'}</strong>
      </span>
      <span>
        Wrong <strong>{penalty ? `−${penalty}` : '0'}</strong>
      </span>
    </div>
  );
}

function QuestionPicker({
  visible,
  canBrowseGlobal,
  exam,
  filters,
  setFilters,
  onSubjectChange,
  inPaper,
  onAdd,
  onRandom,
  saving,
  addRestriction,
  onRemove,
  onInspect,
  sections,
  activeSection,
  onSectionChange,
}) {
  const targetLabel = activeSection.title || 'this section';
  const [bank, setBank] = useState(canBrowseGlobal ? 'all' : 'private');
  const source = canBrowseGlobal ? bank : 'private';
  const global = source === 'global';
  const combined = source === 'all';
  const showGlobal = source !== 'private';
  const [filtersOpen, setFiltersOpen] = useState(false);
  const curriculum = useQuery({
    queryKey: ['global-bank', 'curriculum'],
    queryFn: async () => (await api.get('/global-bank/curriculum')).data,
    enabled: visible && showGlobal,
  });
  const globalOptions = (items = []) =>
    combined ? items.map((item) => ({ ...item, global: true })) : items;
  const subjects = [
    ...(global ? [] : exam.subjectIds),
    ...globalOptions(showGlobal ? curriculum.data?.subjects : undefined),
  ];
  const examClasses = [
    ...(global ? [] : (exam.classIds ?? [])),
    ...globalOptions(showGlobal ? curriculum.data?.classes : undefined),
  ];
  const { subjectId, topicId, page } = filters;
  const [classId, setClassId] = useState(canBrowseGlobal ? '' : refId(exam.classIds?.[0]));
  const [boardId, setBoardId] = useState('');
  const selectedBoards = examBoards(exam);
  const selectedCodes = new Set(selectedBoards.map((board) => board.code));
  const matchingBoards = (curriculum.data?.boards ?? []).filter((board) =>
    selectedCodes.has(board.code),
  );
  const boardRestricted = selectedBoards.length > 0;
  const missingGlobalBoard =
    showGlobal && boardRestricted && curriculum.isSuccess && matchingBoards.length === 0;
  const [type, setType] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [search, setSearch] = useState('');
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
    boardIds: boardRestricted
      ? (global ? matchingBoards : selectedBoards).map(refId).join(',') || undefined
      : undefined,
    boardId: (!boardRestricted && showGlobal && boardId) || undefined,
    topicId: (showGlobal && topicId) || undefined,
    ...(combined && {
      localSubjectIds: exam.subjectIds.map(refId).join(',') || undefined,
      localClassIds: exam.classIds?.map(refId).join(',') || undefined,
      globalBoardIds: boardRestricted ? matchingBoards.map(refId).join(',') || 'none' : undefined,
    }),
  };
  const list = useQuery({
    queryKey: ['paper-picker', source, query],
    enabled:
      visible && (!global || !boardRestricted || (curriculum.isSuccess && !missingGlobalBoard)),
    queryFn: ({ signal }) =>
      global
        ? api.get('/global-bank/questions', { signal, query })
        : combined
          ? questionApi.library(query, { signal })
          : questionApi.list(query, { signal }),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === source &&
      previousQuery.queryKey[2]?.subjectId === query.subjectId
        ? keepPreviousData(previous)
        : undefined,
  });

  const filterCount = [
    canBrowseGlobal && !combined,
    subjectId,
    classId,
    showGlobal && topicId,
    showGlobal && !boardRestricted && boardId,
    type,
    difficulty,
  ].filter(Boolean).length;
  const items = global && missingGlobalBoard ? [] : (list.data?.data ?? []);

  function switchBank(nextSource) {
    setBank(nextSource);
    onSubjectChange(nextSource === 'private' ? refId(exam.subjectIds[0]) : '');
    setClassId(nextSource === 'private' ? refId(exam.classIds?.[0]) : '');
    setBoardId('');
  }

  function setPage(page) {
    setFilters((current) => ({ ...current, page }));
  }

  function filter(setter) {
    return (event) => {
      setter(event.target.value);
      setPage(1);
    };
  }

  return (
    <section className={card} aria-labelledby="picker-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 id="picker-heading" className={sectionTitle}>
            Add Questions
          </h2>
          <label className={cn(muted, small, 'flex min-w-0 items-center gap-2 whitespace-nowrap')}>
            Section
            <select
              className={cn(select, 'max-w-52 min-w-0')}
              value={activeSection.uid}
              onChange={(event) => onSectionChange(event.target.value)}
            >
              {sections.map((section, index) => (
                <option key={section.uid} value={section.uid}>
                  {section.title || `Section ${index + 1}`}
                  {section.questionLimit
                    ? ` (${section.questions.length}/${section.questionLimit})`
                    : ''}
                </option>
              ))}
            </select>
          </label>
          {onRandom && (
            <button
              type="button"
              className={button('secondary', 'sm')}
              onClick={onRandom}
              disabled={saving}
            >
              <Shuffle size={15} aria-hidden="true" /> Bulk add questions
            </button>
          )}
          {list.isFetching && <Spinner size={14} />}
        </div>
      </div>
      <ErrorNotice
        error={curriculum.error}
        title="Could Not Load Global Filters"
        onRetry={curriculum.refetch}
      />

      <div className="flex items-center gap-2">
        <label className={cn(searchInput, 'min-w-0 flex-1')}>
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
        <button
          type="button"
          className={button('secondary')}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen(!filtersOpen)}
        >
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters
          {filterCount > 0 && <span className={cn(badge, tone.blue)}>{filterCount}</span>}
        </button>
      </div>
      {missingGlobalBoard && curriculum.isSuccess && (
        <p className={fieldHint}>The Global bank has no matching boards.</p>
      )}
      {filtersOpen && (
        <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-2 lg:grid-cols-3">
          {canBrowseGlobal && (
            <label className={cn(muted, small, 'grid gap-1')}>
              Question bank
              <select
                className={select}
                value={source}
                onChange={(event) => switchBank(event.target.value)}
              >
                <option value="all">All questions</option>
                <option value="private">Organisation questions</option>
                <option value="global">Global Question Bank</option>
              </select>
            </label>
          )}
          <select
            className={select}
            value={subjectId}
            onChange={(event) => onSubjectChange(event.target.value)}
            aria-label="Subject"
          >
            {showGlobal && <option value="">All subjects</option>}
            {subjects.map((subject) => (
              <option key={refId(subject)} value={refId(subject)}>
                {subject.code} · {subject.name}
                {subject.global ? ' · Global' : ''}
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
              {showGlobal && <option value="">All classes</option>}
              {examClasses.map((item) => (
                <option key={refId(item)} value={refId(item)}>
                  {item.code} · {item.name}
                  {item.global ? ' · Global' : ''}
                </option>
              ))}
            </select>
          )}
          {showGlobal && (
            <>
              {!boardRestricted && (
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
              )}
              <select
                className={select}
                value={topicId}
                onChange={(event) => {
                  const topicId = event.target.value;
                  setFilters((current) => ({ ...current, topicId, page: 1 }));
                }}
                aria-label="Global topic"
              >
                <option value="">All Global topics</option>
                {(curriculum.data?.topics ?? [])
                  .filter((topic) => !subjectId || refId(topic.subjectId) === subjectId)
                  .map((topic) => (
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
      )}
      <ErrorNotice error={list.error} title="Couldn't Load Questions" onRetry={list.refetch} />

      <ul className="flex flex-col gap-2">
        {!(global && missingGlobalBoard) &&
          !list.isError &&
          !list.isPending &&
          items.length === 0 && (
            <li className={emptyInline}>No active questions match these filters.</li>
          )}
        {items.map((question) => {
          const questionSource = global || question.source === 'global' ? 'global' : 'private';
          const key = questionKey(question.id, questionSource);
          const added = inPaper.has(key);
          const restriction = added ? '' : addRestriction(question);
          return (
            <li
              key={key}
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
                  {questionSource === 'global' && (
                    <span className={cn(badge, tone.blue)}>Global</span>
                  )}
                  {question.aiGenerated && <AiGeneratedBadge />}
                  {hasImages(question) && <span>Has images</span>}
                  {restriction && <span>{restriction}</span>}
                </p>
              </div>
              <QuestionInfoButton
                entry={{ question, questionId: question.id, source: questionSource }}
                onInspect={onInspect}
              />
              <button
                type="button"
                disabled={Boolean(restriction)}
                className={cn(
                  button(added ? 'secondary' : 'primary', 'sm'),
                  added && 'text-danger',
                )}
                onClick={() => {
                  if (added) onRemove(inPaper.get(key), key);
                  else
                    onAdd(
                      questionSource === 'global' ? { ...question, source: 'global' } : question,
                    );
                }}
                aria-label={
                  added
                    ? `Remove from paper: ${toPlainText(question.stem) || 'image question'}`
                    : `Add to ${targetLabel}: ${toPlainText(question.stem) || 'image question'}`
                }
              >
                {added ? (
                  <Trash2 size={14} aria-hidden="true" />
                ) : (
                  <Plus size={14} aria-hidden="true" />
                )}
                {added ? 'Remove' : 'Add'}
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
