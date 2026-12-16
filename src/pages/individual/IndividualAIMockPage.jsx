import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { individualPracticeApi } from '../../api/endpoints.js';
import { useAuth } from '../../auth/useAuth.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useQuestionGeneration } from '../../features/questions/useQuestionGeneration.js';
import { GenerationProgress } from '../../features/questions/QuestionGeneration.jsx';
import { TopicPicker } from './PracticeBuilderPage.jsx';
import {
  button,
  cn,
  fieldLabel,
  input,
  page,
  pageSubtitle,
  pageTitle,
  select,
} from '../../lib/ui.js';

const MAX_AI_QUESTIONS = 50;
const DEFAULT_SUBJECT_COUNT = '10';
const difficulties = ['Easy', 'Medium', 'Hard'];
const panel = 'min-w-0 border border-border bg-surface shadow-xs';

async function readMaterial(file) {
  if (!file || file.size === 0) throw new Error('Choose a non-empty file.');
  const extension = file.name.split('.').pop().toLowerCase();
  if (extension === 'txt') {
    if (file.size > 800000) throw new Error('Use up to 200,000 characters.');
    const text = (await file.text()).trim();
    if (!text || text.length > 200000) throw new Error('Use 1–200,000 characters.');
    return { kind: 'text', text };
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a file up to 10 MB.');
  const format = extension === 'jpeg' ? 'jpg' : extension;
  if (!['pdf', 'docx', 'png', 'jpg', 'webp'].includes(format))
    throw new Error('Choose a PDF, DOCX, TXT, PNG, JPEG or WebP file.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ kind: 'file', format, data: reader.result.split(',')[1] });
    reader.onerror = () => reject(new Error('Could not read this file.'));
    reader.readAsDataURL(file);
  });
}

export function IndividualAIMockPage() {
  const { user } = useAuth();
  const catalog = useQuery({
    queryKey: ['practice-topics'],
    queryFn: async () => (await individualPracticeApi.topics()).data,
  });
  const generation = useQuestionGeneration(user?.id, Boolean(user?.id), {
    mockExam: true,
    individualPractice: true,
  });
  const [topicIds, setTopicIds] = useState(() => new Set());
  const [subjectCounts, setSubjectCounts] = useState({});
  const [values, setValues] = useState({
    title: '',
    classId: '',
    boardId: '',
    difficulty: 'medium',
    durationMinutes: '30',
  });
  const [submitError, setSubmitError] = useState(null);
  const [source, setSource] = useState('general');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState('');
  const [file, setFile] = useState(null);
  const [reading, setReading] = useState(false);
  const activeSubjects = new Set(
    (catalog.data?.topics ?? [])
      .filter((topic) => topicIds.has(topic._id))
      .map((topic) => topic.subjectId),
  );
  const targets = [...activeSubjects].sort().map((subjectId) => ({
    subjectId,
    count: Number(subjectCounts[subjectId] ?? DEFAULT_SUBJECT_COUNT),
  }));
  const [materialCount, setMaterialCount] = useState('10');
  const automatic = source !== 'general';
  const questionCount = automatic
    ? Number(materialCount)
    : targets.reduce((sum, target) => sum + target.count, 0);
  const validCounts = automatic
    ? Number.isInteger(questionCount) && questionCount > 0
    : targets.length > 0 && targets.every(({ count }) => Number.isInteger(count) && count > 0);
  const duration = Number(values.durationMinutes);
  const validDuration = Number.isInteger(duration) && duration >= 1 && duration <= 600;
  const busy = reading || generation.busy || generation.blocked;
  const canGenerate =
    generation.availability?.enabled &&
    !busy &&
    (source !== 'text' || notes.trim()) &&
    (source !== 'website' || website.trim()) &&
    (source !== 'file' || file) &&
    (automatic || topicIds.size > 0) &&
    validCounts &&
    questionCount <= MAX_AI_QUESTIONS &&
    Boolean(values.classId) &&
    Boolean(values.boardId) &&
    validDuration;

  useEffect(() => {
    setValues((current) => ({
      ...current,
      classId: current.classId || user?.academicProfile?.classId || '',
      boardId: current.boardId || user?.academicProfile?.boardId || '',
    }));
  }, [user?.academicProfile?.boardId, user?.academicProfile?.classId]);

  function updateTopics(next) {
    setTopicIds(next);
    setSubmitError(null);
  }

  function updateValue(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    setSubmitError(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (!canGenerate) return;
    setSubmitError(null);
    setReading(true);
    try {
      let material;
      if (source === 'file') material = await readMaterial(file);
      if (source === 'text') material = { kind: source, text: notes.trim() };
      if (source === 'website') material = { kind: source, url: website.trim() };
      await generation.start({
        ...(material
          ? { material, count: questionCount }
          : {
              topicIds: [...topicIds].sort(),
              subjectQuestionTargets: targets,
            }),
        ...(values.title.trim() && { title: values.title.trim() }),
        classId: values.classId,
        boardId: values.boardId,
        difficulty: values.difficulty,
        durationMinutes: duration,
      });
    } catch (error) {
      setSubmitError(error);
    } finally {
      setReading(false);
    }
  }

  if (catalog.isPending) return <FullPageState loading title="Loading Global Curriculum" />;

  const completedMockId =
    generation.job.data?.status === 'completed' ? generation.job.data.mockExamId : undefined;

  return (
    <div className={cn(page, 'max-w-[1440px]')}>
      <header>
        <h1 className={pageTitle}>AI Mock</h1>
        <p className={pageSubtitle}>
          Create a new practice paper with AI. Generated questions are saved in the Global Question
          Bank, and the paper is added to My Papers.
        </p>
      </header>

      <ErrorNotice
        error={catalog.error}
        title="Could Not Load Global Curriculum"
        onRetry={catalog.refetch}
      />

      {catalog.data && (
        <form
          className="grid items-start gap-5 min-[1140px]:grid-cols-[minmax(0,1fr)_340px] min-[1500px]:grid-cols-[minmax(0,1fr)_375px]"
          onSubmit={submit}
        >
          <div className="grid min-w-0 gap-5">
            <section className={cn(panel, 'grid gap-4 p-4 sm:p-5')}>
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center bg-primary-soft text-primary-ink">
                  <Sparkles size={18} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold">Paper details</h2>
                  <p className="text-sm text-text-muted">Choose curriculum and mock settings.</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Paper title" optional hint="Leave blank to use an automatic title.">
                  {(props) => (
                    <input
                      {...props}
                      className={input}
                      maxLength={200}
                      value={values.title}
                      onChange={(event) => updateValue('title', event.target.value)}
                    />
                  )}
                </Field>
                <Field label="Class/Course">
                  {(props) => (
                    <select
                      {...props}
                      className={select}
                      required
                      value={values.classId}
                      disabled={busy}
                      onChange={(event) => updateValue('classId', event.target.value)}
                    >
                      <option value="">Choose a class/course</option>
                      {(catalog.data.classes ?? []).map((item) => (
                        <option value={item._id} key={item._id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Board">
                  {(props) => (
                    <select
                      {...props}
                      className={select}
                      required
                      value={values.boardId}
                      disabled={busy}
                      onChange={(event) => updateValue('boardId', event.target.value)}
                    >
                      <option value="">Choose a board</option>
                      {(catalog.data.boards ?? []).map((item) => (
                        <option value={item._id} key={item._id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Duration" hint="1–600 minutes">
                  {(props) => (
                    <input
                      {...props}
                      className={input}
                      type="number"
                      min="1"
                      max="600"
                      required
                      value={values.durationMinutes}
                      disabled={busy}
                      onChange={(event) => updateValue('durationMinutes', event.target.value)}
                    />
                  )}
                </Field>
              </div>
              <fieldset className="grid gap-2" disabled={busy}>
                <legend className={cn(fieldLabel, 'mb-1')}>Difficulty</legend>
                <div className="grid grid-cols-3 gap-1.5 border border-border bg-surface-muted p-1">
                  {difficulties.map((label) => (
                    <label key={label} className="min-w-0">
                      <input
                        type="radio"
                        name="ai-mock-difficulty"
                        className="peer sr-only"
                        value={label.toLowerCase()}
                        checked={values.difficulty === label.toLowerCase()}
                        onChange={(event) => updateValue('difficulty', event.target.value)}
                      />
                      <span className="flex min-h-9 cursor-pointer items-center justify-center border border-transparent px-1 text-sm font-medium text-text-muted hover:bg-surface peer-checked:border-primary-soft-border peer-checked:bg-surface peer-checked:text-primary-ink peer-checked:shadow-xs peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                        {label}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </section>

            <fieldset className={cn(panel, 'grid gap-4 p-4 sm:p-5')} disabled={busy}>
              <h2 className="text-lg font-semibold">Question source</h2>
              <div className="grid grid-cols-2 gap-1 border border-border bg-surface-muted p-1 sm:grid-cols-4">
                {Object.entries({
                  general: 'Topics only',
                  file: 'Upload notes',
                  website: 'Website',
                  text: 'Paste text',
                }).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={source === key}
                    className={cn(
                      'border px-2 py-2 text-sm font-medium',
                      source === key
                        ? 'border-primary-soft-border bg-surface text-primary-ink shadow-xs'
                        : 'border-transparent text-text-muted hover:bg-surface',
                    )}
                    onClick={() => {
                      setSource(key);
                      setSubmitError(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div hidden={source !== 'file'}>
                <Field
                  label="Upload notes"
                  hint="PDF, DOCX, PNG, JPEG or WebP up to 10 MB, or TXT up to 200,000 characters."
                >
                  {(props) => (
                    <input
                      {...props}
                      type="file"
                      className="block w-full text-sm file:mr-3 file:bg-primary-soft file:px-4 file:py-2 file:text-primary-ink"
                      accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                      onChange={(event) => {
                        setFile(event.target.files[0]);
                        setSubmitError(null);
                      }}
                    />
                  )}
                </Field>
              </div>
              {source === 'website' && (
                <Field
                  label="Public webpage"
                  hint="Use a public HTTPS article. For pages that require sign-in, paste the text instead."
                >
                  {(props) => (
                    <input
                      {...props}
                      className={input}
                      type="url"
                      required
                      pattern="https://.+"
                      maxLength={2048}
                      placeholder="https://example.com/lesson"
                      value={website}
                      onChange={(event) => {
                        setWebsite(event.target.value);
                        setSubmitError(null);
                      }}
                    />
                  )}
                </Field>
              )}
              {source === 'text' && (
                <Field
                  label="Study notes"
                  hint={notes.length.toLocaleString() + ' / 200,000 characters'}
                >
                  {(props) => (
                    <textarea
                      {...props}
                      className={cn(input, 'min-h-44 resize-y py-3')}
                      required
                      maxLength={200000}
                      placeholder="Paste your notes or a chapter here…"
                      value={notes}
                      onChange={(event) => {
                        setNotes(event.target.value);
                        setSubmitError(null);
                      }}
                    />
                  )}
                </Field>
              )}
              {source !== 'general' && (
                <p className="text-sm text-text-muted">
                  Luna identifies subjects, topics and subtopics from your material. It creates
                  missing entries in the Global Question Bank and saves each question under its
                  subtopic.
                </p>
              )}
            </fieldset>
            {!automatic && (
              <TopicPicker
                catalog={catalog.data}
                selected={topicIds}
                onChange={updateTopics}
                activeSubjects={activeSubjects}
                subjectCounts={subjectCounts}
                onCountChange={(subjectId, count) => {
                  setSubjectCounts((current) => ({ ...current, [subjectId]: count }));
                  setSubmitError(null);
                }}
                busy={busy}
              />
            )}
          </div>

          <section
            className={cn(panel, 'min-[1140px]:sticky min-[1140px]:top-5')}
            aria-labelledby="ai-mock-summary-heading"
          >
            <div className="flex items-center gap-3 border-b border-border px-4 py-4 sm:px-5">
              <span className="grid size-9 shrink-0 place-items-center bg-primary-soft text-primary-ink">
                <Sparkles size={18} aria-hidden="true" />
              </span>
              <h2 id="ai-mock-summary-heading" className="text-lg font-semibold">
                AI Mock Settings
              </h2>
            </div>
            <div className="grid gap-4 p-4 sm:p-5">
              <div>
                {automatic ? (
                  <Field label="Total questions">
                    {(props) => (
                      <input
                        {...props}
                        className={input}
                        type="number"
                        min={1}
                        max={MAX_AI_QUESTIONS}
                        required
                        disabled={busy}
                        value={materialCount}
                        onChange={(event) => setMaterialCount(event.target.value)}
                      />
                    )}
                  </Field>
                ) : (
                  <>
                    <p className={fieldLabel}>Total questions</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums">{questionCount}</p>
                  </>
                )}
                <p className="mt-1 text-xs text-text-subtle">
                  Up to {MAX_AI_QUESTIONS} questions per paper
                </p>
              </div>
              {generation.availabilityLoading && (
                <p className="flex items-center gap-2 text-sm text-text-muted" role="status">
                  <Spinner size={16} label="Checking AI availability" /> Checking AI availability…
                </p>
              )}
              <ErrorNotice
                error={generation.availabilityError}
                title="Could Not Check AI Availability"
                onRetry={generation.refreshAvailability}
              />
              {generation.availability && !generation.availability.enabled && (
                <p
                  className="border border-border bg-surface-muted px-3 py-2 text-sm text-text-muted"
                  role="status"
                >
                  AI question generation is unavailable on this server.
                </p>
              )}
              {generation.availability?.enabled && (
                <p className="text-sm text-text-muted">
                  {source !== 'general'
                    ? 'AI will write text questions based on your study material.'
                    : generation.availability.diagramEnabled
                      ? 'AI will create questions and include diagrams where useful.'
                      : 'AI will create text-only questions on this server.'}
                </p>
              )}
              {questionCount > MAX_AI_QUESTIONS && (
                <p className="text-sm text-danger" role="alert">
                  Reduce the total to {MAX_AI_QUESTIONS} questions or fewer.
                </p>
              )}
              <ErrorNotice error={submitError} title="Could Not Create AI Mock" />
              <button type="submit" className={button('primary', 'lg')} disabled={!canGenerate}>
                {busy ? (
                  <>
                    <Spinner size={16} label="Generating AI mock" /> Generating mock…
                  </>
                ) : (
                  <>
                    Generate AI mock <ArrowRight size={16} aria-hidden="true" />
                  </>
                )}
              </button>
              {!busy && (
                <p className="text-sm text-text-muted">
                  {automatic && !validCounts
                    ? 'Enter a positive whole number of questions.'
                    : automatic &&
                        ((!file && source === 'file') ||
                          (!notes.trim() && source === 'text') ||
                          (!website.trim() && source === 'website'))
                      ? 'Add your study material to continue.'
                      : !automatic && topicIds.size === 0
                        ? 'Select at least one topic to continue.'
                        : !validCounts
                          ? 'Enter a positive whole number for each selected subject.'
                          : !values.classId || !values.boardId
                            ? 'Choose a class/course and board for accurate questions.'
                            : 'Questions are added to the global bank, and the published paper appears in My Papers.'}
                </p>
              )}
              {generation.request && <GenerationProgress generation={generation} mockExam />}
              {completedMockId && (
                <Link to="/exam/exams" className={button('secondary')}>
                  View in My Papers
                </Link>
              )}
            </div>
          </section>
        </form>
      )}
    </div>
  );
}
