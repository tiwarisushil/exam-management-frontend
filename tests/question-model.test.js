import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  QUESTION_TYPES,
  emptyForm,
  formFromQuestion,
  parseTags,
  payloadFromForm,
  validateForm,
} from '../src/features/questions/question-model.js';
import { ApiError } from '../src/api/client-core.js';
import { mapSaveError } from '../src/features/questions/server-errors.js';

const SUBJECT = '64b7f1a2c3d4e5f6a7b8c9d0';
const BOARD = '64b7f1a2c3d4e5f6a7b8c9d1';
const CLASS = '64b7f1a2c3d4e5f6a7b8c9d2';
const TOPIC = '64b7f1a2c3d4e5f6a7b8c9d3';

function mcqForm(overrides = {}) {
  const form = emptyForm({ type: QUESTION_TYPES.MCQ_SINGLE, subjectId: SUBJECT });
  form.boardIds = [BOARD];
  form.classIds = [CLASS];
  form.topicIds = [TOPIC];
  form.difficulty = 'medium';
  form.stem = 'Which pigment drives photosynthesis?';
  form.options = [
    { uid: '1', text: 'Chlorophyll', image: null, correct: true },
    { uid: '2', text: 'Carotene', image: null, correct: false },
    { uid: '3', text: 'Xanthophyll', image: null, correct: false },
  ];
  return { ...form, ...overrides };
}

describe('payloadFromForm', () => {
  it('builds a single-choice payload with letter keys', () => {
    const payload = payloadFromForm(mcqForm({ tags: 'Biology, plants, biology' }));

    assert.deepEqual(payload, {
      type: 'mcq_single',
      subjectId: SUBJECT,
      classIds: [CLASS],
      boardIds: [BOARD],
      topicIds: [TOPIC],
      stem: 'Which pigment drives photosynthesis?',
      media: [],
      optionsInImage: false,
      options: [
        { key: 'a', text: 'Chlorophyll' },
        { key: 'b', text: 'Carotene' },
        { key: 'c', text: 'Xanthophyll' },
      ],
      correctAnswer: 'a',
      difficulty: 'medium',
      tags: ['biology', 'plants'],
    });
  });

  it('builds a multiple-choice answer as an array of keys', () => {
    const form = mcqForm({ type: QUESTION_TYPES.MCQ_MULTI });
    form.options[2].correct = true;

    assert.deepEqual(payloadFromForm(form).correctAnswer, ['a', 'c']);
  });

  it('adds the fixed true/false options only when creating', () => {
    const form = emptyForm({ type: QUESTION_TYPES.TRUE_FALSE, subjectId: SUBJECT });
    form.stem = 'Water boils at 100 °C at sea level.';
    form.trueFalseAnswer = true;

    const created = payloadFromForm(form, { mode: 'create' });
    assert.deepEqual(created.options, [
      { key: 'true', text: 'True' },
      { key: 'false', text: 'False' },
    ]);
    assert.equal(created.correctAnswer, true);

    const edited = payloadFromForm(form, { mode: 'edit' });
    assert.equal(edited.options, undefined);
    assert.equal(edited.type, undefined, 'type is immutable on the server');
    assert.equal(edited.subjectId, undefined, 'subject is immutable on the server');
  });

  it('normalizes fill-in-the-blank answers like the server does', () => {
    const form = emptyForm({ type: QUESTION_TYPES.FILL_BLANK, subjectId: SUBJECT });
    form.stem = 'Plants make food by ____.';
    form.blanks = [
      { uid: '1', value: '  Photosynthesis ' },
      { uid: '2', value: 'photosynthesis' },
      { uid: '3', value: '' },
    ];

    const payload = payloadFromForm(form);
    assert.deepEqual(payload.correctAnswer, ['photosynthesis']);
    assert.equal(payload.options, undefined);
  });
});

describe('validateForm', () => {
  it('accepts a complete question', () => {
    assert.deepEqual(validateForm(mcqForm()), {});
  });

  it('requires subject, text and exactly one correct option for single choice', () => {
    const form = mcqForm({ subjectId: '', stem: '  ' });
    form.options[1].correct = true;

    const errors = validateForm(form);
    assert.ok(errors.subjectId);
    assert.ok(errors.stem);
    assert.match(errors.correctAnswer, /one correct/i);
  });

  it('rejects marking every option correct on multiple choice', () => {
    const form = mcqForm({ type: QUESTION_TYPES.MCQ_MULTI });
    for (const option of form.options) option.correct = true;

    assert.match(validateForm(form).correctAnswer, /incorrect/i);
  });

  it('rejects an option with neither text nor image', () => {
    const form = mcqForm();
    form.options[1].text = '<p><br></p>';

    assert.ok(validateForm(form).options);
  });

  it('accepts an image-only question and image-only options', () => {
    const image = {
      uid: 'm1',
      url: 'https://ik.imagekit.io/x/a.png',
      fileId: 'a',
      alt: 'Triangle ABC',
    };
    const form = mcqForm({ stem: '', media: [image] });
    form.options[1] = { ...form.options[1], text: '', image };

    assert.deepEqual(validateForm(form), {});
    const payload = payloadFromForm(form);
    assert.deepEqual(payload.media, [{ url: image.url, fileId: 'a', alt: 'Triangle ABC' }]);
    assert.deepEqual(payload.options[1], {
      key: 'b',
      text: '',
      image: { url: image.url, fileId: 'a', alt: 'Triangle ABC' },
    });
    assert.equal(payload.marks, undefined, 'marks are set on the exam paper');
  });

  it('sanitizes rich text and measures length on visible text', () => {
    const form = mcqForm({
      stem: '<p onclick="x()">Balance <b>H<sub>2</sub>O</b></p><script>alert(1)</script>',
    });
    assert.equal(payloadFromForm(form).stem, '<p>Balance <b>H<sub>2</sub>O</b></p>');
  });

  it('requires a true/false answer and at least one accepted blank', () => {
    const tf = emptyForm({ type: QUESTION_TYPES.TRUE_FALSE, subjectId: SUBJECT });
    tf.stem = 'Statement';
    assert.ok(validateForm(tf).correctAnswer);

    const blank = emptyForm({ type: QUESTION_TYPES.FILL_BLANK, subjectId: SUBJECT });
    blank.stem = 'Fill ____';
    assert.ok(validateForm(blank).correctAnswer);
  });
});

describe('formFromQuestion', () => {
  it('round-trips a stored question back into an equivalent payload', () => {
    const stored = {
      id: 'q1',
      type: 'mcq_multi',
      subjectId: { id: SUBJECT, code: 'MATH', name: 'Mathematics' },
      stem: 'Which are prime?',
      options: [
        { key: 'a', text: '2' },
        { key: 'b', text: '3' },
        { key: 'c', text: '4' },
      ],
      correctAnswer: ['a', 'b'],
      marks: 2,
      negativeMarks: 0.5,
      difficulty: 'hard',
      tags: ['primes'],
      isActive: true,
    };

    const form = formFromQuestion(stored);
    assert.equal(form.subjectId, SUBJECT);
    assert.equal(form.answerVisible, true);

    const payload = payloadFromForm(form, { mode: 'edit' });
    assert.deepEqual(payload.correctAnswer, ['a', 'b']);
    assert.equal(payload.difficulty, 'hard');
    assert.deepEqual(payload.tags, ['primes']);
  });

  it('marks the answer as hidden when the server withheld the key', () => {
    const form = formFromQuestion({
      id: 'q2',
      type: 'mcq_single',
      subjectId: SUBJECT,
      stem: 'Hidden key',
      options: [
        { key: 'a', text: 'One' },
        { key: 'b', text: 'Two' },
      ],
      marks: 1,
    });

    assert.equal(form.answerVisible, false);
    assert.ok(form.options.every((option) => !option.correct));
  });
});

describe('parseTags', () => {
  it('trims, lower-cases and dedupes', () => {
    assert.deepEqual(parseTags(' Algebra, , linear EQUATIONS,algebra '), [
      'algebra',
      'linear equations',
    ]);
  });
});

describe('mapSaveError', () => {
  it('collapses nested paths onto editor sections', () => {
    const error = new ApiError({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: [{ field: 'body.options.2.text', message: 'Required' }],
    });

    assert.deepEqual(mapSaveError(error).fieldErrors, { options: 'Required' });
  });

  it('points subject scope failures at the subject field', () => {
    const error = new ApiError({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Subject is not assigned to this teacher',
      details: { subjectId: SUBJECT },
    });

    assert.match(mapSaveError(error).fieldErrors.subjectId, /not assigned/);
  });
});
