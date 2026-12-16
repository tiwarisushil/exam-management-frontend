import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  emptyExamForm,
  emptyMockExamForm,
  examFormFromExam,
  examPayloadFromForm,
  validateExamForm,
} from '../src/features/exams/exam-form.js';

it('requires a batch for a teacher mock and keeps it separate from class filters', () => {
  const form = {
    ...emptyMockExamForm({ forTeacher: true }),
    title: 'Arithmetic practice',
    subjectIds: ['math'],
    subjectQuestionCounts: { math: '1' },
    classIds: ['VIII'],
  };
  assert.ok(validateExamForm(form).batches);
  form.batches = Array.from({ length: 101 }, (_, i) => String(i));
  assert.ok(validateExamForm(form).batches);
  form.batches = ['Morning', 'Evening'];
  assert.deepEqual(validateExamForm(form), {});
  const payload = examPayloadFromForm(form);
  assert.deepEqual(payload.batches, ['Morning', 'Evening']);
  assert.deepEqual(payload.classIds, ['VIII']);
});

it('loads saved batches for teacher edits and requires a selection for older drafts', () => {
  const exam = { title: 'Arithmetic', subjectIds: ['math'], durationMinutes: 30 };
  const teacher = { scheduled: false, forTeacher: true };
  assert.ok(validateExamForm(examFormFromExam(exam, teacher)).batches);
  exam.organisationAudience = { batches: ['Morning'], classIds: [] };
  const form = examFormFromExam(exam, teacher);
  assert.deepEqual(form.batches, ['Morning']);
  assert.deepEqual(examPayloadFromForm(form).batches, ['Morning']);
  const admin = examFormFromExam(exam, { scheduled: false });
  assert.equal('batches' in examPayloadFromForm(admin), false);
});

it('leaves audience selection out of staff mock and scheduled exam details', () => {
  for (const form of [emptyExamForm(), emptyMockExamForm()]) {
    assert.equal(validateExamForm(form).batches, undefined);
    assert.equal('batches' in examPayloadFromForm(form), false);
  }
});
