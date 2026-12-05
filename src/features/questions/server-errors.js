import { ApiError } from '../../api/client-core.js';

const FORM_FIELDS = new Set([
  'subjectId',
  'classIds',
  'boardIds',
  'topicIds',
  'stem',
  'media',
  'explanation',
  'options',
  'correctAnswer',
  'marks',
  'negativeMarks',
  'difficulty',
  'tags',
]);

/**
 * Maps a failed save to `{ fieldErrors, formError }`. Nested paths such as
 * `options.2.text` collapse onto the editor section that owns them.
 */
export function mapSaveError(error) {
  if (!(error instanceof ApiError)) {
    return { fieldErrors: {}, formError: 'Something went wrong. Please try again.' };
  }

  const fieldErrors = {};
  for (const [path, message] of Object.entries(error.fieldErrors)) {
    const field = path.split('.')[0];
    if (FORM_FIELDS.has(field)) fieldErrors[field] ??= message;
  }

  if (error.code === 'UNKNOWN_CLASS') fieldErrors.classIds = 'A class was archived or removed';
  if (error.code === 'CLASS_NOT_ASSIGNED')
    fieldErrors.classIds = 'You are not assigned to every chosen class';
  if (error.code === 'UNKNOWN_BOARD') fieldErrors.boardIds = 'A board was archived or removed';
  if (error.code === 'UNKNOWN_TOPIC')
    fieldErrors.topicIds = 'A topic was archived, removed, or belongs to another subject';
  if (error.code === 'UNKNOWN_SUBJECT') fieldErrors.subjectId = 'This subject no longer exists';
  if (error.code === 'SUBJECT_ARCHIVED') fieldErrors.subjectId = 'This subject has been archived';
  if (error.code === 'FORBIDDEN' && error.details?.subjectId) {
    fieldErrors.subjectId = 'You are not assigned to this subject';
  }

  const formError =
    Object.keys(fieldErrors).length > 0
      ? 'Fix the highlighted fields and save again.'
      : error.message;

  return { fieldErrors, formError };
}
