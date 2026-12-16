/**
 * Mapping between the backend question shape and the editor's form state.
 * Client-side checks mirror backend/src/modules/questions/question.rules.js so
 * mistakes are caught before a round trip; the server remains the authority.
 *
 * A question and each option is text, an image, or both. Marks are not part of
 * a bank question: they are set on the exam paper (section-wise or question-wise).
 * Text is rich HTML from RichTextEditor; limits and emptiness use its plain text.
 */

import { sanitizeRichText, toPlainText } from '../../lib/rich-text.js';

export const QUESTION_TYPES = Object.freeze({
  TRUE_FALSE: 'true_false',
  MCQ_SINGLE: 'mcq_single',
  MCQ_MULTI: 'mcq_multi',
  FILL_BLANK: 'fill_blank',
});

export const TYPE_META = Object.freeze({
  [QUESTION_TYPES.MCQ_SINGLE]: {
    label: 'Single choice',
    hint: 'One correct option',
    tone: 'blue',
  },
  [QUESTION_TYPES.MCQ_MULTI]: {
    label: 'Multiple choice',
    hint: 'Several correct options',
    tone: 'violet',
  },
  [QUESTION_TYPES.TRUE_FALSE]: {
    label: 'True / False',
    hint: 'A statement to judge',
    tone: 'amber',
  },
  [QUESTION_TYPES.FILL_BLANK]: {
    label: 'Fill in the blank',
    hint: 'Typed answer, matched case-insensitively',
    tone: 'green',
  },
});

export const TYPE_ORDER = [
  QUESTION_TYPES.MCQ_SINGLE,
  QUESTION_TYPES.MCQ_MULTI,
  QUESTION_TYPES.TRUE_FALSE,
  QUESTION_TYPES.FILL_BLANK,
];

export const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const LIMITS = Object.freeze({
  stem: 4000,
  optionText: 1000,
  explanation: 4000,
  minOptions: 2,
  maxOptions: 8,
  maxBlanks: 10,
  blankLength: 200,
  maxTags: 20,
  tagLength: 40,
  maxStemImages: 4,
  altLength: 300,
});

let uidCounter = 0;
const uid = () => `f${(uidCounter += 1)}`;

const optionKey = (index) => String.fromCharCode(97 + index); // a, b, c, ...

function explanationHtml(explanation) {
  if (explanation?.html !== undefined) return sanitizeRichText(explanation.html).html;
  return (explanation?.text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/\r\n?|\n/g, '<br>');
}

export function isChoiceType(type) {
  return type === QUESTION_TYPES.MCQ_SINGLE || type === QUESTION_TYPES.MCQ_MULTI;
}

export function emptyForm({ type = QUESTION_TYPES.MCQ_SINGLE, subjectId = '' } = {}) {
  return {
    type: TYPE_META[type] ? type : QUESTION_TYPES.MCQ_SINGLE,
    subjectId,
    classIds: [],
    boardIds: [],
    topicIds: [],
    stem: '',
    media: [],
    explanation: { html: '', media: [] },
    optionsInImage: false,
    imageOptionCount: 4,
    imageAnswer: '',
    options: [newOption(), newOption(), newOption(), newOption()],
    trueFalseAnswer: null,
    blanks: [newBlank()],
    difficulty: '',
    tags: '',
    isActive: true,
  };
}

/** Builds editor state from a question returned by GET /questions/{id}. */
export function formFromQuestion(question) {
  const base = emptyForm({ type: question.type, subjectId: refId(question.subjectId) });
  const answer = question.correctAnswer;
  const hasAnswer = answer !== undefined && answer !== null;

  const form = {
    ...base,
    classIds: (question.classIds ?? []).map(refId).filter(Boolean),
    boardIds: (question.boardIds ?? []).map(refId).filter(Boolean),
    primaryTopicId: refId(question.primaryTopicId),
    primarySubtopicId: refId(question.primarySubtopicId),
    topicIds: (question.topicIds ?? []).map(refId).filter(Boolean),
    stem: question.stem ?? '',
    media: (question.media ?? []).map(toMediaState),
    explanation: {
      html: explanationHtml(question.explanation),
      media: (question.explanation?.media ?? []).map(toMediaState),
    },
    optionsInImage: question.optionsInImage === true,
    imageOptionCount: question.optionsInImage ? question.options.length : base.imageOptionCount,
    imageAnswer: question.optionsInImage && hasAnswer ? answer : '',
    difficulty: question.difficulty ?? 'medium',
    tags: (question.tags ?? []).join(', '),
    isActive: question.isActive !== false,
    answerVisible: hasAnswer,
  };

  if (isChoiceType(question.type)) {
    const correct = new Set(Array.isArray(answer) ? answer : [answer]);
    form.options = (question.options ?? []).map((option) => ({
      uid: uid(),
      text: option.text ?? '',
      image: option.image ? toMediaState(option.image) : null,
      correct: hasAnswer && correct.has(option.key),
    }));
  }

  if (question.type === QUESTION_TYPES.TRUE_FALSE) {
    form.trueFalseAnswer = typeof answer === 'boolean' ? answer : null;
  }

  if (question.type === QUESTION_TYPES.FILL_BLANK) {
    form.blanks = hasAnswer ? answer.map((value) => ({ uid: uid(), value })) : [newBlank()];
  }

  return form;
}

export function newOption() {
  return { uid: uid(), text: '', image: null, correct: false };
}

export function newBlank() {
  return { uid: uid(), value: '' };
}

/** Editor copy of an uploaded image; `uid` keys React lists. */
export function toMediaState(item) {
  return {
    uid: uid(),
    url: item.url,
    fileId: item.fileId,
    filePath: item.filePath,
    width: item.width,
    height: item.height,
    alt: item.alt ?? '',
  };
}

/** Splits "Algebra, linear equations,  algebra" into ["algebra", "linear equations"]. */
export function parseTags(raw) {
  const seen = new Set();
  for (const part of String(raw ?? '').split(',')) {
    const tag = part.trim().toLowerCase();
    if (tag) seen.add(tag);
  }
  return [...seen];
}

const optionHasContent = (option) => Boolean(toPlainText(option.text) || option.image);

/**
 * Returns `{ field: message }` using the backend's field names, so server and
 * client errors render in the same places.
 */
export function validateForm(form) {
  const errors = {};

  if (!form.subjectId) errors.subjectId = 'Choose a subject';
  if (!form.topicIds.length) errors.topicIds = 'Choose at least one topic';
  if (!form.boardIds.length) errors.boardIds = 'Choose at least one board';
  if (!form.classIds.length) errors.classIds = 'Choose at least one class';
  if (!DIFFICULTIES.includes(form.difficulty)) errors.difficulty = 'Choose a difficulty';
  if (toPlainText(form.explanation.html).length > LIMITS.explanation) {
    errors.explanation = `Keep the explanation under ${LIMITS.explanation} characters`;
  } else if (form.explanation.media.some((item) => item.alt.length > LIMITS.altLength)) {
    errors.explanation = `Keep the image description under ${LIMITS.altLength} characters`;
  }

  const stem = toPlainText(form.stem);
  if (form.optionsInImage) {
    if (form.media.length !== 1) errors.media = 'Add one image with the question and options';
    if (!form.imageAnswer) errors.correctAnswer = 'Choose the correct letter';
  } else if (!stem && form.media.length === 0) {
    errors.stem = 'Write the question, add an image, or both';
  } else if (stem.length > LIMITS.stem) {
    errors.stem = `Keep it under ${LIMITS.stem} characters`;
  }

  if (form.media.length > LIMITS.maxStemImages) {
    errors.media = `Use at most ${LIMITS.maxStemImages} images`;
  } else if (form.media.some((item) => item.alt.length > LIMITS.altLength)) {
    errors.media = `Keep image descriptions under ${LIMITS.altLength} characters`;
  }

  if (isChoiceType(form.type) && !form.optionsInImage) {
    const correctCount = form.options.filter((option) => option.correct).length;

    if (form.options.some((option) => !optionHasContent(option))) {
      errors.options = 'Give every option text, an image, or both, or remove the empty ones';
    } else if (form.options.length < LIMITS.minOptions) {
      errors.options = `Add at least ${LIMITS.minOptions} options`;
    } else if (form.options.length > LIMITS.maxOptions) {
      errors.options = `Use at most ${LIMITS.maxOptions} options`;
    } else if (form.options.some((option) => toPlainText(option.text).length > LIMITS.optionText)) {
      errors.options = `Keep each option under ${LIMITS.optionText} characters`;
    }

    if (form.type === QUESTION_TYPES.MCQ_SINGLE && correctCount !== 1) {
      errors.correctAnswer = 'Mark the one correct option';
    }
    if (form.type === QUESTION_TYPES.MCQ_MULTI) {
      if (correctCount === 0) errors.correctAnswer = 'Mark at least one correct option';
      else if (correctCount === form.options.length) {
        errors.correctAnswer = 'Leave at least one option incorrect';
      }
    }
  }

  if (form.type === QUESTION_TYPES.TRUE_FALSE && typeof form.trueFalseAnswer !== 'boolean') {
    errors.correctAnswer = 'Choose whether the statement is true or false';
  }

  if (form.type === QUESTION_TYPES.FILL_BLANK) {
    const accepted = normalizedBlanks(form.blanks);
    if (accepted.length === 0) errors.correctAnswer = 'Add at least one accepted answer';
    else if (accepted.length > LIMITS.maxBlanks) {
      errors.correctAnswer = `Use at most ${LIMITS.maxBlanks} accepted answers`;
    } else if (accepted.some((value) => value.length > LIMITS.blankLength)) {
      errors.correctAnswer = `Keep each answer under ${LIMITS.blankLength} characters`;
    }
  }

  const tags = parseTags(form.tags);
  if (tags.length > LIMITS.maxTags) errors.tags = `Use at most ${LIMITS.maxTags} tags`;
  else if (tags.some((tag) => tag.length > LIMITS.tagLength)) {
    errors.tags = `Keep each tag under ${LIMITS.tagLength} characters`;
  }

  return errors;
}

function mediaPayload(item) {
  const alt = item.alt?.trim();
  return {
    url: item.url,
    fileId: item.fileId,
    ...(item.filePath ? { filePath: item.filePath } : {}),
    ...(item.width ? { width: item.width } : {}),
    ...(item.height ? { height: item.height } : {}),
    ...(alt ? { alt } : {}),
  };
}

/**
 * Builds the request body. `type` and `subjectId` are immutable on the server,
 * so they are sent only when creating.
 */
export function payloadFromForm(form, { mode = 'create' } = {}) {
  const payload = {
    classIds: form.classIds ?? [],
    boardIds: form.boardIds ?? [],
    ...(form.primaryTopicId && {
      primaryTopicId: form.primaryTopicId,
      primarySubtopicId: form.primarySubtopicId || null,
    }),
    topicIds: form.topicIds ?? [],
    stem: form.optionsInImage ? '' : sanitizeRichText(form.stem).html,
    media: form.media.map(mediaPayload),
    difficulty: form.difficulty,
    tags: parseTags(form.tags),
  };

  if (mode === 'create') {
    payload.type = form.type;
    payload.subjectId = form.subjectId;
  }
  const { html, text } = sanitizeRichText(form.explanation.html);
  if (text || form.explanation.media.length) {
    payload.explanation = {
      ...(text ? { html } : {}),
      media: form.explanation.media.map(mediaPayload),
    };
  } else if (mode === 'edit') {
    payload.explanation = null;
  }

  if (form.type === QUESTION_TYPES.MCQ_SINGLE) payload.optionsInImage = form.optionsInImage;

  if (form.optionsInImage) {
    payload.options = Array.from({ length: form.imageOptionCount }, (_, index) => {
      const key = optionKey(index);
      return { key, text: `Option ${key.toUpperCase()}` };
    });
    payload.correctAnswer = form.imageAnswer;
  } else if (isChoiceType(form.type)) {
    payload.options = form.options.map((option, index) => ({
      key: optionKey(index),
      text: sanitizeRichText(option.text, { inline: true }).html,
      ...(option.image ? { image: mediaPayload(option.image) } : {}),
    }));

    const correctKeys = form.options
      .map((option, index) => (option.correct ? optionKey(index) : null))
      .filter(Boolean);

    payload.correctAnswer = form.type === QUESTION_TYPES.MCQ_SINGLE ? correctKeys[0] : correctKeys;
  }

  if (form.type === QUESTION_TYPES.TRUE_FALSE) {
    if (mode === 'create') {
      payload.options = [
        { key: 'true', text: 'True' },
        { key: 'false', text: 'False' },
      ];
    }
    payload.correctAnswer = form.trueFalseAnswer;
  }

  if (form.type === QUESTION_TYPES.FILL_BLANK) {
    payload.correctAnswer = normalizedBlanks(form.blanks);
  }

  return payload;
}

/** Same normalization the server applies, so the preview matches what gets stored. */
export function normalizedBlanks(blanks) {
  return [...new Set(blanks.map((blank) => blank.value.trim().toLowerCase()).filter(Boolean))];
}

/** True when the stem or any option carries an image. */
export function hasImages(question) {
  return Boolean(question.media?.length || question.options?.some((option) => option.image));
}

/** Populated refs arrive as objects (`{ id, code, name }`), raw refs as id strings. */
export function refId(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.id ?? value._id ?? '';
}
