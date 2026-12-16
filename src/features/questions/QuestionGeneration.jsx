import { Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';

import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { SelectionDialog } from '../../components/SelectionPicker.jsx';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { button, card, cn, input, linkQuiet, select } from '../../lib/ui.js';
import { useBoardCatalog, useMyClasses, useQuestionTypeSettings } from '../admin/queries.js';
import { useTopicCatalog } from '../topics/queries.js';
import { TYPE_META, TYPE_ORDER } from './question-model.js';
import { useMySubjects } from './queries.js';
import { QuestionGenerationQuota } from './QuestionGenerationQuota.jsx';

const STAGES = {
  analysis: 'Identifying subjects, topics and subtopics in your material…',
  text: 'Writing questions and answers…',
  composition: 'Checking selected topics and subject counts…',
  diagrams: 'Generating diagrams…',
  fallback: 'Diagram unavailable. Generating a text-only replacement…',
  saving: 'Saving questions to the bank…',
};

export function GenerationProgress({ generation, mockExam = false }) {
  const [retryError, setRetryError] = useState('');
  const { request, job, busy, retry, dismiss } = generation;
  if (!request) return null;
  const status = job.data?.status;
  const ids = job.data?.questionIds ?? [];
  const missing = job.error?.status === 404;
  const forbidden = job.error?.status === 403;
  const canRetry = missing && !request.accepted;
  let message;
  if (status === 'completed') {
    message =
      ids.length === 1
        ? '1 question added to the bank.'
        : `${ids.length} questions added to the bank.`;
    const count = job.data.textFallbackCount;
    if (count)
      message += ` Diagrams were unavailable for ${count} ${count === 1 ? 'question' : 'questions'}. Text-only replacements were saved.`;
  } else if (status === 'failed') {
    message = job.data.message;
  } else if (canRetry) {
    message = 'The submission could not be confirmed. Retry to check or submit the same request.';
  } else if (missing || forbidden) {
    message = 'This generation request is no longer available.';
  } else if (job.error) {
    message = 'Could not check progress. Trying again…';
  } else if (job.data?.stage === 'retrying') {
    message = 'AI generation was interrupted. Retrying automatically…';
  } else if (status === 'generating') {
    message =
      mockExam && job.data.stage === 'saving'
        ? 'Saving the mock exam and its questions…'
        : (STAGES[job.data.stage] ?? 'Generating questions…');
  } else {
    message = request.accepted
      ? mockExam
        ? 'Mock exam generation is queued…'
        : 'Question generation is queued…'
      : 'Checking your submission…';
  }
  const canDismiss = ['completed', 'failed'].includes(status) || missing || forbidden;

  async function retrySubmission() {
    setRetryError('');
    try {
      await retry();
    } catch (error) {
      setRetryError(error.message || 'Could not retry the submission.');
    }
  }

  return (
    <div className={cn(card, 'gap-2 py-3 text-sm')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="font-medium">
          {message}
        </p>
        <div className="flex gap-2">
          {canRetry && (
            <button
              type="button"
              className={button('secondary')}
              onClick={retrySubmission}
              disabled={busy}
            >
              Retry submission
            </button>
          )}
          {canDismiss && (
            <button type="button" className={linkQuiet} onClick={dismiss} disabled={busy}>
              Dismiss
            </button>
          )}
        </div>
      </div>
      {retryError && (
        <p role="alert" className="text-danger">
          {retryError}
        </p>
      )}
      {!mockExam && ids.length > 0 && (
        <ul aria-label="Saved questions" className="flex flex-wrap gap-x-4 gap-y-2">
          {ids.map((id, index) => (
            <li key={id}>
              <Link to={`/question-bank/${id}`} className={linkQuiet}>
                Open question {index + 1}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function GenerateQuestionsButton({ generation }) {
  const [open, setOpen] = useState(false);
  if (!generation.availability?.enabled) return null;
  return (
    <>
      <button
        type="button"
        className={cn(button('secondary'), 'max-sm:h-11 max-sm:grow')}
        disabled={generation.blocked || generation.busy}
        onClick={() => {
          void generation.refreshAvailability();
          setOpen(true);
        }}
      >
        <Sparkles size={18} aria-hidden="true" />
        Generate with AI
      </button>
      {open && <GenerationForm generation={generation} onClose={() => setOpen(false)} />}
    </>
  );
}

export function GenerationForm({ generation, onClose, preset }) {
  const { availability, busy, start } = generation;
  const [values, setValues] = useState({
    subjectId: preset?.subject.id ?? '',
    classId: '',
    boardId: '',
    type: '',
    quantity: '1',
    includeDiagram: false,
  });
  const [topic, setTopic] = useState(
    preset ? { value: preset.topic.id, label: preset.topic.name } : null,
  );
  const [subtopic, setSubtopic] = useState(null);
  const [picker, setPicker] = useState(null);
  const choosingChild = picker === 'subtopic';
  const selection = choosingChild ? subtopic : topic;
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const subjectRef = useRef(null);
  const subjects = useMySubjects();
  const classes = useMyClasses();
  const boards = useBoardCatalog();
  const typeSettings = useQuestionTypeSettings();
  const topicSearch = useDebouncedValue(search, 250);
  const topics = useTopicCatalog({
    enabled: Boolean(picker && values.subjectId),
    parentId: choosingChild ? topic.value : 'root',
    allPages: true,
    subjectId: values.subjectId,
    search: topicSearch,
  });
  const topicOptions = (topics.isPlaceholderData ? [] : (topics.data ?? [])).map((item) => ({
    value: item.id,
    label: item.name,
  }));
  const typeOptions = TYPE_ORDER.filter((type) =>
    typeSettings.data?.enabledTypes.includes(type),
  ).map((type) => ({ id: type, name: TYPE_META[type].label }));
  const requestLimit = values.includeDiagram
    ? availability.maxDiagramQuestions
    : availability.maxTextQuestions;
  const remaining = availability.quota?.remaining;
  const max = Math.min(requestLimit, remaining ?? requestLimit);
  const quantity = Number(values.quantity);
  const quantityEntered = Number.isInteger(quantity) && quantity >= 1;
  const valid =
    values.subjectId &&
    values.classId &&
    values.boardId &&
    topic &&
    values.type &&
    quantityEntered &&
    quantity <= max;
  const pickers = [...(preset ? [] : [subjects]), classes, boards, typeSettings];

  function setField(field, value) {
    setError('');
    if (field === 'subjectId') {
      setTopic(null);
      setSubtopic(null);
      setSearch('');
    }
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit() {
    setError('');
    try {
      await start({ ...values, topicId: subtopic?.value ?? topic.value, quantity });
      onClose();
    } catch (failure) {
      setError(failure.message || 'Could not submit question generation.');
    }
  }

  return (
    <>
      <FormDialog
        open
        size="wide"
        title={
          <span className="flex items-center gap-2">
            <Sparkles className="text-primary-ink" size={20} aria-hidden="true" />
            Generate questions with AI
          </span>
        }
        description="Add active, medium-difficulty questions to the Question Bank."
        submitLabel="Generate and add"
        submitDisabled={!valid || pickers.some((query) => query.isPending || query.isError)}
        busy={busy}
        error={error}
        onSubmit={submit}
        onClose={onClose}
        initialFocusRef={subjectRef}
      >
        {pickers.some((query) => query.isError) && (
          <div role="alert" className="flex items-center justify-between gap-2 text-sm">
            Could not load your curriculum or question types.
            <button
              type="button"
              className={linkQuiet}
              onClick={() => {
                for (const query of pickers) if (query.isError) void query.refetch();
              }}
            >
              Retry
            </button>
          </div>
        )}
        {remaining === 0 && (
          <p className="text-sm text-text-muted" role="status">
            The organisation has reached its AI question limit for this UTC month.
          </p>
        )}
        {preset && (
          <dl className="flex flex-wrap gap-x-6 gap-y-2 border-l-2 border-primary bg-primary-soft px-4 py-3">
            {[
              ['Subject', preset.subject.name],
              ['Topic', preset.topic.parentId?.name ?? preset.topic.name],
              ['Subtopic', preset.topic.parentId && preset.topic.name],
            ].map(
              ([label, name]) =>
                name && (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-text-muted">{label}</dt>
                    <dd className="text-sm font-semibold [overflow-wrap:anywhere]">{name}</dd>
                  </div>
                ),
            )}
          </dl>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {!preset && (
            <div className="sm:col-span-2">
              <CurriculumSelect
                label="Subject"
                items={subjects.data}
                value={values.subjectId}
                controlRef={subjectRef}
                onChange={(value) => setField('subjectId', value)}
              />
            </div>
          )}
          <CurriculumSelect
            label="Class"
            controlRef={preset ? subjectRef : undefined}
            items={classes.data?.filter((item) => item.isActive !== false)}
            value={values.classId}
            onChange={(value) => setField('classId', value)}
          />
          <CurriculumSelect
            label="Board"
            items={boards.data}
            value={values.boardId}
            onChange={(value) => setField('boardId', value)}
          />
          {!preset && (
            <Field label="Topic">
              {(props) => (
                <button
                  {...props}
                  type="button"
                  className={cn(select, 'truncate text-left')}
                  disabled={!values.subjectId}
                  onClick={() => {
                    setSearch('');
                    setPicker('topic');
                  }}
                >
                  {topic?.label ?? (values.subjectId ? 'Choose a topic' : 'Choose a subject first')}
                </button>
              )}
            </Field>
          )}
          {!preset?.topic.parentId && (
            <div className={preset ? 'sm:col-span-2' : ''}>
              <Field label="Subtopic" optional>
                {(props) => (
                  <button
                    {...props}
                    type="button"
                    className={cn(select, 'truncate text-left')}
                    disabled={!topic}
                    onClick={() => {
                      setSearch('');
                      setPicker('subtopic');
                    }}
                  >
                    {subtopic?.label ?? (topic ? 'Whole topic' : 'Choose a topic first')}
                  </button>
                )}
              </Field>
            </div>
          )}
          <CurriculumSelect
            label="Question type"
            items={typeOptions}
            value={values.type}
            onChange={(value) => setField('type', value)}
          />
          <Field label="Number of questions" hint={max > 0 ? `Enter 1–${max}` : undefined}>
            {(props) => (
              <input
                {...props}
                className={input}
                type="number"
                min={1}
                max={max}
                step={1}
                disabled={max === 0}
                value={values.quantity}
                onChange={(event) => setField('quantity', event.target.value)}
              />
            )}
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={values.includeDiagram}
            disabled={!availability.diagramEnabled}
            onChange={(event) => {
              const includeDiagram = event.target.checked;
              setValues((current) => ({
                ...current,
                includeDiagram,
                quantity:
                  includeDiagram && Number(current.quantity) > availability.maxDiagramQuestions
                    ? String(availability.maxDiagramQuestions)
                    : current.quantity,
              }));
            }}
          />
          {availability.diagramEnabled
            ? 'Include a diagram with each question'
            : 'Diagrams are unavailable on this server'}
        </label>
        {values.includeDiagram && (
          <p className="text-xs text-text-muted">
            If a diagram cannot be generated, AI will write a self-contained text question instead.
          </p>
        )}
        {availability.quota && (
          <QuestionGenerationQuota
            className="border border-border bg-surface-muted/50 p-4"
            quota={availability.quota}
            plannedCount={quantityEntered ? quantity : undefined}
            compact
            plannedLabel="Will use"
            projectedLabel="Left after"
            showTitle
          />
        )}
        {topics.isError && (
          <p role="alert">Could not load topics. Reopen the topic picker to retry.</p>
        )}
      </FormDialog>
      {picker && (
        <SelectionDialog
          title={choosingChild ? 'Choose a subtopic' : 'Choose a topic'}
          description={
            topics.isError
              ? 'Could not load topics.'
              : topics.isFetching
                ? 'Loading topics…'
                : choosingChild
                  ? topic.label
                  : undefined
          }
          options={
            choosingChild && !search.trim()
              ? [{ value: 'all', label: 'Whole topic' }, ...topicOptions]
              : topicOptions
          }
          selectedIds={selection ? [selection.value] : choosingChild ? ['all'] : []}
          search={search}
          onSearchChange={setSearch}
          onToggle={(id) => {
            const selected = topicOptions.find((item) => item.value === id);
            if (choosingChild) setSubtopic(selected ?? null);
            else {
              if (topic?.value !== id) setSubtopic(null);
              setTopic(selected);
            }
            setError('');
            setSearch('');
            setPicker(null);
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </>
  );
}

function CurriculumSelect({ label, items = [], value, onChange, controlRef }) {
  return (
    <Field label={label}>
      {(props) => (
        <select
          {...props}
          ref={controlRef}
          className={select}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">
            {label === 'Question type' ? 'Select type' : `Choose a ${label.toLowerCase()}`}
          </option>
          {items.map((item) => (
            <option value={item.id} key={item.id}>
              {item.name || item.code}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
