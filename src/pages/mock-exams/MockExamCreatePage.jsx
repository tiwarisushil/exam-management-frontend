import { useAuth } from '../../auth/useAuth.js';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { FullPageState } from '../../components/FullPageState.jsx';
import { useToast } from '../../components/useToast.js';
import { useClassCatalog, useSubjectCatalog } from '../../features/admin/queries.js';
import { ExamDetailsForm } from '../../features/exams/ExamDetailsForm.jsx';
import { MarkingRulesFields } from '../../features/exams/MarkingRulesFields.jsx';
import {
  emptyMockExamForm,
  examPayloadFromForm,
  newSection,
  paperPayload,
  validateExamForm,
  validatePaper,
} from '../../features/exams/exam-form.js';
import { useCreateMockExam } from '../../features/mock-exams/queries.js';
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

export function MockExamCreatePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user: author } = useAuth();
  const subjects = useSubjectCatalog({ assignedOnly: author.role === 'teacher' });
  const classes = useClassCatalog();
  const create = useCreateMockExam();

  const [form, setForm] = useState(emptyMockExamForm);
  const [paper, setPaper] = useState(() => ({
    markingScheme: 'paper',
    marksPerQuestion: '1',
    negativeMarksPerQuestion: '0',
    sections: [newSection(0)],
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);

  if (subjects.isPending) return <FullPageState loading title="Loading subjects" />;

  async function submit(event) {
    event.preventDefault();
    const initialPaper =
      paper.markingScheme === 'paper' ? { ...paper, sections: [newSection(0)] } : paper;
    const found = { ...validateExamForm(form), ...validatePaper(initialPaper) };
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('Fix the highlighted fields.');
      return;
    }

    try {
      const { sections, ...marking } = paperPayload(initialPaper);
      const mockExam = await create.mutateAsync({
        ...examPayloadFromForm(form),
        initialPaper: {
          ...marking,
          sections: sections.map(({ questions: _questions, ...section }) => section),
        },
      });
      toast.success('Draft mock exam created', 'Next, choose the questions for its paper.');
      navigate(`/mock-exams/${mockExam.id}?tab=paper`, { replace: true });
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      setFormError(error.message);
    }
  }

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Create mock exam</h1>
          <p className={pageSubtitle}>Add the details, then choose questions for your draft.</p>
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
        <MarkingRulesFields draft={paper} setDraft={setPaper} saving={create.isPending} />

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
            <button type="submit" className={button('primary')} disabled={create.isPending}>
              {create.isPending ? 'Creating…' : 'Create and build paper'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
