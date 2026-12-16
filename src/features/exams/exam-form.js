import { fromLocalInput, toLocalInput } from '../../lib/format.js';
import { sanitizeRichText } from '../../lib/rich-text.js';
import { refId } from '../questions/question-model.js';

export const MARKING_MODE_LABELS = {
  paper: 'Overall paper',
  section: 'Section-wise',
};

const paperSettings = Object.freeze({
  shuffleQuestions: true,
  shuffleOptions: true,
  allowReview: true,
});

export const DEFAULT_SETTINGS = Object.freeze({ ...paperSettings, graceSeconds: 60 });
export const MAX_EXAM_DURATION_MINUTES = 600;

export function emptyMockExamForm({ forTeacher = false } = {}) {
  return {
    title: '',
    description: '',
    subjectIds: [],
    ...(forTeacher && { batches: [] }),
    subjectQuestionCounts: {},
    requireSubjectQuestionCounts: true,
    classIds: [],
    boardIds: [],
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
    { ...emptyMockExamForm(), settings: { ...DEFAULT_SETTINGS }, accessMode: 'platform' },
    { scheduleStart: toLocalInput(start), scheduleEnd: toLocalInput(end) },
  );
}

export function examBoards(exam) {
  return exam.boardIds?.length ? exam.boardIds : exam.boardId ? [exam.boardId] : [];
}

export function examFormFromExam(exam, { scheduled = true, forTeacher = false } = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...exam.settings };
  if (!scheduled) delete settings.graceSeconds;
  return {
    title: exam.title,
    accessMode: exam.accessMode ?? 'platform',
    description: sanitizeRichText(exam.description).html,
    subjectIds: exam.subjectIds.map((subject) => subject.id ?? subject),
    ...(!scheduled && forTeacher && { batches: exam.organisationAudience?.batches ?? [] }),
    subjectQuestionCounts: Object.fromEntries(
      (exam.subjectQuestionTargets ?? []).map(({ subjectId, count }) => [subjectId, String(count)]),
    ),
    requireSubjectQuestionCounts: Boolean(exam.subjectQuestionTargets?.length),
    classIds: (exam.classIds ?? []).map((item) => item.id ?? item),
    boardIds: examBoards(exam).map(refId),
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
  if (form.batches?.length === 0) errors.batches = 'Select at least one assigned batch';
  if (form.batches?.length > 100) errors.batches = 'Select up to 100 batches';
  if (hasSubjectQuestionCounts(form)) {
    let total = 0;
    for (const id of form.subjectIds) {
      const count = Number(form.subjectQuestionCounts[id]);
      if (!Number.isInteger(count) || count < 1 || count > 10000) {
        errors[`subjectQuestionCounts.${id}`] = 'Enter a whole number from 1 to 10,000';
      } else {
        total += count;
      }
    }
    if (total > 10000) errors.subjectQuestionCounts = 'The paper can have at most 10,000 questions';
  }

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

function hasSubjectQuestionCounts(form) {
  return (
    form.requireSubjectQuestionCounts ||
    form.subjectIds.some((id) => Boolean(form.subjectQuestionCounts?.[id]))
  );
}

export function subjectQuestionTotal(form) {
  const counts = form.subjectIds.map((id) => Number(form.subjectQuestionCounts[id]));
  if (!counts.length || counts.some((count) => !Number.isInteger(count) || count < 1))
    return undefined;
  return counts.reduce((sum, count) => sum + count, 0);
}

export function examPayloadFromForm(form) {
  const instructions = sanitizeRichText(form.description);
  const scheduled = 'scheduleStart' in form;
  const { graceSeconds, ...settings } = form.settings;
  return {
    title: form.title.trim(),
    description: instructions.text ? instructions.html : '',
    subjectIds: form.subjectIds,
    ...(!scheduled && form.batches && { batches: form.batches }),
    ...(hasSubjectQuestionCounts(form) && {
      subjectQuestionTargets: form.subjectIds.map((subjectId) => ({
        subjectId,
        count: Number(form.subjectQuestionCounts[subjectId]),
      })),
    }),
    classIds: form.classIds,
    boardIds: form.boardIds ?? [],
    ...(scheduled && {
      scheduleStart: fromLocalInput(form.scheduleStart),
      scheduleEnd: fromLocalInput(form.scheduleEnd),
    }),
    durationMinutes: Number(form.durationMinutes),
    settings: { ...settings, ...(scheduled && { graceSeconds: Number(graceSeconds) }) },
    ...(scheduled && { accessMode: form.accessMode ?? 'platform' }),
    markingScheme: form.markingScheme ?? 'section',
    ...(form.markingScheme === 'paper'
      ? {
          marksPerQuestion: Number(form.marksPerQuestion ?? 1),
          negativeMarksPerQuestion: Number(form.negativeMarksPerQuestion ?? 0),
        }
      : {}),
    ...(form.markingScheme !== 'paper' || form.markingSections
      ? {
          sections: (form.markingSections ?? [newSection(0)]).map((section) => ({
            title: section.title,
            questionLimit: toNumber(section.questionLimit),
            ...(form.markingScheme !== 'paper' && {
              marksPerQuestion: Number(section.marksPerQuestion ?? 1),
              negativeMarksPerQuestion: Number(section.negativeMarksPerQuestion ?? 0),
            }),
            questions: [],
          })),
        }
      : {}),
  };
}

let uidCounter = 0;
const uid = () => `s${(uidCounter += 1)}`;

/** Editor state for the paper: sections holding questions, plus the marking scheme. */
export function paperStateFromExam(exam) {
  return {
    markingScheme: exam.markingScheme ?? 'section',
    marksPerQuestion: String(exam.marksPerQuestion ?? 1),
    negativeMarksPerQuestion: String(exam.negativeMarksPerQuestion ?? 0),
    sections: exam.sections.map((section) => ({
      uid: uid(),
      id: section.id,
      title: section.title,
      instructions: section.instructions ?? '',
      questionLimit: section.questionLimit == null ? '' : String(section.questionLimit),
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
    questionLimit: '',
    marksPerQuestion: '1',
    negativeMarksPerQuestion: '0',
    questions: [],
  };
}

export const MAX_SECTION_QUESTIONS = 500;

export function sectionSlotsLeft(section) {
  const limit = toNumber(section.questionLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_SECTION_QUESTIONS) return 0;
  return Math.max(0, limit - section.questions.length);
}

export function allocateSectionSlots(sections, count) {
  const slots = sections.map(sectionSlotsLeft);
  const total = slots.reduce((sum, available) => sum + available, 0);
  if (!Number.isInteger(count) || count < 1 || count > total) return null;

  // Round down each proportional share, then award leftover slots by largest remainder.
  // Equal remainders follow the order of sections on the paper.
  const allocation = slots.map((available) => Math.floor((count * available) / total));
  const remaining = count - allocation.reduce((sum, assigned) => sum + assigned, 0);
  const ranked = slots
    .map((available, index) => ({ index, remainder: (count * available) % total }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of ranked.slice(0, remaining)) allocation[index] += 1;
  return allocation;
}

export function replaceSectionQuestions(entries, questions) {
  const replacements = new Map();
  for (const question of questions) {
    const subjectId = refId(question.subjectId);
    if (!replacements.has(subjectId)) replacements.set(subjectId, []);
    replacements.get(subjectId).push(question);
  }

  return entries.map((entry) => {
    if (entry.source === 'global') return entry;
    const question = replacements.get(refId(entry.question?.subjectId))?.shift();
    return question
      ? { ...entry, questionId: question.id, source: question.source, question }
      : entry;
  });
}

const toNumber = (value) =>
  value === '' || value === null || value === undefined ? undefined : Number(value);

export function questionMarkingRule(state, section, entry) {
  if (state.markingScheme === 'paper') return state;
  if (state.markingScheme === 'section') return section;
  return { marksPerQuestion: entry.marks, negativeMarksPerQuestion: entry.negativeMarks };
}

function commonRule(rules) {
  const first = rules[0];
  if (!first) return { marksPerQuestion: '1', negativeMarksPerQuestion: '0' };
  const shared = (field) =>
    rules.every((rule) => rule[field] !== '' && Number(rule[field]) === Number(first[field]));
  return {
    marksPerQuestion: shared('marksPerQuestion') ? first.marksPerQuestion : '',
    negativeMarksPerQuestion: shared('negativeMarksPerQuestion')
      ? first.negativeMarksPerQuestion
      : '',
  };
}

export function changeMarkingScheme(state, mode) {
  if (mode === state.markingScheme) return state;
  const next = { ...state, markingScheme: mode };
  const sectionRules = (section) =>
    section.questions.map((entry) => questionMarkingRule(state, section, entry));
  if (mode === 'paper') {
    const rules =
      state.markingScheme === 'section' ? state.sections : state.sections.flatMap(sectionRules);
    return { ...next, ...commonRule(rules) };
  }
  next.sections = state.sections.map((section) => {
    if (mode === 'section') {
      return {
        ...section,
        ...commonRule(state.markingScheme === 'paper' ? [state] : sectionRules(section)),
      };
    }
    const rule = questionMarkingRule(state, section);
    return {
      ...section,
      questions: section.questions.map((entry) => ({
        ...entry,
        marks: rule.marksPerQuestion,
        negativeMarks: rule.negativeMarksPerQuestion,
      })),
    };
  });
  return next;
}

/** What a question is worth under the active scheme, for live totals. */
export function questionMarks(state, section, entry) {
  const raw = questionMarkingRule(state, section, entry).marksPerQuestion;
  const value = Number(raw);
  return Number.isFinite(value) && raw !== '' ? value : 0;
}

export function sectionTotal(state, section) {
  return section.questions.reduce((sum, entry) => sum + questionMarks(state, section, entry), 0);
}

/** Field errors keyed like the server's: sections.N.marksPerQuestion, sections.N.questions.M.marks. */
export function sectionLimitTotal(sections) {
  return sections.reduce((sum, section) => {
    const limit = toNumber(section.questionLimit);
    return Number.isInteger(limit) && limit > 0 ? sum + limit : sum;
  }, 0);
}

export function validatePaper(state, subjectTotal) {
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

  if (state.markingScheme === 'paper') {
    check('marksPerQuestion', state.marksPerQuestion, { required: true });
    check('negativeMarksPerQuestion', state.negativeMarksPerQuestion, {
      required: true,
      max: Number(state.marksPerQuestion),
    });
  }
  state.sections.forEach((section, s) => {
    if (!section.title.trim()) errors[`sections.${s}.title`] = 'Name the section';
    const limit = toNumber(section.questionLimit);
    if (limit == null) {
      errors[`sections.${s}.questionLimit`] = 'Enter a question limit';
    } else if (!Number.isInteger(limit) || limit < 1 || limit > MAX_SECTION_QUESTIONS) {
      errors[`sections.${s}.questionLimit`] =
        `Enter a whole number from 1 to ${MAX_SECTION_QUESTIONS}`;
    } else if (section.questions.length > limit) {
      errors[`sections.${s}.questionLimit`] =
        `This section already has ${section.questions.length} questions`;
    }
    if (state.markingScheme === 'section') {
      check(`sections.${s}.marksPerQuestion`, section.marksPerQuestion, { required: true });
      check(`sections.${s}.negativeMarksPerQuestion`, section.negativeMarksPerQuestion, {
        required: true,
        max: Number(section.marksPerQuestion) || 0,
      });
    } else if (state.markingScheme === 'question') {
      section.questions.forEach((entry, q) => {
        check(`sections.${s}.questions.${q}.marks`, entry.marks, { required: true });
        check(`sections.${s}.questions.${q}.negativeMarks`, entry.negativeMarks, {
          max: Number(entry.marks) || 0,
        });
      });
    }
  });
  if (subjectTotal != null && sectionLimitTotal(state.sections) > subjectTotal) {
    errors.sectionQuestionLimits = `Section limits must total at most ${subjectTotal} questions.`;
  }

  return errors;
}

/** PUT /exams/{id}/paper body. Values for the inactive scheme are not sent. */
export function paperPayload(state) {
  const bySection = state.markingScheme === 'section';
  return {
    markingScheme: state.markingScheme,
    ...(state.markingScheme === 'paper'
      ? {
          marksPerQuestion: toNumber(state.marksPerQuestion),
          negativeMarksPerQuestion: toNumber(state.negativeMarksPerQuestion),
        }
      : {}),
    sections: state.sections.map((section) => ({
      ...(section.id ? { id: section.id } : {}),
      title: section.title.trim(),
      questionLimit: toNumber(section.questionLimit),
      ...(section.instructions.trim() ? { instructions: section.instructions.trim() } : {}),
      ...(bySection
        ? {
            marksPerQuestion: toNumber(section.marksPerQuestion),
            negativeMarksPerQuestion: toNumber(section.negativeMarksPerQuestion) ?? 0,
          }
        : {}),
      questions: section.questions.map((entry) =>
        state.markingScheme !== 'question'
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
