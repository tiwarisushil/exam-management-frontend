import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';

import { platformApi } from '../../api/client.js';
import { FullPageState } from '../../components/FullPageState.jsx';
import { useToast } from '../../components/useToast.js';
import { isPlatform } from '../../config/organisation.js';
import { ExamDetailsForm } from '../../features/exams/ExamDetailsForm.jsx';
import { MarkingRulesFields } from '../../features/exams/MarkingRulesFields.jsx';
import {
  emptyMockExamForm,
  examPayloadFromForm,
  newSection,
  paperPayload,
  validateExamForm,
  validatePaper,
  subjectQuestionTotal,
} from '../../features/exams/exam-form.js';
import { useCreateMockExam, useMockCatalog } from '../../features/mock-exams/queries.js';
import { MockExamTopicPicker } from '../../features/mock-exams/MockExamTopicPicker.jsx';
import { MockGenerationOrganisationPicker } from '../../features/mock-exams/MockGenerationOrganisationPicker.jsx';
import { QuestionGenerationQuota } from '../../features/questions/QuestionGenerationQuota.jsx';
import {
  button,
  card,
  fieldError,
  fieldHint,
  linkQuiet,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  rowBetween,
  rowEnd,
} from '../../lib/ui.js';

export function MockExamCreatePage({ generation }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { teacher, subjects, classes, batches } = useMockCatalog();
  const create = useCreateMockExam();
  const [generateWithAi, setGenerateWithAi] = useState(false);
  const [topicSelections, setTopicSelections] = useState({});
  const [chargingOrganisation, setChargingOrganisation] = useState(null);
  const quota = useQuery({
    queryKey: ['organisation-generation-quota', chargingOrganisation?.slug],
    queryFn: async () =>
      (await platformApi.get(`/organisations/${chargingOrganisation.slug}/generation-quota`)).data,
    enabled: Boolean(generateWithAi && chargingOrganisation),
    refetchInterval: 30_000,
  });

  const [form, setForm] = useState(() => emptyMockExamForm({ forTeacher: teacher }));
  const [paper, setPaper] = useState(() => ({
    markingScheme: 'paper',
    marksPerQuestion: '1',
    negativeMarksPerQuestion: '0',
    sections: [newSection(0)],
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const markReviewed = generation?.markReviewed;
  const completedMock = generation?.job.data?.mockExamId;
  const savedQuestionCount = generation?.job.data?.questionIds?.length;
  const reviewed = generation?.request?.reviewed;
  const generating = Boolean(generation?.busy || generation?.blocked);
  const plannedCount = form.subjectIds.reduce((sum, id) => {
    const count = Number(form.subjectQuestionCounts[id]);
    return Number.isInteger(count) && count > 0 ? sum + count : sum;
  }, 0);
  const remaining = quota.data?.remaining;
  const subjectTotal = subjectQuestionTotal(form);
  const exceedsQuota = generateWithAi && remaining != null && plannedCount > remaining;
  const quotaMessage = exceedsQuota
    ? `This paper needs ${plannedCount} questions. ${chargingOrganisation.name} has ${remaining} left to generate this month.`
    : '';

  useEffect(() => {
    if (!completedMock || reviewed) return;
    markReviewed();
    toast.success(
      'Draft mock exam created',
      `${savedQuestionCount} questions saved to the Global Question Bank.`,
    );
    navigate(`/mock-exams/${completedMock}?tab=paper`, { replace: true });
  }, [completedMock, markReviewed, navigate, reviewed, savedQuestionCount, toast]);

  if (subjects.isPending) return <FullPageState loading title="Loading Subjects" />;

  async function submit(event) {
    event.preventDefault();
    if (creating) return;
    const initialPaper = paper;
    const found = { ...validateExamForm(form), ...validatePaper(initialPaper, subjectTotal) };
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('Fix the highlighted fields.');
      return;
    }

    try {
      const { sections, ...marking } = paperPayload(initialPaper);
      const payload = {
        ...examPayloadFromForm(form),
        initialPaper: {
          ...marking,
          sections: sections.map(({ questions: _questions, ...section }) => section),
        },
      };
      if (isPlatform && generateWithAi && generation?.availability?.enabled) {
        if (exceedsQuota) throw new Error(quotaMessage);
        const [classId] = form.classIds;
        const [boardId] = form.boardIds;
        if (!classId || !boardId)
          throw new Error('Choose a class and board for the generated paper.');
        const subjectTopics = form.subjectIds.map((subjectId) => ({
          subjectId,
          topicIds: (topicSelections[subjectId] ?? []).map(({ id }) => id),
        }));
        if (subjectTopics.some(({ topicIds }) => !topicIds.length)) {
          throw new Error('Choose at least one topic for each selected subject.');
        }
        await generation.start({
          mockExam: payload,
          classId,
          boardId,
          subjectTopics,
          ...(chargingOrganisation && { quotaOrganisationId: chargingOrganisation._id }),
        });
        setFormError(null);
        return;
      }
      const mockExam = await create.mutateAsync(payload);
      toast.success('Draft mock exam created', 'Next, choose the questions for its paper.');
      navigate(`/mock-exams/${mockExam.id}?tab=paper`, { replace: true });
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      setFormError(error.message);
    }
  }

  const creating = create.isPending || generating;
  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Create Mock Exam</h1>
          <p className={pageSubtitle}>
            {teacher
              ? 'Choose your assigned subjects and batches, then build the paper and publish it.'
              : 'Add the details, then build the paper for your draft.'}
          </p>
        </div>
      </header>

      <form className={card} onSubmit={submit} noValidate>
        <ExamDetailsForm
          form={form}
          setForm={(updater) => {
            setForm(updater);
            setFormError(null);
          }}
          errors={errors}
          subjects={subjects.data ?? []}
          classes={classes.data ?? []}
          batches={batches}
          readOnly={generating}
        />
        <MarkingRulesFields
          draft={paper}
          setDraft={setPaper}
          saving={creating}
          configureSections
          subjectTotal={subjectTotal}
        />
        {isPlatform && generation?.availability?.enabled && (
          <fieldset className="flex flex-col gap-4 border-t border-border pt-4" disabled={creating}>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={generateWithAi}
                onChange={(event) => {
                  setGenerateWithAi(event.target.checked);
                  setFormError(null);
                }}
              />
              Generate paper with AI
            </label>
            {generateWithAi && (
              <>
                <p className={fieldHint}>
                  Generates the complete paper using the selected topics and subject targets, up to
                  50 questions.{' '}
                  {generation.availability.diagramEnabled
                    ? 'Each paper includes an illustrated question, with additional diagrams where needed.'
                    : 'Diagram generation is unavailable, so the paper will use text-only questions.'}{' '}
                  All questions are saved to the Global Question Bank.
                  {(form.classIds.length > 1 || form.boardIds.length > 1) &&
                    ' Generation uses the first selected class and board.'}
                </p>
                <MockGenerationOrganisationPicker
                  value={chargingOrganisation}
                  onChange={(organisation) => {
                    setChargingOrganisation(organisation);
                    setFormError(null);
                  }}
                />
                {chargingOrganisation && quota.data && (
                  <QuestionGenerationQuota
                    className="max-w-xl border border-border bg-surface-muted/50 px-4 py-3"
                    plannedCount={generating ? undefined : plannedCount}
                    quota={quota.data}
                    showTitle
                  />
                )}
                {chargingOrganisation && !quota.data && quota.isPending && (
                  <p className={fieldHint} role="status">
                    Loading the organisation’s AI question balance…
                  </p>
                )}
                {chargingOrganisation && quota.isError && (
                  <p className={fieldError} role="status">
                    Could not refresh the organisation’s AI question balance.{' '}
                    <button
                      type="button"
                      className={linkQuiet}
                      onClick={() => void quota.refetch()}
                    >
                      Retry
                    </button>
                  </p>
                )}
                {exceedsQuota && (
                  <p className={fieldError} role="status">
                    {quotaMessage}
                  </p>
                )}
                <MockExamTopicPicker
                  subjects={(subjects.data ?? []).filter(({ id }) => form.subjectIds.includes(id))}
                  selections={topicSelections}
                  disabled={creating}
                  onChange={(subjectId, selected) => {
                    setTopicSelections((current) => ({ ...current, [subjectId]: selected }));
                    setFormError(null);
                  }}
                />
              </>
            )}
          </fieldset>
        )}

        <div className={rowBetween}>
          {formError ? (
            <p className={fieldError} role="alert">
              {formError}
            </p>
          ) : (
            <span />
          )}
          <div className={rowEnd}>
            <Link to="/mock-exams" className={button('secondary')}>
              Cancel
            </Link>
            <button
              type="submit"
              className={button('primary')}
              disabled={creating || exceedsQuota || (teacher && !batches.data?.length)}
            >
              {generating
                ? 'Generating…'
                : create.isPending
                  ? 'Creating…'
                  : generateWithAi
                    ? 'Generate and create draft'
                    : 'Create and build paper'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
