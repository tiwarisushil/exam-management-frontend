import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { FullPageState } from '../../components/FullPageState.jsx';
import { useToast } from '../../components/Toast.jsx';
import { useClassCatalog, useSubjectCatalog } from '../../features/admin/queries.js';
import { ExamDetailsForm } from '../../features/exams/ExamDetailsForm.jsx';
import {
  emptyMockExamForm,
  examPayloadFromForm,
  validateExamForm,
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
  const subjects = useSubjectCatalog();
  const classes = useClassCatalog();
  const create = useCreateMockExam();

  const [form, setForm] = useState(emptyMockExamForm);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);

  if (subjects.isPending) return <FullPageState loading title="Loading subjects" />;

  async function submit(event) {
    event.preventDefault();
    const found = validateExamForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('Fix the highlighted fields.');
      return;
    }

    try {
      const mockExam = await create.mutateAsync(examPayloadFromForm(form));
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
          <p className={pageSubtitle}>
            Step 1 of 2: details. Then build the paper from the question bank and publish.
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
