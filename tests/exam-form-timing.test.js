import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  emptyExamForm,
  emptyMockExamForm,
  examFormFromExam,
  examPayloadFromForm,
  updateExamWindow,
  validateExamForm,
} from '../src/features/exams/exam-form.js';

test('mock forms need only an attempt duration and discard legacy scheduling data', () => {
  const mock = {
    ...emptyMockExamForm(),
    title: 'Practice paper',
    subjectIds: ['math'],
    subjectQuestionCounts: { math: '5' },
    durationMinutes: '150',
  };
  assert.deepEqual(validateExamForm(mock), {});
  const expected = examPayloadFromForm(mock);
  assert.equal(expected.durationMinutes, 150);
  assert.deepEqual(expected.subjectQuestionTargets, [{ subjectId: 'math', count: 5 }]);
  assert.ok(!('scheduleStart' in expected) && !('scheduleEnd' in expected));
  assert.ok(!('graceSeconds' in expected.settings));

  const editing = examFormFromExam(
    {
      ...expected,
      scheduleStart: '2026-01-01T10:00:00Z',
      scheduleEnd: '2026-01-01T10:05:00Z',
      settings: { ...expected.settings, graceSeconds: 60 },
    },
    { scheduled: false },
  );
  assert.deepEqual(examPayloadFromForm(editing), expected);
  assert.ok(validateExamForm({ ...editing, durationMinutes: '0' }).durationMinutes);
});

test('scheduled exams still validate and send the window and grace period', () => {
  const now = new Date(2026, 0, 1);
  const exam = {
    ...emptyExamForm(now),
    title: 'Scheduled exam',
    subjectIds: ['math'],
    subjectQuestionCounts: { math: '5' },
  };
  assert.deepEqual(validateExamForm(exam, { now }), {});
  assert.equal(exam.durationMinutes, '120');
  assert.ok(validateExamForm({ ...exam, durationMinutes: '150' }, { now }).durationMinutes);
  const payload = examPayloadFromForm(exam);
  assert.ok(payload.scheduleStart && payload.scheduleEnd);
  assert.equal(payload.settings.graceSeconds, 60);
});

test('scheduled duration follows changes to either end of the exam window', () => {
  const now = new Date(2026, 0, 1);
  const exam = {
    ...emptyExamForm(now),
    title: 'Scheduled exam',
    subjectIds: ['math'],
    subjectQuestionCounts: { math: '5' },
  };
  const window = updateExamWindow(exam, {
    scheduleStart: '2026-01-02T23:30',
    scheduleEnd: '2026-01-03T01:15',
  });
  assert.equal(examPayloadFromForm(window).durationMinutes, 105);
  const earlierStart = updateExamWindow(window, { scheduleStart: '2026-01-02T23:00' });
  assert.equal(earlierStart.durationMinutes, '135');
  const laterEnd = updateExamWindow(earlierStart, { scheduleEnd: '2026-01-03T02:00' });
  assert.equal(laterEnd.durationMinutes, '180');

  const shorter = { ...laterEnd, durationMinutes: '90' };
  assert.deepEqual(validateExamForm(shorter, { now }), {});
  assert.equal(examFormFromExam(examPayloadFromForm(shorter)).durationMinutes, '90');
  assert.equal(updateExamWindow(laterEnd, { scheduleEnd: '' }).durationMinutes, '');
  assert.equal(updateExamWindow(laterEnd, { scheduleEnd: '2026-01-02T22:00' }).durationMinutes, '');
  assert.equal(
    updateExamWindow(laterEnd, { scheduleEnd: '2026-01-03T15:00' }).durationMinutes,
    '600',
  );
});
