import { examBoards } from '../../features/exams/exam-form.js';
import {
  CircleCheckBig,
  CircleX,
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
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { PERMISSIONS, useAuth } from '../../auth/AuthContext.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DetailEditToggle } from '../../components/DetailEditToggle.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { useToast } from '../../components/Toast.jsx';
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
        <PublishPanel exam={exam} goTo={(value) => setParams({ tab: value }, { replace: true })} />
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

function PublishPanel({ exam, goTo }) {
  const { can } = useAuth();
  const toast = useToast();
  const publish = usePublishExam(exam.id);
  const unpublish = useUnpublishExam(exam.id);
  const [confirm, setConfirm] = useState(null);

  const isDraft = exam.status === 'draft';
  const started = new Date(exam.scheduleStart) <= new Date();
  const canPublish = can(PERMISSIONS.EXAM_PUBLISH);

  async function run() {
    try {
      if (confirm === 'publish') {
        const result = await publish.mutateAsync();
        toast.success(
          'Exam published',
          `Snapshot version ${result.snapshotVersion} is ready for exam day.`,
        );
      } else {
        await unpublish.mutateAsync();
        toast.success('Exam is a draft again', 'Publish again after your changes.');
      }
    } catch (error) {
      toast.error(
        confirm === 'publish' ? 'Could not publish' : 'Could not unpublish',
        error.message,
      );
    } finally {
      setConfirm(null);
    }
  }

  return (
    <section className={card} aria-labelledby="publish-heading">
      <h2 id="publish-heading" className={sectionTitle}>
        <Rocket size={18} aria-hidden="true" />
        {isDraft ? 'Ready to publish?' : `Published · version ${exam.snapshotVersion}`}
      </h2>

      {isDraft ? (
        <>
          <p className={cn(muted, small)}>
            Publishing freezes the paper into a snapshot. Assign batches/students for a closed
            cohort, or open Self-enrol so any student can join instantly — you only need one of
            those paths.
          </p>
          <ul className="flex flex-col gap-2">
            {exam.readiness.checks.map((check) => (
              <li
                key={check.code}
                className={cn(
                  'flex items-center gap-2.5 rounded-md border px-3 py-2.5 [&_span]:flex-1',
                  check.passed
                    ? 'border-border [&_svg]:text-success'
                    : 'border-danger-border bg-danger-soft [&_svg]:text-danger',
                )}
              >
                {check.passed ? (
                  <CircleCheckBig size={18} aria-hidden="true" />
                ) : (
                  <CircleX size={18} aria-hidden="true" />
                )}
                <span>{check.label}</span>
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
          <div className={rowEnd}>
            <button
              type="button"
              className={button('primary')}
              onClick={() => setConfirm('publish')}
              disabled={!exam.readiness.ready || !canPublish || publish.isPending}
            >
              <Rocket size={16} aria-hidden="true" />
              Publish exam
            </button>
          </div>
        </>
      ) : (
        <>
          <dl className="m-0 grid grid-cols-3 gap-3 max-sm:grid-cols-1 [&_dd]:mt-0.5 [&_dd]:font-semibold [&_div]:rounded-md [&_div]:border [&_div]:border-border [&_div]:p-3 [&_dt]:text-xs [&_dt]:text-text-muted">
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
              onClick={() => setConfirm('unpublish')}
              disabled={started || !canPublish || unpublish.isPending}
            >
              <Undo2 size={16} aria-hidden="true" />
              Unpublish
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'publish' ? `Publish “${exam.title}”?` : 'Return to draft?'}
        description={
          confirm === 'publish'
            ? `${pluralize(exam.questionCount, 'question')}, ${exam.totalMarks} marks, for ${pluralize(exam.readiness.reachableStudents, 'student')}. The paper is frozen until you unpublish.`
            : 'Students will not see the exam until it is published again, which creates a new snapshot version.'
        }
        confirmLabel={confirm === 'publish' ? 'Publish' : 'Unpublish'}
        busy={publish.isPending || unpublish.isPending}
        onConfirm={run}
        onCancel={() => setConfirm(null)}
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
