import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { refId } from '../questions/question-model.js';

const difficulties = ['easy', 'medium', 'hard'];
const field = 'rounded-md border border-border bg-surface px-2 py-1.5 text-sm';
export function Blueprint({
  exam,
  mock,
  state,
  targets,
  canRecommend,
  globalAllowed,
  onChange,
  onAdd,
}) {
  const [open, toggle] = useState(false);
  const [source, bank] = useState('private');
  const [message, notify] = useState('');
  const [busy, setBusy] = useState(false);
  const [topicId, topic] = useState('');
  const [batchId, batch] = useState('');
  const [count, total] = useState(20);
  const entries = state.sections.flatMap((s) =>
    s.questions.map((q) => ({
      ...q,
      points:
        Number(
          state.markingScheme === 'paper'
            ? state.marksPerQuestion
            : state.markingScheme === 'section'
              ? s.marksPerQuestion
              : q.marks,
        ) || 0,
    })),
  );
  const paths = new Map();
  for (const entry of entries) {
    const q = entry.question;
    if (!q?.primaryTopicId) continue;
    const key = [q.primaryTopicId, q.primarySubtopicId].filter(Boolean).join('/');
    const row = paths.get(key) ?? { count: 0, marks: 0 };
    row.count++;
    row.marks += entry.points;
    paths.set(key, row);
  }
  const existingQuestionIds = entries
    .filter((e) => (e.source ?? 'private') === source)
    .map((e) => e.questionId);
  const url = '/' + (mock ? 'mock-exams' : 'exams') + '/' + exam.id + '/paper/coverage-preview';
  const body = { source, difficulties, existingQuestionIds };
  const inventory = useQuery({
    queryKey: [url, body],
    enabled: open,
    queryFn: async () => (await api.post(url, body)).data,
  });
  const batches = useQuery({
    queryKey: ['blueprint-batches', mock],
    enabled: open && canRecommend,
    queryFn: async () =>
      (await api.get('/analytics/scopes', { query: { paperKind: mock ? 'mock_exam' : 'exam' } }))
        .data.batches,
  });
  const topics = inventory.data?.topics ?? [];
  const rows = inventory.data?.inventory ?? [];
  const label = (id) => topics.find((t) => t._id === id)?.name ?? id;
  const classified = entries.filter((e) => e.question?.primaryTopicId);
  const duplicates = entries.length - new Set(entries.map((e) => e.questionId)).size;
  const matches = (r, t) =>
    r.topicId === t.topicId && (!t.subtopicId || r.subtopicId === t.subtopicId);
  function add() {
    const t = topics.find((t) => t._id === topicId);
    if (!t) return;
    const row = {
      subjectId: t.subjectId,
      topicId: t.parentId || t._id,
      subtopicId: t.parentId ? t._id : null,
      questionCount: 1,
      difficultyTargets: [],
    };
    if (
      !targets.some((r) => r.topicId === row.topicId && (r.subtopicId ?? null) === row.subtopicId)
    )
      onChange([...targets, row]);
  }
  async function request(recommend) {
    setBusy(true);
    notify('');
    try {
      if (recommend) {
        const { data } = await api.post('/analytics/recommended-blueprint', {
          batchId,
          ...(exam.subjectIds.length === 1 && { subjectId: refId(exam.subjectIds[0]) }),
          count,
          paperKind: mock ? 'mock_exam' : 'exam',
        });
        if (
          !data.targets.length ||
          data.targets.some((t) => !topics.some((r) => r._id === t.topicId))
        )
          throw Error(
            'No matching recommendation for this paper and bank. Review the batch and subjects.',
          );
        onChange(data.targets);
      } else {
        const { data } = await api.post(url, {
          ...body,
          generate: true,
          curriculumTargets: targets,
        });
        onAdd(data.questions);
      }
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      className="rounded-xl border border-border p-4 text-sm"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">
        Curriculum blueprint · {classified.length} / {entries.length} classified
      </summary>
      <div className="mt-3 grid gap-3">
        <p>
          {entries.length - classified.length} unclassified · {duplicates} duplicates ·{' '}
          {difficulties
            .map((d) => entries.filter((e) => e.question?.difficulty === d).length + ' ' + d)
            .join(' · ')}
        </p>
        <p>
          {entries.reduce((s, q) => s + q.points, 0)} marks · {inventory.data?.exposure.length ?? 0}{' '}
          previously used questions in this bank
        </p>
        {[...paths].map(([key, r]) => (
          <p key={key}>
            {key.split('/').map(label).join(' / ')} · {r.count} questions · {r.marks} marks
          </p>
        ))}
        <p>
          Parent totals include all child targets. Leave the three difficulty counts blank for any
          mix.
        </p>
        {globalAllowed && (
          <select
            className={field}
            aria-label="Question bank"
            value={source}
            onChange={(e) => {
              bank(e.target.value);
              topic('');
            }}
          >
            <option value="private">Organisation</option>
            <option value="global">Global</option>
          </select>
        )}
        {inventory.error && <p role="alert">{inventory.error.message}</p>}
        <div className="flex flex-wrap gap-2">
          <select
            className={field}
            aria-label="Curriculum path"
            value={topicId}
            onChange={(e) => topic(e.target.value)}
          >
            <option value="">Choose topic or subtopic</option>
            {topics.map((t) => (
              <option key={t._id} value={t._id}>
                {exam.subjectIds.find((s) => refId(s) === t.subjectId)?.name} /{' '}
                {t.parentId ? label(t.parentId) + ' / ' : ''}
                {t.name}
              </option>
            ))}
          </select>
          <button type="button" className={field} onClick={add}>
            Add target
          </button>
        </div>
        {batches.data?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <select
              className={field}
              value={batchId}
              onChange={(e) => batch(e.target.value)}
              aria-label="Batch"
            >
              <option value="">Batch for remediation</option>
              {batches.data.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              className={field + ' w-20'}
              type="number"
              min="1"
              max="500"
              aria-label="Number of questions"
              value={count}
              onChange={(e) => total(Number(e.target.value))}
            />
            <button
              type="button"
              disabled={!batchId || busy}
              className={field}
              onClick={() => request(true)}
            >
              Replace targets with suggestions
            </button>
          </div>
        )}
        {targets.map((t, i) => {
          const update = (patch) =>
            onChange(targets.map((r, j) => (i === j ? { ...r, ...patch } : r)));
          const actual = classified.filter(({ question: q }) =>
            matches({ topicId: q.primaryTopicId, subtopicId: q.primarySubtopicId }, t),
          );
          const available = rows.filter((r) => matches(r._id, t));
          return (
            <div key={i} className="flex flex-wrap items-end gap-2 border-t border-border pt-2">
              <div className="mr-auto">
                {label(t.topicId)} {t.subtopicId && ' / ' + label(t.subtopicId)}
                <p>
                  {actual.length} / {t.questionCount} selected ·{' '}
                  {available.reduce((s, r) => s + r.count, 0)} available
                </p>
              </div>
              <label className="grid">
                Total
                <input
                  className={field + ' w-20'}
                  type="number"
                  min="1"
                  value={t.questionCount}
                  onChange={(e) => update({ questionCount: Number(e.target.value) })}
                />
              </label>
              {difficulties.map((d) => (
                <label key={d} className="grid">
                  {d} · {actual.filter((e) => e.question.difficulty === d).length} selected (
                  {available.filter((r) => r._id.difficulty === d).reduce((s, r) => s + r.count, 0)}
                  )
                  <input
                    className={field + ' w-20'}
                    type="number"
                    min="0"
                    value={t.difficultyTargets?.find((r) => r.difficulty === d)?.count ?? ''}
                    onChange={(e) =>
                      update({
                        difficultyTargets: [
                          ...(t.difficultyTargets ?? []).filter((r) => r.difficulty !== d),
                          ...(e.target.value === ''
                            ? []
                            : [{ difficulty: d, count: Number(e.target.value) }]),
                        ],
                      })
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                className={field}
                onClick={() => onChange(targets.filter((_, j) => i !== j))}
              >
                Remove
              </button>
            </div>
          );
        })}
        {targets.length > 0 && (
          <button
            type="button"
            disabled={busy || entries.length > 0}
            className={field}
            onClick={() => request(false)}
          >
            Generate into empty paper
          </button>
        )}
        {message && <p role="alert">{message}</p>}
      </div>
    </details>
  );
}
