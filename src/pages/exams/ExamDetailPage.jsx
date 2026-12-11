import { examBoards } from '../../features/exams/exam-form.js';
import {
  SquareCheck,
  SquareX,
  ClipboardList,
  FileText,
  Megaphone,
  Rocket,
  Send,
  Settings2,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { PublishedAudiencePanel } from '../../features/exams/PublishedAudiencePanel.jsx';
import { PublishAudienceStep } from '../../features/exams/PublishAudienceStep.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { PaperThumbnailEditor } from '../../features/exams/PaperThumbnailEditor.jsx';
import { useThumbnailSelection } from '../../features/exams/useThumbnailSelection.js';
import { DetailEditToggle } from '../../components/DetailEditToggle.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { useToast } from '../../components/useToast.js';
import { useClassCatalog, useSubjectCatalog } from '../../features/admin/queries.js';
import { ApplicationsPanel } from '../../features/exams/ApplicationsPanel.jsx';
import { AssignmentsPanel } from '../../features/exams/AssignmentsPanel.jsx';
import { ExamDetailsForm } from '../../features/exams/ExamDetailsForm.jsx';
import {
  examFormFromExam,
  examPayloadFromForm,
  validateExamForm,
} from '../../features/exams/exam-form.js';
import { PaperBuilder, PaperTabActions } from '../../features/exams/PaperBuilder.jsx';
import { ResultsPanel } from '../../features/exams/ResultsPanel.jsx';
import {
  useDeleteExam,
  useExam,
  useExamAssignments,
  usePublishExam,
  useReplaceExamThumbnail,
  useUnpublishExam,
  useUpdateExam,
} from '../../features/exams/queries.js';
import { formatDateTime, formatDuration, pluralize } from '../../lib/format.js';
import {
  button,
  card,
  cn,
  codeChip,
  linkQuiet,
  muted,
  page,
  pageHead,
  pageTitle,
  rowBetween,
  rowEnd,
  sectionTitle,
  small,
  tone,
} from '../../lib/ui.js';

const TAB_VALUES = ['details', 'paper', 'students', 'applications', 'publish', 'results'];

export function ExamDetailPage() {
  const { id } = useParams();
  const exam = useExam(id);
  useBreadcrumbTitle(exam.data?.title);
  const assignments = useExamAssignments(id);

  if (exam.isPending || assignments.isPending)
    return <FullPageState loading title="Loading exam" />;

  if (exam.error || assignments.error) {
    const error = exam.error ?? assignments.error;
    return (
      <div className={page}>
        <div className={card}>
          <EmptyState
            icon={ClipboardList}
            title={error.status === 404 ? 'Exam not found' : 'Could not load this exam'}
            description={error.message}
          />
        </div>
      </div>
    );
  }

  return <ExamWorkspace key={id} exam={exam.data} assignments={assignments.data} />;
}

function ExamWorkspace({ exam, assignments }) {
  const [params, setParams] = useSearchParams();
  const [paperPanel, setPaperPanel] = useState(null);
  const tab = TAB_VALUES.includes(params.get('tab')) ? params.get('tab') : 'details';
  const isDraft = exam.status === 'draft';
  const windowClosed = new Date(exam.scheduleEnd) <= new Date();
  const failing = exam.readiness.checks.filter((check) => !check.passed).length;

  const tabs = [
    { value: 'details', label: 'Details', icon: Settings2 },
    {
      value: 'paper',
      label: 'Paper',
      icon: FileText,
      badge: tab === 'paper' ? undefined : exam.questionCount,
    },
    { value: 'students', label: 'Students', icon: Users, badge: assignments.reachableStudents },
    {
      value: 'applications',
      label: 'Self-enrol',
      icon: Send,
      badge: exam.applicationsOpen ? 'Open' : undefined,
    },
    {
      value: 'publish',
      label: isDraft ? 'Publish' : 'Published',
      icon: Rocket,
      badge: isDraft && failing ? failing : undefined,
    },
    {
      value: 'results',
      label: 'Results',
      icon: Megaphone,
    },
  ];

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>{exam.title}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-text-muted">
            <StatusBadge status={exam.status} />
            <span>
              {formatDateTime(exam.scheduleStart)} → {formatDateTime(exam.scheduleEnd)}
            </span>
            <span>{formatDuration(exam.durationMinutes)}</span>
            {tab !== 'paper' && (
              <>
                <span>
                  {pluralize(exam.questionCount, 'question')} · {exam.totalMarks} marks
                </span>
                {exam.subjectIds.map((subject) => (
                  <span key={subject.id} className={cn(codeChip, tone.blue)}>
                    {subject.code}
                  </span>
                ))}
                {examBoards(exam).map((board) => (
                  <span key={board.id} className="text-sm text-text-muted">
                    {board.name}
                  </span>
                ))}
                {(exam.classIds ?? []).map((item) => (
                  <span key={item.id} className={cn(codeChip, tone.violet)}>
                    {item.code}
                  </span>
                ))}
              </>
            )}
          </p>
        </div>
        <DeleteExamButton exam={exam} />
      </header>

      <Tabs
        tabs={tabs}
        actions={tab === 'paper' && <PaperTabActions canEdit={isDraft} onOpen={setPaperPanel} />}
        value={tab}
        onChange={(value) =>
          setParams(value === 'details' ? {} : { tab: value }, { replace: true })
        }
        label="Exam sections"
      />

      {/* Panels stay mounted so unsaved edits survive switching tabs. */}
      <div
        hidden={tab !== 'details' && tab !== 'paper'}
        className={tab === 'details' ? card : undefined}
      >
        <div hidden={tab !== 'details'}>
          <DetailsPanel exam={exam} canEdit={isDraft} />
        </div>
        <PaperBuilder
          key={exam.id}
          paperStep={tab === 'paper'}
          openPanel={paperPanel}
          setOpenPanel={setPaperPanel}
          detailsStep={tab === 'details'}
          exam={exam}
          canEdit={isDraft}
        />
      </div>
      <div hidden={tab !== 'students'}>
        <AssignmentsPanel
          key={assignments.batches.length + ':' + assignments.students.length}
          exam={exam}
          assignments={assignments}
          canEdit={exam.status !== 'archived' && !windowClosed}
        />
      </div>
      <div hidden={tab !== 'applications'}>
        <ApplicationsPanel exam={exam} />
      </div>
      <div hidden={tab !== 'publish'}>
        <PublishPanel
          exam={exam}
          assignedBatches={assignments.data?.batches}
          goTo={(value) => setParams({ tab: value }, { replace: true })}
        />
      </div>
      <div hidden={tab !== 'results'}>
        <ResultsPanel exam={exam} />
      </div>
    </div>
  );
}

function DetailsPanel({ exam, canEdit }) {
  const toast = useToast();
  const subjects = useSubjectCatalog();
  const classes = useClassCatalog();
  const update = useUpdateExam(exam.id);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => examFormFromExam(exam));
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);

  // Subjects already on the exam stay selectable even if archived later.
  const subjectOptions = [
    ...(subjects.data ?? []),
    ...exam.subjectIds.filter(
      (subject) => !(subjects.data ?? []).some((option) => option.id === subject.id),
    ),
  ];

  function cancelEditing() {
    setForm(examFormFromExam(exam));
    setErrors({});
    setDirty(false);
    setEditing(false);
  }

  async function submit(event) {
    event.preventDefault();
    const found = validateExamForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      await update.mutateAsync(examPayloadFromForm(form));
      setDirty(false);
      setEditing(false);
      toast.success('Exam details saved');
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      toast.error(
        'Could not save details',
        error.code === 'QUESTION_SUBJECT_MISMATCH'
          ? 'The paper still has questions from a subject you removed. Take them out first.'
          : error.message,
      );
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className={sectionTitle}>Exam details</h2>
        <DetailEditToggle
          editing={editing}
          onEdit={() => setEditing(true)}
          onCancel={cancelEditing}
          canEdit={canEdit}
          hint={canEdit ? undefined : 'Details are locked while the exam is published.'}
        />
      </div>
      <ExamDetailsForm
        form={form}
        setForm={(updater) => {
          setForm(updater);
          setDirty(true);
        }}
        errors={errors}
        subjects={subjectOptions}
        classes={[
          ...(classes.data ?? []),
          ...(exam.classIds ?? []).filter(
            (item) => !(classes.data ?? []).some((option) => option.id === item.id),
          ),
        ]}
        readOnly={!canEdit || !editing}
      />
      {canEdit && editing && (
        <div className={rowBetween}>
          <span className={cn(muted, small)}>
            {dirty ? 'Unsaved changes' : 'All changes saved'}
          </span>
          <div className="flex gap-2">
            <button type="button" className={button('secondary')} onClick={cancelEditing}>
              Cancel
            </button>
            <button
              type="submit"
              className={button('primary')}
              disabled={!dirty || update.isPending}
            >
              {update.isPending ? 'Saving…' : 'Save details'}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

const CHECK_TARGETS = {
  SUBJECT_QUESTION_TARGETS: 'paper',
  HAS_QUESTIONS: 'paper',
  QUESTIONS_AVAILABLE: 'paper',
  HAS_STUDENTS: 'applications',
  STARTS_IN_FUTURE: 'details',
  DURATION_FITS: 'details',
};

function PublishPanel({ exam, assignedBatches, goTo }) {
  const { can } = useAuth();
  const toast = useToast();
  const publish = usePublishExam(exam.id);
  const replaceThumbnail = useReplaceExamThumbnail(exam.id);
  const unpublish = useUnpublishExam(exam.id);
  const [view, setView] = useState(null);
  const restoreReviewFocus = useRef(false);
  const thumbnail = useThumbnailSelection();
  const hasThumbnail = !thumbnail.error && Boolean(thumbnail.file || exam.thumbnailUrl);

  const isDraft = exam.status === 'draft';
  const started = new Date(exam.scheduleStart) <= new Date();
  const canPublish = can(PERMISSIONS.EXAM_PUBLISH);

  const readyForAudience =
    canPublish &&
    hasThumbnail &&
    exam.readiness.checks.every(({ code, passed }) => code === 'HAS_STUDENTS' || passed);

  function publishPaper(audience) {
    publish.mutate({ thumbnail: thumbnail.file, audience }, {
      onSuccess: (result) => {
        if (thumbnail.file && !result.thumbnailUrl) {
          toast.error('Exam published without a thumbnail', 'Add the image from the Published tab.');
        } else {
          toast.success('Exam published', `Snapshot version ${result.snapshotVersion} is ready for exam day.`);
        }
        thumbnail.clear();
        setView(null);
      },
    });
  }

  function saveThumbnail() {
    replaceThumbnail.mutate(thumbnail.file, {
      onSuccess: () => {
        toast.success('Thumbnail saved');
        thumbnail.clear();
      },
    });
  }

  async function unpublishPaper() {
    try {
      await unpublish.mutateAsync();
      toast.success('Exam is a draft again', 'Publish again after your changes.');
    } catch (error) {
      toast.error('Could not unpublish', error.message);
    } finally {
      setView(null);
    }
  }

  if (isDraft && canPublish && view === 'audience') {
    return (
      <PublishAudienceStep
        paper={exam}
        assignedBatches={assignedBatches?.map(({ batch }) => batch)}
        currentAudienceReady={exam.readiness.ready}
        description={`${pluralize(exam.questionCount, 'question')}, ${exam.totalMarks} marks. Publishing freezes the paper until you unpublish.`}
        ready={readyForAudience}
        busy={publish.isPending}
        error={publish.error}
        onPublish={publishPaper}
        onBack={() => {
          restoreReviewFocus.current = true;
          setView(null);
        }}
      />
    );
  }

  return (
    <section className={card} aria-labelledby="publish-heading">
      <h2 id="publish-heading" className={sectionTitle}>
        <Rocket size={18} aria-hidden="true" />
        {isDraft ? 'Ready to publish?' : `Published · version ${exam.snapshotVersion}`}
      </h2>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
        <div className="flex min-w-0 flex-col gap-4">
          {isDraft ? (
            <>
              <p className={cn(muted, small)}>
                Choose batches and classes when you publish, or use the assignments and
                self-enrolment settings already saved for this exam.
              </p>
              <ul className="flex flex-col gap-2">
                {exam.readiness.checks.map((check) => (
                  <li
                    key={check.code}
                    className={cn(
                      'flex items-center gap-2.5 border px-3 py-2.5 [&_span]:flex-1',
                      check.passed
                        ? 'border-border [&_svg]:text-success'
                        : 'border-danger-border bg-danger-soft [&_svg]:text-danger',
                    )}
                  >
                    {check.passed ? (
                      <SquareCheck size={18} aria-hidden="true" />
                    ) : (
                      <SquareX size={18} aria-hidden="true" />
                    )}
                    <span>
                      {check.code === 'HAS_STUDENTS' && !check.passed
                        ? 'Choose an audience when publishing or set up self-enrolment'
                        : check.label}
                    </span>
                    {!check.passed && (
                      <button
                        type="button"
                        className={cn(linkQuiet, small)}
                        onClick={() => goTo(CHECK_TARGETS[check.code])}
                      >
                        Fix
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <dl className="m-0 grid grid-cols-3 gap-3 max-sm:grid-cols-1 [&_dd]:mt-0.5 [&_dd]:font-semibold [&_div]:border [&_div]:border-border [&_div]:p-3 [&_dt]:text-xs [&_dt]:text-text-muted">
                <div>
                  <dt>Published</dt>
                  <dd>{formatDateTime(exam.publishedAt)}</dd>
                </div>
                <div>
                  <dt>Students reached</dt>
                  <dd>{exam.readiness.reachableStudents}</dd>
                </div>
                <div>
                  <dt>Window opens</dt>
                  <dd>{formatDateTime(exam.scheduleStart)}</dd>
                </div>
              </dl>
              <div className={rowBetween}>
                <span className={cn(muted, small)}>
                  {started
                    ? 'The window has opened, so the exam can no longer be unpublished.'
                    : 'You can unpublish until the window opens.'}
                </span>
                <button
                  type="button"
                  className={button('secondary')}
                  onClick={() => setView('unpublish')}
                  disabled={started || !canPublish || unpublish.isPending || replaceThumbnail.isPending}
                >
                  <Undo2 size={16} aria-hidden="true" />
                  Unpublish
                </button>
              </div>
            </>
          )}
        </div>
        <PaperThumbnailEditor
          paper={exam}
          selection={thumbnail}
          editable={canPublish && (isDraft || exam.status === 'published')}
          busy={publish.isPending || replaceThumbnail.isPending || unpublish.isPending}
          onSelectionChange={replaceThumbnail.reset}
          onSave={exam.status === 'published' ? saveThumbnail : undefined}
          saveError={replaceThumbnail.error?.message}
        />
      </div>

      {isDraft && (
        <div className={rowEnd}>
          <button
            type="button"
            ref={(element) => {
              if (element && restoreReviewFocus.current) {
                restoreReviewFocus.current = false;
                element.focus();
              }
            }}
            className={button('primary')}
            onClick={() => {
              publish.reset();
              setView('audience');
            }}
            disabled={!readyForAudience || publish.isPending}
          >
            Choose audience
          </button>
        </div>
      )}

      {canPublish && exam.status === 'published' && (
        <PublishedAudiencePanel paperId={exam.id} />
      )}

      <ConfirmDialog
        open={view === 'unpublish'}
        title="Return to draft?"
        description="Students will not see the exam until it is published again, which creates a new snapshot version."
        confirmLabel="Unpublish"
        busy={unpublish.isPending}
        onConfirm={unpublishPaper}
        onCancel={() => setView(null)}
      />
    </section>
  );
}

/** Drafts only; the server also refuses exams that students have attempted. */
function DeleteExamButton({ exam }) {
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const remove = useDeleteExam(exam.id);
  const [open, setOpen] = useState(false);

  if (!can(PERMISSIONS.EXAM_MANAGE)) return null;
  const isDraft = exam.status === 'draft';

  async function confirm() {
    try {
      await remove.mutateAsync();
      toast.success('Exam moved to the recycle bin', exam.title);
      navigate('/exams', { replace: true });
    } catch (error) {
      setOpen(false);
      toast.error('Could not delete the exam', error.message);
    }
  }

  return (
    <>
      <button
        type="button"
        className={button('dangerText')}
        onClick={() => setOpen(true)}
        disabled={!isDraft || remove.isPending}
        title={isDraft ? 'Delete this exam' : 'Unpublish the exam before deleting it'}
      >
        <Trash2 size={16} aria-hidden="true" />
        Delete
      </button>
      <ConfirmDialog
        open={open}
        title={`Delete “${exam.title}”?`}
        description="The exam moves to the recycle bin with its paper and student assignments, and an admin can restore it. Questions stay in the question bank."
        confirmLabel="Move to recycle bin"
        tone="danger"
        busy={remove.isPending}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
