import { SelectionDialog, SelectionTrigger } from '../components/SelectionPicker.jsx';
import { Archive, ArchiveRestore, Lock, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { useBreadcrumbTitle } from '../layout/breadcrumb-title.js';
import { isPlatform } from '../config/organisation.js';
import { PERMISSIONS, useAuth } from '../auth/useAuth.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { DetailEditToggle } from '../components/DetailEditToggle.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Field } from '../components/Field.jsx';
import { FullPageState } from '../components/FullPageState.jsx';
import { useToast } from '../components/useToast.js';
import { RichTextEditor } from '../components/RichTextEditor.jsx';
import { ImageField } from '../features/media/ImageField.jsx';
import { useMediaStatus } from '../features/media/useMediaStatus.js';
import { AnswerEditor } from '../features/questions/AnswerEditor.jsx';
import { AiGeneratedBadge } from '../features/questions/AiGeneratedBadge.jsx';
import { QuestionView } from '../features/questions/QuestionView.jsx';
import { toPlainText } from '../lib/rich-text.js';
import {
  DIFFICULTIES,
  LIMITS,
  QUESTION_TYPES,
  TYPE_META,
  TYPE_ORDER,
  emptyForm,
  formFromQuestion,
  parseTags,
  payloadFromForm,
  refId,
  validateForm,
} from '../features/questions/question-model.js';
import {
  useCreateQuestion,
  useDeleteQuestion,
  useMySubjects,
  useQuestion,
  useSetQuestionActive,
  useUpdateQuestion,
} from '../features/questions/queries.js';
import {
  useBoardCatalog,
  useMyClasses,
  useQuestionTypeSettings,
} from '../features/admin/queries.js';
import { useTopicCatalog } from '../features/topics/queries.js';
import { mapSaveError } from '../features/questions/server-errors.js';
import { TypeIcon } from '../features/questions/TypeIcon.jsx';
import { useUnsavedChangesGuard } from '../features/questions/useUnsavedChangesGuard.js';
import { formatDate } from '../lib/format.js';
import {
  button,
  card,
  cn,
  field,
  fieldError,
  fieldHint,
  fieldLabel,
  input,
  muted,
  notice,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  sectionTitle,
  segmented,
  select,
  small,
  tag,
  tagList,
} from '../lib/ui.js';

const EDITOR_SECTION = 'flex flex-col gap-3 border border-border bg-surface p-4';

const LEVEL_ON = {
  easy: 'text-level-easy',
  medium: 'text-level-medium-text',
  hard: 'text-level-hard',
};

function difficultySegment(level, on) {
  return cn(
    'h-8 border px-4 font-semibold in-disabled:cursor-default',
    on
      ? cn('border-border-strong bg-surface shadow-xs', LEVEL_ON[level])
      : 'border-transparent bg-transparent text-text-muted hover:not-disabled:text-text',
  );
}

/** /question-bank/new and /question-bank/:id */
export function QuestionEditorPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const subjects = useMySubjects();
  const question = useQuestion(id);
  useBreadcrumbTitle(question.data?.stemText);
  // Only the create flow needs it; moderators viewing a question may not read the setting.
  const typeSettings = useQuestionTypeSettings({ enabled: !id });

  if (!id) {
    if (subjects.isPending || typeSettings.isPending) {
      return <FullPageState loading title="Loading Your Subjects" />;
    }

    const mine = subjects.data ?? [];
    // If the setting cannot be read, fall back to every type; the server still enforces it.
    const enabledTypes = TYPE_ORDER.filter((type) =>
      (typeSettings.data?.enabledTypes ?? TYPE_ORDER).includes(type),
    );
    const requested = params.get('type');
    const initial = emptyForm({
      type: enabledTypes.includes(requested) ? requested : enabledTypes[0],
      subjectId: params.get('subjectId') ?? (mine.length === 1 ? mine[0].id : ''),
    });
    if (initial.subjectId && params.get('topicId')) initial.topicIds = [params.get('topicId')];
    return (
      <QuestionEditor
        key={params.toString()}
        mode="create"
        initialForm={initial}
        subjects={mine}
        enabledTypes={enabledTypes}
      />
    );
  }

  if (question.isPending) return <FullPageState loading title="Loading Question" />;

  if (question.error) {
    const status = question.error.status;
    return (
      <div className={page}>
        <div className={card}>
          <EmptyState
            icon={Lock}
            title={
              status === 404
                ? 'Question Not Found'
                : status === 403
                  ? 'Not in Your Subjects'
                  : 'Could Not Load Question'
            }
            description={
              status === 404
                ? 'It may have been removed, or the link is wrong.'
                : status === 403
                  ? 'This question belongs to a subject you are not assigned to.'
                  : question.error.message
            }
          />
        </div>
      </div>
    );
  }

  return (
    <QuestionEditor
      key={id}
      mode="edit"
      question={question.data}
      initialForm={formFromQuestion(question.data)}
      subjects={subjects.data ?? []}
    />
  );
}

export function SubjectQuestionEditor({ subject, topic, onClose }) {
  const settings = useQuestionTypeSettings({ enabled: true });
  if (settings.isPending) return <FullPageState loading title="Loading question types" />;
  const enabledTypes = TYPE_ORDER.filter((type) =>
    (settings.data?.enabledTypes ?? TYPE_ORDER).includes(type),
  );
  const initialForm = emptyForm({ subjectId: subject.id, type: enabledTypes[0] });
  initialForm.topicIds = [refId(topic.parentId), topic.id].filter(Boolean);
  return (
    <QuestionEditor
      mode="create"
      initialForm={initialForm}
      subjects={[subject]}
      enabledTypes={enabledTypes}
      onClose={onClose}
    />
  );
}

function QuestionEditor({
  mode,
  question,
  initialForm,
  subjects,
  enabledTypes = TYPE_ORDER,
  onClose,
}) {
  const [discard, setDiscard] = useState(false);
  const editorStart = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAuth();

  const [form, setFormState] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [confirmActive, setConfirmActive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectionModal, setSelectionModal] = useState(null);
  const [selectionSearch, setSelectionSearch] = useState('');

  const mediaStatus = useMediaStatus();
  const mediaEnabled = Boolean(mediaStatus.data?.enabled);
  const mediaTypesLabel = (mediaStatus.data?.allowedTypes ?? [])
    .map((type) => type.split('/')[1].replace('svg+xml', 'svg').toUpperCase())
    .join(', ');
  const stemLength = toPlainText(form.stem).length;
  const boards = useBoardCatalog();
  // Tags that were archived since stay visible on the question, locked.
  const boardOptions = [
    ...(boards.data ?? []).map((item) => ({ value: item.id, label: item.name, title: item.code })),
    ...(question?.boardIds ?? [])
      .filter((item) => item?.id && !(boards.data ?? []).some((active) => active.id === item.id))
      .map((item) => ({ value: item.id, label: item.name, title: item.code, disabled: true })),
  ];
  const topics = useTopicCatalog({
    subjectId: form.subjectId || undefined,
    enabled: Boolean(form.subjectId),
    allPages: true,
    includeArchived: true,
  });
  const catalog = !form.subjectId || topics.isPlaceholderData ? [] : (topics.data ?? []);
  const byId = new Map(catalog.map((row) => [row.id, row]));
  // Older questions and links from the bank can supply a topic or subtopic tag.
  const legacyTopics = form.primaryTopicId
    ? []
    : form.topicIds.map((id) => byId.get(id)).filter(Boolean);
  const legacyRoots = new Set(legacyTopics.map((topic) => refId(topic.parentId) || topic.id));
  const legacyChildren = legacyTopics.filter((topic) => topic.parentId);
  const primary = form.primaryTopicId || (legacyRoots.size === 1 ? [...legacyRoots][0] : '');
  const secondary = form.primaryTopicId
    ? form.primarySubtopicId || ''
    : primary && legacyChildren.length === 1
      ? legacyChildren[0].id
      : '';
  const selectedIds = [primary, secondary].filter(Boolean);
  const roots = catalog.filter(
    (topic) => !topic.parentId && (topic.isActive || topic.id === primary),
  );
  const children = primary
    ? catalog.filter(
        (topic) => refId(topic.parentId) === primary && (topic.isActive || topic.id === secondary),
      )
    : [];
  const myClasses = useMyClasses();
  // Tags the caller cannot assign (e.g. set by another teacher) stay visible, locked.
  const classOptions = [
    ...(myClasses.data ?? []).map((item) => ({
      value: item.id,
      label: isPlatform ? item.name || item.code : item.code || item.name,
      title: item.name,
    })),
    ...(question?.classIds ?? [])
      .filter((item) => item?.id && !(myClasses.data ?? []).some((mine) => mine.id === item.id))
      .map((item) => ({
        value: item.id,
        label: isPlatform ? item.name || item.code : item.code || item.name,
        title: item.name,
        disabled: true,
      })),
  ];
  const create = useCreateQuestion();
  const update = useUpdateQuestion(refId(question));
  const setActive = useSetQuestionActive(refId(question));
  const remove = useDeleteQuestion(refId(question));

  const isCreate = mode === 'create';
  // The server only returns the answer key to callers allowed to edit the question.
  const permissionLocked =
    !can(PERMISSIONS.QUESTION_WRITE) || (!isCreate && form.answerVisible === false);
  const [editing, setEditing] = useState(isCreate);
  const readOnly = permissionLocked || !editing;
  const saving = create.isPending || update.isPending;

  const { blocker, markClean } = useUnsavedChangesGuard(dirty);

  function cancelEditing() {
    setFormState(question ? formFromQuestion(question) : initialForm);
    setErrors({});
    setFormError(null);
    setDirty(false);
    markClean();
    setEditing(false);
  }

  function setForm(updater) {
    setFormState(updater);
    setDirty(true);
    setFormError(null);
  }

  function setField(field, value) {
    if (field === 'subjectId' && value !== form.subjectId) {
      // Topics belong to a subject; changing subject drops any chosen topics.
      setForm((current) => ({
        ...current,
        subjectId: value,
        topicIds: [],
        primaryTopicId: '',
        primarySubtopicId: '',
      }));
      setErrors((current) => ({ ...current, subjectId: undefined, topicIds: undefined }));
      return;
    }

    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function changeType(type) {
    setForm((current) => {
      const next = { ...current, type, optionsInImage: false };
      // Single choice allows one correct option; keep only the first one ticked.
      if (type === QUESTION_TYPES.MCQ_SINGLE) {
        let kept = false;
        next.options = current.options.map((option) => {
          if (option.correct && !kept) {
            kept = true;
            return option;
          }
          return { ...option, correct: false };
        });
      }
      return next;
    });
    setErrors({});
  }

  function updateExplanation(changes) {
    setForm((current) => ({
      ...current,
      explanation: { ...current.explanation, ...changes },
    }));
    setErrors((current) => ({ ...current, explanation: undefined }));
  }

  async function save({ addAnother = false } = {}) {
    const curriculum = {
      primaryTopicId: primary,
      primarySubtopicId: secondary,
      topicIds: selectedIds,
    };
    const found = validateForm({ ...form, ...curriculum });
    if (!primary || !roots.some((topic) => topic.id === primary && topic.isActive))
      found.topicIds = 'Choose an active topic.';
    else if (secondary && !children.some((topic) => topic.id === secondary && topic.isActive))
      found.topicIds = 'Choose an active subtopic or select Topic only.';
    if (form.subjectId && (topics.isPending || topics.isPlaceholderData))
      found.topicIds = 'Wait for topics to load.';
    if (topics.isError && !topics.data) found.topicIds = 'Could not load topics. Try again.';
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('Fix the highlighted fields and save again.');
      return;
    }

    try {
      const payload = payloadFromForm({ ...form, ...curriculum }, { mode });

      if (isCreate) {
        const created = await create.mutateAsync(payload);
        markClean();
        setDirty(false);
        toast.success('Question added to your bank');

        if (addAnother) {
          // Keep the context a teacher is likely to reuse for the next question.
          setFormState({
            ...emptyForm({ type: form.type, subjectId: form.subjectId }),
            optionsInImage: form.optionsInImage,
            classIds: form.classIds,
            boardIds: form.boardIds,
            primaryTopicId: primary,
            primarySubtopicId: secondary,
            topicIds: selectedIds,
            difficulty: form.difficulty,
            tags: form.tags,
          });
          if (onClose) editorStart.current?.scrollIntoView({ behavior: 'smooth' });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          if (onClose) onClose();
          else navigate(`/question-bank/${created.id}`, { replace: true });
        }
      } else {
        await update.mutateAsync(payload);
        markClean();
        setDirty(false);
        setEditing(false);
        toast.success('Changes saved');
      }
    } catch (error) {
      const mapped = mapSaveError(error);
      setErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
    }
  }

  async function toggleActive() {
    const activating = !question.isActive;
    try {
      await setActive.mutateAsync(activating);
      setConfirmActive(false);
      toast.success(activating ? 'Question reactivated' : 'Question deactivated');
    } catch (error) {
      setConfirmActive(false);
      toast.error('Could not update the question', error.message);
    }
  }

  async function deleteQuestion() {
    try {
      await remove.mutateAsync();
      // Leaving on purpose: do not ask about discarding edits to a question being deleted.
      markClean();
      toast.success('Question moved to the recycle bin', 'An admin can restore it from there.');
      navigate('/question-bank');
    } catch (error) {
      setConfirmDelete(false);
      toast.error('Could not delete the question', error.message);
    }
  }

  const subject = isCreate ? null : question.subjectId;
  const tags = parseTags(form.tags);
  const boardLabels = form.boardIds
    .map((id) => boardOptions.find((item) => item.value === id))
    .filter(Boolean)
    .map((item) => ({ id: item.value, label: item.label }));
  const topicLabels = selectedIds.flatMap((id) => {
    const topic = byId.get(id);
    return topic ? [{ id, label: topic.name }] : [];
  });
  const classLabels = form.classIds
    .map((id) => classOptions.find((item) => item.value === id))
    .filter(Boolean)
    .map((item) => ({ id: item.value, label: item.label }));

  return (
    <div className={page}>
      <header ref={editorStart} className={cn(pageHead, 'scroll-mt-20')}>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className={pageTitle}>
              {isCreate ? 'New Question' : editing ? 'Edit Question' : 'Question'}
            </h1>
            {question?.aiGenerated && <AiGeneratedBadge />}
          </div>
          {!isCreate && (
            <p className={pageSubtitle}>
              Added by {question.createdBy?.fullName ?? 'unknown'} on{' '}
              {formatDate(question.createdAt)}
              {question.isActive ? '' : ' · Deactivated'}
            </p>
          )}
        </div>

        {!isCreate && (
          <div className="flex flex-wrap gap-2">
            {!permissionLocked && (
              <DetailEditToggle
                editing={editing}
                onEdit={() => setEditing(true)}
                onCancel={cancelEditing}
              />
            )}
            {!permissionLocked && (
              <>
                <button
                  type="button"
                  className={button('secondary')}
                  onClick={() => setConfirmActive(true)}
                  disabled={setActive.isPending}
                >
                  {question.isActive ? (
                    <>
                      <Archive size={16} aria-hidden="true" />
                      Deactivate
                    </>
                  ) : (
                    <>
                      <ArchiveRestore size={16} aria-hidden="true" />
                      Reactivate
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className={button('dangerText')}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      </header>

      {permissionLocked && (
        <div className={notice.info} role="status">
          <Lock size={18} aria-hidden="true" />
          <p className="flex-1">
            You can read this question but not edit it. Answer keys are only shown to teachers of
            the subject and admins.
          </p>
        </div>
      )}

      {!isCreate && !question.isActive && (
        <div className={notice.warning} role="status">
          <Archive size={18} aria-hidden="true" />
          <p className="flex-1">
            Deactivated questions stay in past exams but cannot be picked for new ones.
          </p>
        </div>
      )}

      {readOnly ? (
        <QuestionView
          form={form}
          subject={subject}
          boardLabels={boardLabels}
          topicLabels={topicLabels}
          classLabels={classLabels}
        />
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          noValidate
        >
          <section className={EDITOR_SECTION} aria-labelledby="setup-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="setup-heading" className={sectionTitle}>
                Question Setup
              </h2>
              {isPlatform && (
                <Link to="/curriculum" className={button('secondary', 'sm')}>
                  Manage curriculum
                </Link>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {isCreate ? (
                <fieldset className="flex flex-col gap-1.5 border border-border bg-surface-muted/40 p-3.5">
                  <legend className={fieldLabel}>Question Type</legend>
                  <select
                    className={select}
                    value={form.type}
                    onChange={(event) => changeType(event.target.value)}
                  >
                    {enabledTypes.map((type) => (
                      <option key={type} value={type}>
                        {TYPE_META[type].label}
                      </option>
                    ))}
                  </select>
                  {enabledTypes.length < TYPE_ORDER.length && (
                    <p className={fieldHint}>
                      Some question types are turned off by an administrator.
                    </p>
                  )}
                </fieldset>
              ) : (
                <div className="flex flex-wrap gap-x-8 gap-y-3 border border-border bg-surface-muted/40 p-3.5">
                  <div className="flex flex-col gap-1">
                    <span className={fieldLabel}>Type</span>
                    <span className="inline-flex items-center gap-2 font-medium">
                      <TypeIcon type={form.type} size={14} tile="xs" />
                      {TYPE_META[form.type]?.label}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className={fieldLabel}>Subject</span>
                    <span className="inline-flex items-center gap-2 font-medium">
                      {subject?.code} · {subject?.name}
                    </span>
                  </div>
                  <p className={cn(muted, small, 'flex basis-full items-center gap-1.5')}>
                    <Lock size={12} aria-hidden="true" /> Type and subject are fixed once a question
                    exists. Create a new question to change them.
                  </p>
                </div>
              )}

              {isCreate && (
                <div className="border border-border bg-surface-muted/40 p-3.5">
                  <Field
                    label="Subject"
                    error={errors.subjectId}
                    hint={
                      subjects.length === 0
                        ? isPlatform
                          ? 'Add a subject to the Global curriculum.'
                          : 'No subjects are assigned to you yet.'
                        : undefined
                    }
                  >
                    {(props) => (
                      <select
                        {...props}
                        className={select}
                        value={form.subjectId}
                        disabled={Boolean(onClose)}
                        onChange={(event) => setField('subjectId', event.target.value)}
                      >
                        <option value="">Choose a subject</option>
                        {subjects.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.code} · {item.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                </div>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Field
                label="Topic"
                hint={
                  !form.subjectId
                    ? 'Choose a subject first.'
                    : 'Used to group this question in performance reports.'
                }
                error={topics.error?.message || errors.topicIds}
              >
                {(props) => (
                  <select
                    {...props}
                    required
                    disabled={readOnly || !form.subjectId}
                    className={select}
                    value={primary}
                    onChange={(event) => {
                      const topicId = event.target.value;
                      setForm({
                        ...form,
                        primaryTopicId: topicId,
                        primarySubtopicId: '',
                        topicIds: [topicId].filter(Boolean),
                      });
                      setErrors((current) => ({ ...current, topicIds: undefined }));
                    }}
                  >
                    <option value="">Choose topic</option>
                    {roots.map((topic) => (
                      <option key={topic.id} value={topic.id} disabled={!topic.isActive}>
                        {topic.name}
                        {!topic.isActive && ' (archived)'}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field
                label="Subtopic"
                optional
                hint={primary && !children.length ? 'This topic has no subtopics.' : undefined}
              >
                {(props) => (
                  <select
                    {...props}
                    disabled={readOnly || !primary || !children.length}
                    className={select}
                    value={secondary}
                    onChange={(event) => {
                      const subtopicId = event.target.value;
                      setForm({
                        ...form,
                        primaryTopicId: primary,
                        primarySubtopicId: subtopicId,
                        topicIds: [primary, subtopicId].filter(Boolean),
                      });
                      setErrors((current) => ({ ...current, topicIds: undefined }));
                    }}
                  >
                    <option value="">Topic only</option>
                    {children.map((topic) => (
                      <option key={topic.id} value={topic.id} disabled={!topic.isActive}>
                        {topic.name}
                        {!topic.isActive && ' (archived)'}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <SelectionCard
                title="Boards"
                hint="Choose every board this question suits."
                error={errors.boardIds}
              >
                <SelectionTrigger
                  label="boards"
                  selected={boardLabels}
                  disabled={readOnly}
                  loading={boards.isPending}
                  emptyText={
                    isPlatform
                      ? 'Add a board to the Global curriculum.'
                      : 'No boards are available.'
                  }
                  onClick={() => {
                    setSelectionSearch('');
                    setSelectionModal('boards');
                  }}
                />
              </SelectionCard>
              <SelectionCard
                title={isPlatform ? 'Class/Course' : 'Classes/Courses'}
                hint="Choose where this question belongs."
                error={errors.classIds}
              >
                <SelectionTrigger
                  label={isPlatform ? 'class/course' : 'classes/courses'}
                  selected={classLabels}
                  disabled={readOnly}
                  loading={myClasses.isPending}
                  emptyText={
                    isPlatform
                      ? 'Add a class to the Global curriculum.'
                      : 'No classes/courses are assigned to you yet. Ask an administrator.'
                  }
                  onClick={() => {
                    setSelectionSearch('');
                    setSelectionModal('classes');
                  }}
                />
              </SelectionCard>
            </div>
            <fieldset
              className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface-muted/40 p-3.5"
              disabled={readOnly}
              aria-label="Difficulty"
            >
              <div>
                <p className={fieldLabel}>Difficulty</p>
                <p className={cn(muted, small)}>Set the expected challenge level.</p>
              </div>
              <div
                className={segmented}
                role="radiogroup"
                aria-label="Difficulty"
                aria-required="true"
              >
                {DIFFICULTIES.map((level) => (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={form.difficulty === level}
                    className={difficultySegment(level, form.difficulty === level)}
                    onClick={() => setField('difficulty', level)}
                  >
                    {level[0].toUpperCase() + level.slice(1)}
                  </button>
                ))}
              </div>
              {errors.difficulty && <p className={fieldError}>{errors.difficulty}</p>}
            </fieldset>
          </section>

          <section className={EDITOR_SECTION} aria-labelledby="content-heading">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h2 id="content-heading" className={sectionTitle}>
                Question
              </h2>
              {form.type === QUESTION_TYPES.MCQ_SINGLE && (
                <label className="ml-auto flex cursor-pointer items-center gap-2.5 border border-border-strong bg-surface-muted px-3 py-2 text-sm transition-colors hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:text-primary-ink">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0"
                    checked={form.optionsInImage}
                    disabled={readOnly}
                    onChange={(event) => {
                      setField('optionsInImage', event.target.checked);
                      setErrors({});
                    }}
                  />
                  <span className="font-semibold">Image includes the answer options</span>
                </label>
              )}
            </div>
            {!form.optionsInImage && (
              <>
                <p className={cn(muted, small)}>
                  Write the question, add a diagram (geometry figure, biology diagram, chemical
                  structure), or use both.
                </p>

                <Field
                  label={form.type === QUESTION_TYPES.TRUE_FALSE ? 'Statement' : 'Question text'}
                  optional={form.media.length > 0}
                  error={errors.stem}
                  hint={`${stemLength} / ${LIMITS.stem} characters · Ctrl+= subscript, Ctrl+Shift+= superscript`}
                >
                  {(props) => (
                    <RichTextEditor
                      {...props}
                      label="Question text"
                      value={form.stem}
                      onChange={(html) => setField('stem', html)}
                      placeholder={
                        form.type === QUESTION_TYPES.FILL_BLANK
                          ? 'The process plants use to make food is called ____.'
                          : form.type === QUESTION_TYPES.TRUE_FALSE
                            ? 'Water boils at 100 °C at sea level.'
                            : 'Which pigment drives photosynthesis?'
                      }
                      readOnly={readOnly}
                    />
                  )}
                </Field>
              </>
            )}

            <div className={field}>
              {mediaEnabled || form.media.length > 0 ? (
                <ImageField
                  multiple={!form.optionsInImage}
                  max={form.optionsInImage ? 1 : LIMITS.maxStemImages}
                  images={form.media}
                  onChange={(media) => setField('media', media)}
                  subjectId={form.subjectId}
                  disabled={readOnly || !mediaEnabled}
                  label={form.optionsInImage ? 'Upload question image' : 'Attach question image'}
                  hint={[
                    form.optionsInImage
                      ? 'One image required'
                      : `Up to ${LIMITS.maxStemImages} images`,
                    mediaTypesLabel,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  required={form.optionsInImage}
                  collapseDescription={form.optionsInImage}
                />
              ) : (
                <p className={cn(muted, small)}>
                  {mediaStatus.isPending
                    ? 'Checking image uploads…'
                    : 'Image uploads are turned off on this server. Ask an administrator to configure media storage.'}
                </p>
              )}
              {errors.media && <p className={fieldError}>{errors.media}</p>}
            </div>

            {form.optionsInImage ? (
              <fieldset className={field} disabled={readOnly}>
                <legend className={fieldLabel}>Correct Answer</legend>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: form.imageOptionCount }, (_, index) => {
                    const key = String.fromCharCode(97 + index);
                    return (
                      <label key={key} className="cursor-pointer">
                        <input
                          type="radio"
                          name="image-answer"
                          className="peer sr-only"
                          checked={form.imageAnswer === key}
                          onChange={() => {
                            setField('imageAnswer', key);
                            setErrors((current) => ({ ...current, correctAnswer: undefined }));
                          }}
                        />
                        <span className="inline-flex h-10 min-w-10 items-center justify-center border border-border font-semibold peer-checked:border-primary peer-checked:bg-primary-soft peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                          {key.toUpperCase()}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {(errors.correctAnswer || errors.options) && (
                  <p className={fieldError}>{errors.correctAnswer || errors.options}</p>
                )}
                <details className={small}>
                  <summary className="w-fit cursor-pointer text-text-muted">
                    Add or Remove Options
                  </summary>
                  <label className="mt-2 flex w-fit items-center gap-2">
                    Number of options
                    <select
                      className={select}
                      value={form.imageOptionCount}
                      onChange={(event) => {
                        const count = Number(event.target.value);
                        setForm((current) => ({
                          ...current,
                          imageOptionCount: count,
                          imageAnswer:
                            current.imageAnswer < String.fromCharCode(97 + count)
                              ? current.imageAnswer
                              : '',
                        }));
                      }}
                    >
                      {Array.from(
                        { length: LIMITS.maxOptions - LIMITS.minOptions + 1 },
                        (_, index) => (
                          <option key={index} value={index + LIMITS.minOptions}>
                            {index + LIMITS.minOptions}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                </details>
              </fieldset>
            ) : (
              <AnswerEditor
                form={form}
                setForm={setForm}
                errors={errors}
                readOnly={readOnly}
                mediaEnabled={mediaEnabled}
              />
            )}

            <div className={field}>
              <Field
                label="Answer explanation"
                optional
                error={errors.explanation}
                hint="Students see this in their results review."
              >
                {(props) => (
                  <RichTextEditor
                    {...props}
                    label="Answer explanation"
                    minRows={2}
                    placeholder="Explain why the answer is correct"
                    value={form.explanation.html}
                    onChange={(html) => updateExplanation({ html })}
                    readOnly={readOnly}
                  />
                )}
              </Field>
              {(mediaEnabled || form.explanation.media.length > 0) && (
                <ImageField
                  images={form.explanation.media}
                  onChange={(media) => updateExplanation({ media })}
                  subjectId={form.subjectId}
                  disabled={readOnly || !mediaEnabled}
                  label="Attach explanation image"
                  collapseDescription
                />
              )}
            </div>

            <Field
              label="Tags"
              optional
              error={errors.tags}
              hint="Separate with commas, e.g. algebra, linear equations"
            >
              {(props) => (
                <input
                  {...props}
                  className={input}
                  value={form.tags}
                  onChange={(event) => setField('tags', event.target.value)}
                  readOnly={readOnly}
                />
              )}
            </Field>
            {tags.length > 0 && (
              <ul className={tagList} aria-label="Tags preview">
                {tags.map((item) => (
                  <li key={item} className={tag}>
                    #{item}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="sticky bottom-0 z-5 -mx-2 flex items-center justify-between gap-3 bg-[linear-gradient(to_top,var(--color-bg)_70%,transparent)] px-2 py-3 max-[760px]:flex-col max-[760px]:items-stretch">
            {formError ? (
              <p className={fieldError} role="alert">
                {formError}
              </p>
            ) : (
              <span className={cn(muted, small)}>
                {dirty ? 'Unsaved changes' : isCreate ? '' : 'All changes saved'}
              </span>
            )}
            <div className="flex flex-wrap justify-end gap-2 max-[760px]:justify-stretch max-[760px]:[&>*]:flex-1">
              {onClose ? (
                <button
                  type="button"
                  className={button('secondary')}
                  disabled={saving}
                  onClick={() => (dirty ? setDiscard(true) : onClose())}
                >
                  Cancel
                </button>
              ) : isCreate ? (
                <Link to="/question-bank" className={button('secondary')}>
                  Cancel
                </Link>
              ) : (
                <button type="button" className={button('secondary')} onClick={cancelEditing}>
                  Cancel
                </button>
              )}
              {isCreate && (
                <button
                  type="button"
                  className={button('secondary')}
                  onClick={() => save({ addAnother: true })}
                  disabled={saving}
                >
                  Save and add another
                </button>
              )}
              <button
                type="submit"
                className={button('primary')}
                disabled={saving || (!isCreate && !dirty)}
              >
                {saving ? 'Saving…' : isCreate ? 'Create question' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      )}

      {!isCreate && (
        <ConfirmDialog
          open={confirmActive}
          title={question.isActive ? 'Deactivate This Question?' : 'Reactivate This Question?'}
          description={
            question.isActive
              ? 'It stays in exams that already use it but can no longer be added to new ones. You can reactivate it later.'
              : 'It becomes available for new exams again.'
          }
          confirmLabel={question.isActive ? 'Deactivate' : 'Reactivate'}
          tone={question.isActive ? 'danger' : 'primary'}
          busy={setActive.isPending}
          onConfirm={toggleActive}
          onCancel={() => setConfirmActive(false)}
        />
      )}

      {!isCreate && (
        <ConfirmDialog
          open={confirmDelete}
          title="Delete This Question?"
          description="It moves to the recycle bin and disappears from the question bank and exam pickers. Published exams are not affected. An admin can restore it. To only keep it out of new exams, deactivate it instead."
          confirmLabel="Move to recycle bin"
          tone="danger"
          busy={remove.isPending}
          onConfirm={deleteQuestion}
          onCancel={() => setConfirmDelete(false)}
        />
      )}

      {selectionModal && (
        <SelectionDialog
          title={
            selectionModal === 'boards'
              ? 'Choose Boards'
              : isPlatform
                ? 'Choose a Class/Course'
                : 'Choose Classes/Courses'
          }
          description="Select all options that apply to this question."
          options={selectionModal === 'boards' ? boardOptions : classOptions}
          selectedIds={selectionModal === 'boards' ? form.boardIds : form.classIds}
          search={selectionSearch}
          onSearchChange={setSelectionSearch}
          onToggle={(id) => {
            const field = selectionModal === 'boards' ? 'boardIds' : 'classIds';
            const current = form[field] ?? [];
            setField(
              field,
              current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
            );
          }}
          onClose={() => setSelectionModal(null)}
        />
      )}

      <ConfirmDialog
        open={discard || blocker.state === 'blocked'}
        title="Discard Unsaved Changes?"
        description="Your edits to this question have not been saved."
        confirmLabel="Discard"
        tone="danger"
        onConfirm={() => (discard ? onClose() : blocker.proceed?.())}
        onCancel={() => (discard ? setDiscard(false) : blocker.reset?.())}
      />
    </div>
  );
}

function SelectionCard({ title, hint, error, children }) {
  return (
    <div className="flex min-h-32 flex-col gap-2 border border-border bg-surface-muted/35 p-3.5">
      <div>
        <p className={fieldLabel}>{title}</p>
        <p className={cn(muted, small)}>{hint}</p>
      </div>
      {children}
      {error && <p className={fieldError}>{error}</p>}
    </div>
  );
}
