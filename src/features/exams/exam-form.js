import { fromLocalInput, toLocalInput } from '../../lib/format.js';
import { sanitizeRichText } from '../../lib/rich-text.js';

const paperSettings = Object.freeze({
  shuffleQuestions: true,
  shuffleOptions: true,
  allowReview: true,
});

export const DEFAULT_SETTINGS = Object.freeze({ ...paperSettings, graceSeconds: 60 });
export const MAX_EXAM_DURATION_MINUTES = 600;

export function emptyMockExamForm() {
  return {
    title: '',
    description: '',
    subjectIds: [],
    classIds: [],
    durationMinutes: '90',
    settings: { ...paperSettings },
  };
}

export function examWindowMinutes(scheduleStart, scheduleEnd) {
  const start = new Date(scheduleStart);
  const end = new Date(scheduleEnd);
  return end > start ? Math.floor((end - start) / 60_000) : 0;
}

export function updateExamWindow(
  form,
  { scheduleStart = form.scheduleStart, scheduleEnd = form.scheduleEnd },
) {
  const windowMinutes = examWindowMinutes(scheduleStart, scheduleEnd);
  return {
    ...form,
    scheduleStart,
    scheduleEnd,
    durationMinutes: windowMinutes
      ? String(Math.min(windowMinutes, MAX_EXAM_DURATION_MINUTES))
      : '',
  };
}

/** Start with a two-hour window from the next full hour tomorrow. */
export function emptyExamForm(now = new Date()) {
  const start = new Date(now);
  start.setDate(start.getDate() + 1);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 2 * 3_600_000);

  return updateExamWindow(
    { ...emptyMockExamForm(), settings: { ...DEFAULT_SETTINGS } },
    { scheduleStart: toLocalInput(start), scheduleEnd: toLocalInput(end) },
  );
}

export function examFormFromExam(exam, { scheduled = true } = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...exam.settings };
  if (!scheduled) delete settings.graceSeconds;
  return {
    title: exam.title,
    description: sanitizeRichText(exam.description).html,
    subjectIds: exam.subjectIds.map((subject) => subject.id ?? subject),
    classIds: (exam.classIds ?? []).map((item) => item.id ?? item),
    ...(scheduled && {
      scheduleStart: toLocalInput(exam.scheduleStart),
      scheduleEnd: toLocalInput(exam.scheduleEnd),
    }),
    durationMinutes: String(exam.durationMinutes),
    settings,
  };
}

/** Mirrors the backend rules, including "duration fits inside the window". */
export function validateExamForm(form, { now = new Date(), requireFuture = true } = {}) {
  const errors = {};
  const instructions = sanitizeRichText(form.description);
  if (instructions.text.length > 2000) errors.description = 'Use at most 2,000 characters';
  else if (instructions.html.length > 20000) errors.description = 'Reduce the amount of formatting';

  if (form.title.trim().length < 3) errors.title = 'Use at least 3 characters';
  if (form.subjectIds.length === 0) errors.subjectIds = 'Pick at least one subject';

  const duration = Number(form.durationMinutes);
  if (!Number.isInteger(duration) || duration < 1 || duration > MAX_EXAM_DURATION_MINUTES) {
    errors.durationMinutes = `Enter 1–${MAX_EXAM_DURATION_MINUTES} minutes`;
  }
  if (!('scheduleStart' in form)) return errors;

  const start = new Date(fromLocalInput(form.scheduleStart));
  const end = new Date(fromLocalInput(form.scheduleEnd));
  if (!form.scheduleStart || Number.isNaN(start.getTime())) errors.scheduleStart = 'Choose a start';
  else if (requireFuture && start <= now) errors.scheduleStart = 'Start must be in the future';
  if (!form.scheduleEnd || Number.isNaN(end.getTime())) errors.scheduleEnd = 'Choose an end';
  else if (!errors.scheduleStart && end <= start)
    errors.scheduleEnd = 'End must be after the start';

  if (!errors.durationMinutes && !errors.scheduleStart && !errors.scheduleEnd) {
    const windowMinutes = examWindowMinutes(start, end);
    if (duration > windowMinutes)
      errors.durationMinutes = `At most ${windowMinutes} minutes for this window`;
  }

  const grace = Number(form.settings.graceSeconds);
  if (!Number.isInteger(grace) || grace < 0 || grace > 600)
    errors.graceSeconds = 'Enter 0–600 seconds';

  return errors;
}

export function examPayloadFromForm(form) {
  const instructions = sanitizeRichText(form.description);
  const scheduled = 'scheduleStart' in form;
  const { graceSeconds, ...settings } = form.settings;
  return {
    title: form.title.trim(),
    description: instructions.text ? instructions.html : '',
    subjectIds: form.subjectIds,
    classIds: form.classIds,
    ...(scheduled && {
      scheduleStart: fromLocalInput(form.scheduleStart),
      scheduleEnd: fromLocalInput(form.scheduleEnd),
    }),
    durationMinutes: Number(form.durationMinutes),
    settings: { ...settings, ...(scheduled && { graceSeconds: Number(graceSeconds) }) },
  };
}

let uidCounter = 0;
const uid = () => `s${(uidCounter += 1)}`;

/** Editor state for the paper: sections holding questions, plus the marking scheme. */
export function paperStateFromExam(exam) {
  return {
    markingScheme: exam.markingScheme ?? 'section',
    sections: exam.sections.map((section) => ({
      uid: uid(),
      id: section.id,
      title: section.title,
      instructions: section.instructions ?? '',
      marksPerQuestion: String(section.marksPerQuestion ?? 1),
      negativeMarksPerQuestion: String(section.negativeMarksPerQuestion ?? 0),
      questions: section.questions.map((entry) => ({
        questionId: entry.questionId,
        ...(entry.source ? { source: entry.source } : {}),
        marks: entry.marks === null || entry.marks === undefined ? '' : String(entry.marks),
        negativeMarks:
          entry.negativeMarks === null || entry.negativeMarks === undefined
            ? ''
            : String(entry.negativeMarks),
        question: entry.question,
      })),
    })),
  };
}

export function newSection(index) {
  return {
    uid: uid(),
    title: `Section ${String.fromCharCode(65 + index)}`,
    instructions: '',
    marksPerQuestion: '1',
    negativeMarksPerQuestion: '0',
    questions: [],
  };
}

const toNumber = (value) =>
  value === '' || value === null || value === undefined ? undefined : Number(value);

/** What a question is worth under the active scheme, for live totals. */
export function questionMarks(state, section, entry) {
  const raw = state.markingScheme === 'section' ? section.marksPerQuestion : entry.marks;
  const value = Number(raw);
  return Number.isFinite(value) && raw !== '' ? value : 0;
}

export function sectionTotal(state, section) {
  return section.questions.reduce((sum, entry) => sum + questionMarks(state, section, entry), 0);
}

/** Field errors keyed like the server's: sections.N.marksPerQuestion, sections.N.questions.M.marks. */
export function validatePaper(state) {
  const errors = {};
  const check = (field, raw, { required, max }) => {
    if (raw === '' || raw === undefined) {
      if (required) errors[field] = 'Required';
      return;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 100) errors[field] = '0–100';
    else if (max !== undefined && value > max) errors[field] = `At most ${max}`;
  };

  state.sections.forEach((section, s) => {
    if (!section.title.trim()) errors[`sections.${s}.title`] = 'Name the section';
    if (state.markingScheme === 'section') {
      check(`sections.${s}.marksPerQuestion`, section.marksPerQuestion, { required: true });
      check(`sections.${s}.negativeMarksPerQuestion`, section.negativeMarksPerQuestion, {
        max: Number(section.marksPerQuestion) || 0,
      });
    } else {
      section.questions.forEach((entry, q) => {
        check(`sections.${s}.questions.${q}.marks`, entry.marks, { required: true });
        check(`sections.${s}.questions.${q}.negativeMarks`, entry.negativeMarks, {
          max: Number(entry.marks) || 0,
        });
      });
    }
  });

  return errors;
}

/** PUT /exams/{id}/paper body. Values for the inactive scheme are not sent. */
export function paperPayload(state) {
  const bySection = state.markingScheme === 'section';
  return {
    markingScheme: state.markingScheme,
    sections: state.sections.map((section) => ({
      ...(section.id ? { id: section.id } : {}),
      title: section.title.trim(),
      ...(section.instructions.trim() ? { instructions: section.instructions.trim() } : {}),
      ...(bySection
        ? {
            marksPerQuestion: toNumber(section.marksPerQuestion),
            negativeMarksPerQuestion: toNumber(section.negativeMarksPerQuestion) ?? 0,
          }
        : {}),
      questions: section.questions.map((entry) =>
        bySection
          ? { questionId: entry.questionId, ...(entry.source ? { source: entry.source } : {}) }
          : {
              questionId: entry.questionId,
              ...(entry.source ? { source: entry.source } : {}),
              marks: toNumber(entry.marks),
              negativeMarks: toNumber(entry.negativeMarks) ?? 0,
            },
      ),
    })),
  };
}
