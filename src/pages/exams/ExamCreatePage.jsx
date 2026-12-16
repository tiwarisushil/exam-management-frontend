import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { FullPageState } from '../../components/FullPageState.jsx';
import { useToast } from '../../components/useToast.js';
import { useClassCatalog, useSubjectCatalog } from '../../features/admin/queries.js';
import { ExamDetailsForm } from '../../features/exams/ExamDetailsForm.jsx';
import { MarkingRulesFields } from '../../features/exams/MarkingRulesFields.jsx';
import {
  newSection,
  emptyExamForm,
  examPayloadFromForm,
  validatePaper,
  validateExamForm,
  subjectQuestionTotal,
} from '../../features/exams/exam-form.js';
import { useCreateExam } from '../../features/exams/queries.js';
import {
  button,
  card,
  fieldError,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  rowBetween,
  rowEnd,
} from '../../lib/ui.js';

export function ExamCreatePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const subjects = useSubjectCatalog();
  const classes = useClassCatalog();
  const create = useCreateExam();

  const [form, setForm] = useState(emptyExamForm);
  const [paper, setPaper] = useState(() => ({
    markingScheme: 'section',
    marksPerQuestion: '1',
    negativeMarksPerQuestion: '0',
    sections: [newSection(0)],
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const subjectTotal = subjectQuestionTotal(form);

  if (subjects.isPending) return <FullPageState loading title="Loading Subjects" />;

  async function submit(event) {
    event.preventDefault();
    const found = validateExamForm(form);
    const markingErrors = validatePaper(paper, subjectTotal);
    setErrors(found);
    if (Object.keys(found).length > 0 || Object.keys(markingErrors).length > 0) {
      setFormError('Fix the highlighted fields.');
      return;
    }

    try {
      const exam = await create.mutateAsync(
        examPayloadFromForm({
          ...form,
          markingScheme: paper.markingScheme,
          marksPerQuestion: paper.marksPerQuestion,
          negativeMarksPerQuestion: paper.negativeMarksPerQuestion,
          markingSections: paper.sections,
        }),
      );
      toast.success('Draft exam created', 'Next, choose the questions for its paper.');
      navigate(`/exams/${exam.id}?tab=paper`, { replace: true });
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      setFormError(error.message);
    }
  }

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Create Exam</h1>
          <p className={pageSubtitle}>
            Step 1 of 3: details. Then build the paper and assign students before publishing.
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
        />

        <MarkingRulesFields
          draft={paper}
          setDraft={setPaper}
          saving={create.isPending}
          dirty
          showActions={false}
          configureSections
          subjectTotal={subjectTotal}
        />

        <div className={rowBetween}>
          {formError ? (
            <p className={fieldError} role="alert">
              {formError}
            </p>
          ) : (
            <span />
          )}
          <div className={rowEnd}>
            <Link to="/exams" className={button('secondary')}>
              Cancel
            </Link>
            <button type="submit" className={button('primary')} disabled={create.isPending}>
              {create.isPending ? 'Creating…' : 'Create and build paper'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
