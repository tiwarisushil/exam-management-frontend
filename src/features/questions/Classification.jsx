import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { questionApi } from '../../api/endpoints.js';
import { useTopicCatalog } from '../topics/queries.js';
import { refId } from './question-model.js';

export function Classification() {
  const [open, toggle] = useState(false);
  const [selected, pick] = useState([]);
  const [path, select] = useState('');
  const [busy, working] = useState(false);
  const [note, show] = useState('');
  const client = useQueryClient();
  const questions = useQuery({
    queryKey: ['unclassified'],
    enabled: open,
    queryFn: async () => (await questionApi.list({ unclassified: true, limit: 100 })).data,
  });
  const rows = questions.data ?? [];
  const subjectId = refId(rows.find((q) => selected.includes(q.id))?.subjectId);
  const topics = useTopicCatalog({ subjectId, enabled: Boolean(subjectId), allPages: true });
  const topic = topics.data?.find((t) => t.id === path);
  async function apply() {
    working(true);
    show('');
    try {
      const primaryTopicId = refId(topic.parentId) || path;
      for (const q of rows.filter((r) => selected.includes(r.id))) {
        const topicIds = [...new Set([...q.topicIds.map(refId), primaryTopicId, path])];
        await questionApi.update(q.id, {
          topicIds,
          primaryTopicId,
          primarySubtopicId: path === primaryTopicId ? null : path,
        });
      }
      show('Classification saved.');
    } catch (error) {
      show(error.message);
    } finally {
      pick([]);
      select('');
      working(false);
      client.invalidateQueries({ queryKey: ['unclassified'] });
      client.invalidateQueries({ queryKey: ['questions'] });
    }
  }
  return (
    <details
      className="rounded-lg border border-border p-3 text-sm"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary className="cursor-pointer">Questions requiring classification</summary>
      {questions.error?.message}
      <div className="my-3 grid max-h-64 gap-2 overflow-auto">
        {rows.map((q) => (
          <label key={q.id}>
            <input
              type="checkbox"
              disabled={busy || Boolean(subjectId && refId(q.subjectId) !== subjectId)}
              checked={selected.includes(q.id)}
              onChange={(e) => {
                pick(e.target.checked ? [...selected, q.id] : selected.filter((id) => id !== q.id));
                select('');
              }}
            />{' '}
            {q.subjectId?.name} · {q.stemText || q.stem?.replace(/<[^>]+>/g, '') || q.id}
          </label>
        ))}
      </div>
      {questions.isSuccess && !rows.length ? (
        'All questions classified.'
      ) : (
        <>
          <select
            className="rounded border p-2"
            value={path}
            onChange={(e) => select(e.target.value)}
            aria-label="Primary path"
          >
            <option value="">Select questions from one subject</option>
            {topics.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.parentId?.name && t.parentId.name + ' / '}
                {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ml-2 rounded border p-2"
            disabled={!topic || !selected.length || busy}
            onClick={apply}
          >
            Assign to {selected.length} questions
          </button>
        </>
      )}
      <p role="status">{note}</p>
    </details>
  );
}
