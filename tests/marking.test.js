import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  allocateSectionSlots,
  changeMarkingScheme,
  paperPayload,
  paperStateFromExam,
  replaceSectionQuestions,
  sectionTotal,
  validatePaper,
} from '../src/features/exams/exam-form.js';

it('distributes a draw in proportion to open section slots without exceeding them', () => {
  const sections = [
    { questionLimit: '4', questions: [{}, {}] },
    { questionLimit: '6', questions: [{}] },
    { questionLimit: '1', questions: [{}] },
    { questionLimit: '2', questions: [{}] },
  ];

  assert.deepEqual(allocateSectionSlots(sections, 6), [1, 4, 0, 1]);
  assert.deepEqual(allocateSectionSlots(sections, 8), [2, 5, 0, 1]);
  assert.equal(allocateSectionSlots(sections, 9), null);
  assert.deepEqual(allocateSectionSlots(sections.slice(2), 1), [0, 1]);
  const equal = Array.from({ length: 3 }, () => ({ questionLimit: '1', questions: [] }));
  assert.deepEqual(allocateSectionSlots(equal, 2), [1, 1, 0]);
});

it('carries rules into finer modes and requires a choice before merging mixed rules', () => {
  const whole = paperStateFromExam({
    markingScheme: 'paper',
    marksPerQuestion: 4,
    negativeMarksPerQuestion: 1,
    sections: [
      { title: 'A', questionLimit: 2, questions: [{ questionId: 'a' }, { questionId: 'b' }] },
    ],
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

it('requires section limits and checks their sum against the subject total', () => {
  const paper = paperStateFromExam({
    markingScheme: 'paper',
    sections: [
      { title: 'A', questionLimit: 12, questions: [] },
      { title: 'B', questions: [] },
    ],
  });
  assert.equal(validatePaper(paper, 22)['sections.1.questionLimit'], 'Enter a question limit');
  paper.sections[1].questionLimit = '11';
  assert.ok(validatePaper(paper, 22).sectionQuestionLimits);
  paper.sections[1].questionLimit = '10';
  assert.deepEqual(validatePaper(paper, 22), {});
});

it('replaces only matching local subject slots and keeps the section order and marks', () => {
  const entries = [
    { questionId: 'global', source: 'global', question: { subjectId: 'cs' } },
    { questionId: 'math', question: { subjectId: 'math' } },
    { questionId: 'cs-a', question: { subjectId: { id: 'cs' } }, marks: '4', negativeMarks: '1' },
    { questionId: 'cs-b', question: { subjectId: 'cs' } },
    { questionId: 'cs-c', question: { subjectId: 'cs' } },
  ];
  const first = { id: 'replacement-a', subjectId: 'cs' };
  const second = { id: 'replacement-b', subjectId: 'cs' };
  const updated = replaceSectionQuestions(entries, [first, second]);

  assert.deepEqual(
    updated.map(({ questionId }) => questionId),
    ['global', 'math', 'replacement-a', 'replacement-b', 'cs-c'],
  );
  assert.equal(updated[2].marks, '4');
  assert.equal(updated[2].negativeMarks, '1');
  assert.equal(updated[2].question, first);
  assert.equal(entries[2].questionId, 'cs-a');
});
