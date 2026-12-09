import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { FullPageState } from '../../components/FullPageState.jsx';
import { useToast } from '../../components/useToast.js';
import { useClassCatalog, useSubjectCatalog } from '../../features/admin/queries.js';
import { ExamDetailsForm } from '../../features/exams/ExamDetailsForm.jsx';
import {
  emptyExamForm,
  examPayloadFromForm,
  validateExamForm,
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
      const exam = await create.mutateAsync(examPayloadFromForm(form));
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
          <h1 className={pageTitle}>Create exam</h1>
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
