import { examBoards } from '../../features/exams/exam-form.js';
import {
  ChartColumn,
  SquareCheck,
  SquareX,
  FileText,
  GraduationCap,
  LayoutTemplate,
  Rocket,
  Settings2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { MockMetadataPanel } from './MockMetadataPanel.jsx';
import { MockResultsPanel } from './MockResultsPanel.jsx';
import { isPlatform } from '../../config/organisation.js';
import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { PublishedAudiencePanel } from '../../features/exams/PublishedAudiencePanel.jsx';
import { PublishAudienceStep } from '../../features/exams/PublishAudienceStep.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { PaperThumbnailEditor } from '../../features/exams/PaperThumbnailEditor.jsx';
import { useThumbnailSelection } from '../../features/exams/useThumbnailSelection.js';
import { DetailEditToggle } from '../../components/DetailEditToggle.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { useToast } from '../../components/useToast.js';
import { ExamDetailsForm } from '../../features/exams/ExamDetailsForm.jsx';
import {
  examFormFromExam,
  examPayloadFromForm,
  validateExamForm,
} from '../../features/exams/exam-form.js';
import { PaperBuilder, PaperTabActions } from '../../features/exams/PaperBuilder.jsx';
import {
  useDeleteMockExam,
  useMockCatalog,
  useMockExam,
  usePublishMockExam,
  useReplaceMockExamThumbnail,
  useSetMockExamLanding,
  useSetMockExamPaper,
  useUnpublishMockExam,
  useUpdateMockExam,
} from '../../features/mock-exams/queries.js';
import { formatDateTime, formatDuration, pluralize } from '../../lib/format.js';
import {
  button,
  card,
  cn,
  codeChip,
  fieldLabel,
  inputNarrow,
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

const TAB_VALUES = ['details', 'paper', 'publish', 'access', ...(isPlatform ? [] : ['landing'])];

export function MockExamDetailPage() {
  const { id } = useParams();
  const mockExam = useMockExam(id);
  useBreadcrumbTitle(mockExam.data?.title);

  if (mockExam.isPending) return <FullPageState loading title="Loading Mock Exam" />;

  if (mockExam.error) {
    return (
      <div className={page}>
        <div className={card}>
          <EmptyState
            icon={GraduationCap}
            title={
              mockExam.error.status === 404
                ? 'Mock Exam Not Found'
                : 'Could Not Load This Mock Exam'
            }
            description={mockExam.error.message}
          />
        </div>
      </div>
    );
  }

  return <MockExamWorkspace key={id} mockExam={mockExam.data} />;
}

function MockExamWorkspace({ mockExam }) {
  const [params, setParams] = useSearchParams();
  const [paperPanel, setPaperPanel] = useState(null);
  const { user, can } = useAuth();
  const isDraft = mockExam.status === 'draft';
  const allowedTabs =
    user.role === 'teacher'
      ? [
          'details',
          'paper',
          ...(can(PERMISSIONS.MOCK_EXAM_PUBLISH_OWN) ? ['publish'] : []),
          ...(!isDraft && can(PERMISSIONS.MOCK_EXAM_RESULTS_OWN) ? ['results'] : []),
        ]
      : TAB_VALUES;
  const tab = allowedTabs.includes(params.get('tab')) ? params.get('tab') : 'details';
  const failing = mockExam.readiness.checks.filter((check) => !check.passed).length;
  const savePaper = useSetMockExamPaper(mockExam.id);

  const tabs = [
    { value: 'details', label: 'Details', icon: Settings2 },
    {
      value: 'paper',
      label: 'Paper',
      icon: FileText,
      badge: tab === 'paper' ? undefined : mockExam.questionCount,
    },
    {
      value: 'publish',
      label: isDraft ? 'Publish' : 'Published',
      icon: Rocket,
      badge: isDraft && failing ? failing : undefined,
    },
    { value: 'results', label: 'Results', icon: ChartColumn },
    { value: 'access', label: isPlatform ? 'Plans & Access' : 'Audience', icon: Settings2 },
    ...(!isPlatform ? [{ value: 'landing', label: 'Landing', icon: LayoutTemplate }] : []),
  ].filter((item) => allowedTabs.includes(item.value));

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>{mockExam.title}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-text-muted">
            <StatusBadge status={mockExam.status} />
            {mockExam.listedOnLanding && (
              <span className={cn(codeChip, tone.green)}>On landing</span>
            )}
            <span>{formatDuration(mockExam.durationMinutes)}</span>
            {tab !== 'paper' && (
              <>
                <span>
                  {pluralize(mockExam.questionCount, 'question')} ·{' '}
                  {pluralize(mockExam.totalMarks, 'mark')}
                </span>
                {mockExam.subjectIds.map((subject) => (
                  <span key={subject.id} className={cn(codeChip, tone.blue)}>
                    {subject.code}
                  </span>
                ))}
                {examBoards(mockExam).map((board) => (
                  <span key={board.id} className="text-xs text-text-muted">
                    {board.name}
                  </span>
                ))}
                {(mockExam.classIds ?? []).map((item) => (
                  <span key={item.id} className={cn(codeChip, tone.violet)}>
                    {item.code}
                  </span>
                ))}
              </>
            )}
          </p>
        </div>
        {tab !== 'results' && <DeleteMockExamButton mockExam={mockExam} />}
      </header>

      <Tabs
        tabs={tabs}
        actions={tab === 'paper' && <PaperTabActions canEdit={isDraft} onOpen={setPaperPanel} />}
        value={tab}
        onChange={(value) =>
          setParams(value === 'details' ? {} : { tab: value }, { replace: true })
        }
        label="Mock Exam Sections"
        wrapOnMobile={allowedTabs.includes('results')}
      />

      <div
        hidden={tab !== 'details' && tab !== 'paper'}
        className={tab === 'details' ? card : undefined}
      >
        <div hidden={tab !== 'details'}>
          <DetailsPanel mockExam={mockExam} canEdit={isDraft} />
        </div>
        <PaperBuilder
          key={mockExam.id}
          mockExam
          paperStep={tab === 'paper'}
          openPanel={paperPanel}
          setOpenPanel={setPaperPanel}
          detailsStep={tab === 'details'}
          exam={mockExam}
          canEdit={isDraft}
          savePaper={savePaper}
          enableQuestionRegeneration={isPlatform}
        />
      </div>
      {allowedTabs.includes('publish') && (
        <div hidden={tab !== 'publish'}>
          <PublishPanel
            mockExam={mockExam}
            goTo={(value) => setParams({ tab: value }, { replace: true })}
          />
        </div>
      )}
      {tab === 'results' && <MockResultsPanel id={mockExam.id} />}
      {tab === 'access' && <MockMetadataPanel mock={mockExam} />}
      {!isPlatform && allowedTabs.includes('landing') && (
        <div hidden={tab !== 'landing'}>
          <LandingPanel mockExam={mockExam} />
        </div>
      )}
    </div>
  );
}

function DetailsPanel({ mockExam, canEdit }) {
  const toast = useToast();
  const { teacher, subjects, classes, batches } = useMockCatalog();
  const update = useUpdateMockExam(mockExam.id);
  const [editing, setEditing] = useState(false);
  const savedDetails = useMemo(
    () => examFormFromExam(mockExam, { scheduled: false, forTeacher: teacher }),
    [mockExam, teacher],
  );
  const [form, setForm] = useState(savedDetails);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);

  const subjectOptions = [
    ...(subjects.data ?? []),
    ...mockExam.subjectIds.filter(
      (subject) => !(subjects.data ?? []).some((option) => option.id === subject.id),
    ),
  ];

  function cancelEditing() {
    setForm(savedDetails);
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
      toast.success('Mock exam details saved');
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
        <h2 className={sectionTitle}>Mock Exam Details</h2>
        <DetailEditToggle
          editing={editing}
          onEdit={() => {
            setForm(savedDetails);
            setEditing(true);
          }}
          onCancel={cancelEditing}
          canEdit={canEdit}
          hint={canEdit ? undefined : 'Details are locked while the mock exam is published.'}
        />
      </div>
      <ExamDetailsForm
        form={editing ? form : savedDetails}
        setForm={(updater) => {
          setForm(updater);
          setDirty(true);
        }}
        errors={errors}
        subjects={subjectOptions}
        batches={batches}
        classes={[
          ...(classes.data ?? []),
          ...(mockExam.classIds ?? []).filter(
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
              disabled={!dirty || update.isPending || (teacher && !batches.data?.length)}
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
  CURRICULUM_READY: 'paper',
  SUBJECT_QUESTION_TARGETS: 'paper',
  HAS_QUESTIONS: 'paper',
  NO_EMPTY_SECTIONS: 'paper',
  QUESTIONS_AVAILABLE: 'paper',
  MARKS_POSITIVE: 'paper',
  HAS_DURATION: 'details',
};

function PublishPanel({ mockExam, goTo }) {
  const { can } = useAuth();
  const toast = useToast();
  const publish = usePublishMockExam(mockExam.id);
  const replaceThumbnail = useReplaceMockExamThumbnail(mockExam.id);
  const unpublish = useUnpublishMockExam(mockExam.id);
  const [view, setView] = useState(null);
  const restoreReviewFocus = useRef(false);
  const thumbnail = useThumbnailSelection();
  const hasThumbnail = !thumbnail.error && Boolean(thumbnail.file || mockExam.thumbnailUrl);

  const isDraft = mockExam.status === 'draft';
  const canPublish = can(PERMISSIONS.MOCK_EXAM_PUBLISH);
  const ownOnly = !canPublish && can(PERMISSIONS.MOCK_EXAM_PUBLISH_OWN);
  const batches = mockExam.organisationAudience?.batches ?? [];
  const readyForBatches =
    ownOnly && batches.length > 0 && mockExam.readiness.ready && !thumbnail.error;

  const readyForAudience = canPublish && hasThumbnail && mockExam.readiness.ready;

  function publishPaper(audience) {
    publish.mutate(
      { thumbnail: thumbnail.file, audience },
      {
        onSuccess: (result) => {
          if (thumbnail.file && !result.thumbnailUrl) {
            toast.error(
              'Mock exam published without a thumbnail',
              'Add the image from the Published tab.',
            );
          } else {
            toast.success(
              'Mock exam published',
              `Snapshot version ${result.snapshotVersion} is ready.`,
            );
          }
          thumbnail.clear();
          setView(null);
        },
      },
    );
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
      toast.success('Mock exam is a draft again', 'It was also removed from the landing page.');
    } catch (error) {
      toast.error('Could not unpublish', error.message);
    } finally {
      setView(null);
    }
  }

  if (isDraft && canPublish && view === 'audience') {
    return (
      <PublishAudienceStep
        paper={mockExam}
        isMock
        platform={isPlatform}
        description={`${pluralize(mockExam.questionCount, 'question')}, ${mockExam.totalMarks} marks. Publishing freezes the paper until you unpublish.`}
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
        {isDraft ? 'Ready to Publish?' : `Published · Version ${mockExam.snapshotVersion}`}
      </h2>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
        <div className="flex min-w-0 flex-col gap-4">
          {isDraft ? (
            <>
              <p className={cn(muted, small)}>
                {ownOnly
                  ? 'Publishing locks the paper. Students in your selected batches can enrol and start immediately.'
                  : 'Publishing freezes the paper into a snapshot. Students can enrol and start any time after that. You can also feature it on the landing page.'}
              </p>
              <ul className="flex flex-col gap-2">
                {mockExam.readiness.checks.map((check) => (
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
            </>
          ) : (
            <>
              <dl className="m-0 grid grid-cols-2 gap-3 max-sm:grid-cols-1 [&_dd]:mt-0.5 [&_dd]:font-semibold [&_div]:border [&_div]:border-border [&_div]:p-3 [&_dt]:text-xs [&_dt]:text-text-muted">
                <div>
                  <dt>Published</dt>
                  <dd>{formatDateTime(mockExam.publishedAt)}</dd>
                </div>
                <div>
                  <dt>Duration per attempt</dt>
                  <dd>{formatDuration(mockExam.durationMinutes)}</dd>
                </div>
              </dl>
              {canPublish && (
                <div className={rowBetween}>
                  <span className={cn(muted, small)}>
                    Students can start this mock any time. Unpublish is blocked once someone has
                    started an attempt.
                  </span>
                  <button
                    type="button"
                    className={button('secondary')}
                    onClick={() => setView('unpublish')}
                    disabled={!canPublish || unpublish.isPending || replaceThumbnail.isPending}
                  >
                    <Undo2 size={16} aria-hidden="true" />
                    Unpublish
                  </button>
                </div>
              )}
            </>
          )}
          {ownOnly && (
            <div className="flex flex-col gap-2">
              <p className={fieldLabel}>Batches</p>
              <p className="wrap-anywhere">
                {batches.join(', ') || 'Choose at least one assigned batch in Details.'}
              </p>
              {isDraft && (
                <button
                  type="button"
                  className={cn(linkQuiet, 'self-start')}
                  onClick={() => goTo('details')}
                >
                  Change batches in Details
                </button>
              )}
            </div>
          )}
        </div>
        <PaperThumbnailEditor
          paper={mockExam}
          isMock
          selection={thumbnail}
          editable={
            (canPublish && (isDraft || mockExam.status === 'published')) || (ownOnly && isDraft)
          }
          optional={ownOnly}
          busy={publish.isPending || replaceThumbnail.isPending || unpublish.isPending}
          onSelectionChange={replaceThumbnail.reset}
          onSave={mockExam.status === 'published' ? saveThumbnail : undefined}
          saveError={replaceThumbnail.error?.message}
        />
      </div>

      {ownOnly && isDraft && (
        <div className={rowEnd}>
          <button
            type="button"
            className={button('primary')}
            disabled={!readyForBatches || publish.isPending}
            onClick={() => {
              publish.reset();
              setView('confirm-batches');
            }}
          >
            Publish mock exam
          </button>
          <ConfirmDialog
            open={view === 'confirm-batches'}
            title="Publish Mock Exam?"
            description="Students in the following batches will be able to enrol immediately."
            confirmLabel="Publish to batches"
            confirmDisabled={!readyForBatches}
            busy={publish.isPending}
            onConfirm={() =>
              publishPaper({ mode: 'groups', batches, classIds: [], excludedStudentIds: [] })
            }
            onCancel={() => setView(null)}
          >
            <p className="my-3 font-semibold wrap-anywhere">{batches.join(', ')}</p>
            <ErrorNotice error={publish.error} title="Could Not Publish" />
          </ConfirmDialog>
        </div>
      )}

      {canPublish && isDraft && (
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

      {canPublish && mockExam.status === 'published' && (
        <PublishedAudiencePanel paperId={mockExam.id} isMock />
      )}

      <ConfirmDialog
        open={view === 'unpublish'}
        title="Return to Draft?"
        description="The mock exam leaves the landing page and students will not see it until it is published again."
        confirmLabel="Unpublish"
        busy={unpublish.isPending}
        onConfirm={unpublishPaper}
        onCancel={() => setView(null)}
      />
    </section>
  );
}

function LandingPanel({ mockExam }) {
  const { can } = useAuth();
  const toast = useToast();
  const setLanding = useSetMockExamLanding(mockExam.id);
  const [order, setOrder] = useState(String(mockExam.landingOrder ?? 0));
  const canLanding = can(PERMISSIONS.MOCK_EXAM_LANDING);
  const isPublished = mockExam.status === 'published';

  async function toggle(listedOnLanding) {
    try {
      await setLanding.mutateAsync({
        listedOnLanding,
        landingOrder: Number(order) || 0,
      });
      toast.success(
        listedOnLanding ? 'Listed on the landing page' : 'Removed from the landing page',
      );
    } catch (error) {
      toast.error('Could not update landing visibility', error.message);
    }
  }

  async function saveOrder() {
    try {
      await setLanding.mutateAsync({
        listedOnLanding: true,
        landingOrder: Number(order) || 0,
      });
      toast.success('Landing order saved');
    } catch (error) {
      toast.error('Could not save landing order', error.message);
    }
  }

  if (!canLanding) {
    return (
      <section className={card}>
        <h2 className={sectionTitle}>Landing Page</h2>
        <p className={cn(muted, small)}>
          Only admins can feature mock exams on the public landing page.
          {mockExam.listedOnLanding
            ? ' This mock exam is currently listed.'
            : ' This mock exam is not listed.'}
        </p>
      </section>
    );
  }

  return (
    <section className={card} aria-labelledby="landing-heading">
      <h2 id="landing-heading" className={sectionTitle}>
        <LayoutTemplate size={18} aria-hidden="true" />
        Landing Page
      </h2>
      <p className={cn(muted, small)}>
        Feature this published mock exam on the public home page so visitors can find it.
      </p>

      {!isPublished ? (
        <p className={cn(muted, small)}>
          Publish the mock exam before listing it on the landing page.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1.5">
              <span className={fieldLabel}>Display order</span>
              <input
                className={inputNarrow}
                type="number"
                min={0}
                max={10000}
                value={order}
                onChange={(event) => setOrder(event.target.value)}
                disabled={!mockExam.listedOnLanding || setLanding.isPending}
              />
            </label>
            {mockExam.listedOnLanding && (
              <button
                type="button"
                className={button('secondary')}
                onClick={saveOrder}
                disabled={setLanding.isPending}
              >
                Save order
              </button>
            )}
          </div>
          <div className={rowEnd}>
            {mockExam.listedOnLanding ? (
              <button
                type="button"
                className={button('secondary')}
                onClick={() => toggle(false)}
                disabled={setLanding.isPending}
              >
                Remove from landing
              </button>
            ) : (
              <button
                type="button"
                className={button('primary')}
                onClick={() => toggle(true)}
                disabled={setLanding.isPending}
              >
                Post on landing page
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function DeleteMockExamButton({ mockExam }) {
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const remove = useDeleteMockExam(mockExam.id);
  const [open, setOpen] = useState(false);

  if (!can(PERMISSIONS.MOCK_EXAM_MANAGE)) return null;
  const isDraft = mockExam.status === 'draft';

  async function confirm() {
    try {
      await remove.mutateAsync();
      toast.success('Mock exam moved to the recycle bin', mockExam.title);
      navigate('/mock-exams', { replace: true });
    } catch (error) {
      setOpen(false);
      toast.error('Could not delete the mock exam', error.message);
    }
  }

  return (
    <>
      <button
        type="button"
        className={button('dangerText')}
        onClick={() => setOpen(true)}
        disabled={!isDraft || remove.isPending}
        title={isDraft ? 'Delete this mock exam' : 'Unpublish the mock exam before deleting it'}
      >
        <Trash2 size={16} aria-hidden="true" />
        Delete
      </button>
      <ConfirmDialog
        open={open}
        title={`Delete “${mockExam.title}”?`}
        description="The mock exam moves to the recycle bin with its paper, and an admin can restore it. Questions stay in the question bank."
        confirmLabel="Move to recycle bin"
        tone="danger"
        busy={remove.isPending}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
