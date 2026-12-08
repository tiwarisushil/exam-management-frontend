import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  changeMarkingScheme,
  paperPayload,
  paperStateFromExam,
  sectionTotal,
  validatePaper,
} from '../src/features/exams/exam-form.js';

it('carries rules into finer modes and requires a choice before merging mixed rules', () => {
  const whole = paperStateFromExam({
    markingScheme: 'paper',
    marksPerQuestion: 4,
    negativeMarksPerQuestion: 1,
    sections: [{ title: 'A', questions: [{ questionId: 'a' }, { questionId: 'b' }] }],
  });
  const sections = changeMarkingScheme(whole, 'section');
  const questions = changeMarkingScheme(sections, 'question');
  assert.deepEqual(
    questions.sections[0].questions.map((q) => [q.marks, q.negativeMarks]),
    [
      ['4', '1'],
      ['4', '1'],
    ],
  );
  assert.equal(sectionTotal(questions, questions.sections[0]), 8);
  questions.sections[0].questions[0].marks = '2';
  const merged = changeMarkingScheme(questions, 'paper');
  assert.equal(merged.negativeMarksPerQuestion, '1');
  assert.equal(validatePaper(merged).marksPerQuestion, 'Required');
  assert.equal(changeMarkingScheme(questions, 'section').sections[0].marksPerQuestion, '');
  merged.marksPerQuestion = '3';
  assert.deepEqual(validatePaper(merged), {});
  assert.equal(sectionTotal(merged, merged.sections[0]), 6);
  const payload = paperPayload(merged);
  assert.equal(payload.marksPerQuestion, 3);
  assert.equal(payload.negativeMarksPerQuestion, 1);
  assert.deepEqual(payload.sections[0].questions, [{ questionId: 'a' }, { questionId: 'b' }]);
});
