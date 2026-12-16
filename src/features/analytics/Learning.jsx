import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client.js';

const pct = (n) => (n == null ? '—' : Math.round(n * 10) / 10 + '%');
const status = (s) => s.replaceAll('_', ' ');
const keyOf = (r) => r[r.level + 'Id'];
const name = (r) => [r.subjectName, r.topicName, r.subtopicName].filter(Boolean).join(' / ');
const button = 'rounded-md border border-border px-3 py-2 hover:bg-surface-muted';
const palette = {
  strong: 'bg-green-100 text-green-900',
  proficient: 'bg-blue-100 text-blue-900',
  developing: 'bg-amber-100 text-amber-900',
  needs_improvement: 'bg-red-100 text-red-900',
  insufficient_evidence: 'bg-slate-100 text-slate-700',
};

export function Learning({ self = false }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="min-w-0 rounded-xl border border-border bg-surface p-4"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">
        {self ? 'My learning progress' : 'Learning analytics'}
      </summary>
      {open && <Report self={self} />}
    </details>
  );
}

function Report({ self }) {
  const [filters, set] = useState({ paperKind: 'exam', days: 90, mode: 'first' });
  const [advice, explain] = useState(null);
  const [feedback, notice] = useState('');
  const [date, when] = useState(new Date().toISOString().slice(0, 10));
  const [tab, show] = useState('Overview');
  const [selectedLabels, setSelectedLabels] = useState({});
  const query = useQuery({
    queryKey: ['learning', self, filters],
    queryFn: async () =>
      (await api.get('/analytics/' + (self ? 'me/learning' : 'heatmap'), { query: filters })).data,
  });
  const data = query.data;
  const coverage = useQuery({
    queryKey: ['coverage', filters],
    enabled: !self && tab === 'Coverage',
    queryFn: async () =>
      (await api.get('/analytics/curriculum-coverage', { query: filters })).data.coverage,
  });
  async function review(topicId, action) {
    try {
      await api.post('/analytics/review', { ...filters, topicId, action, date });
      await query.refetch();
      notice('Saved');
    } catch (error) {
      notice(error.message);
    }
  }
  async function suggest() {
    try {
      explain((await api.post('/analytics/advice', filters)).data);
    } catch (error) {
      notice(error.message);
    }
  }
  const choose = (key, value) => {
    explain(null);
    notice('');
    if (key === 'studentId') show('Overview');
    const next = { ...filters, [key]: value };
    if (!value) delete next[key];
    if (key === 'paperKind') show('Overview');
    if (key === 'paperKind')
      return set({ paperKind: value, days: filters.days, mode: filters.mode });
    if (key === 'subjectId') delete next.topicId;
    if (['subjectId', 'topicId'].includes(key)) delete next.subtopicId;
    set(next);
  };
  const select = (key, title, items, all = true) => (
    <label key={key} className="grid gap-1 text-xs">
      {title}
      <select
        className={button + ' bg-surface text-sm'}
        value={filters[key] ?? ''}
        onChange={(e) => {
          const option = e.target.selectedOptions[0];
          if (option?.value) {
            setSelectedLabels((labels) => ({ ...labels, [key]: option.label }));
          }
          choose(key, e.target.value);
        }}
      >
        {all && <option value="">All</option>}
        {filters[key] && !items.some((item) => String(item.id) === String(filters[key])) && (
          <option value={filters[key]}>{selectedLabels[key] ?? filters[key]}</option>
        )}
        {items.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </label>
  );
  const choices = (...pairs) => pairs.map(([id, name]) => ({ id, name }));
  const stats = data?.overview;
  const lookup = (items, id) => items.find((i) => i.id === id)?.name ?? id.slice(-6);
  const group = data?.group;
  const rows = data?.curriculum ?? [];
  const topics = rows.filter((r) => r.level === 'topic');
  const rate = (r) => pct(group ? r.meanAccuracy : r.accuracy);
  return (
    <div className="mt-4 grid min-w-0 gap-4 text-sm">
      <div className="flex flex-wrap items-end gap-2">
        {select(
          'paperKind',
          'Source',
          choices(['exam', 'Scheduled exams'], ['mock_exam', 'Mock exams']),
          false,
        )}
        {select(
          'mode',
          'Attempts',
          choices(['first', 'First'], ['latest', 'Latest'], ['all', 'All attempts']),
          false,
        )}
        {select(
          'days',
          'Period',
          choices([30, '30 days'], [90, '90 days'], [365, '1 year'], [0, 'All time']),
          false,
        )}
        {(data ||
          filters.classId ||
          filters.batchId ||
          filters.studentId ||
          filters.paperId ||
          filters.subjectId ||
          filters.topicId ||
          filters.subtopicId ||
          filters.difficulty) && (
          <>
            {!self && (
              <>
                {select('classId', 'Class', data?.classes ?? [])}
                {select('batchId', 'Batch', data?.batches ?? [])}
                {select('studentId', 'Student', data?.students ?? [])}
              </>
            )}
            {select('paperId', 'Paper', data?.papers ?? [])}
            {['subject', 'topic', 'subtopic'].map((level) =>
              select(
                level + 'Id',
                level,
                rows.filter((r) => r.level === level).map((r) => ({ id: keyOf(r), name: name(r) })),
              ),
            )}
            {select(
              'difficulty',
              'Difficulty',
              choices(['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']),
            )}
          </>
        )}
        <button
          className={button}
          onClick={() => {
            set({ paperKind: filters.paperKind, mode: 'first', days: 90 });
            show('Overview');
            explain(null);
          }}
        >
          Reset
        </button>
      </div>
      {query.isPending ? (
        'Loading results…'
      ) : query.isError ? (
        <p role="alert">{query.error.message}</p>
      ) : (
        <>
          {!stats.totalQuestions && <p>No graded results available for these filters.</p>}
          <div className="flex flex-wrap gap-2">
            {[
              'Overview',
              'Curriculum',
              'Strengths and weaknesses',
              'Progress',
              'Coverage',
              ...(data.release >= 3 ? [...(self ? [] : ['Paper suggestions']), 'Review'] : []),
              ...(group ? ['Heatmap'] : ['History']),
            ].map((t) => (
              <button
                className={button + (tab === t ? ' bg-surface-muted font-semibold' : '')}
                key={t}
                aria-pressed={tab === t}
                onClick={() => show(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === 'Overview' && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                [group ? 'Mean accuracy' : 'Accuracy', rate(stats)],
                ['Completion', pct(stats.attemptRate)],
                ['Marks', pct(stats.marksPercentage)],
                ['Correct / attempted', stats.correct + ' / ' + stats.attempted],
                ['Skipped', stats.unanswered],
                ['Penalties', stats.negativeMarksLost.toFixed(2)],
                [
                  group ? 'Pooled accuracy' : 'Correct response rate',
                  pct(group ? stats.accuracy : stats.correctResponseRate),
                ],
                [
                  'Average time',
                  stats.averageSeconds == null ? '—' : stats.averageSeconds.toFixed(1) + ' s',
                ],
              ].map(([title, value]) => (
                <div key={title} className="rounded-lg bg-surface-muted p-3">
                  {title}
                  <strong className="block text-xl">{value}</strong>
                </div>
              ))}
            </div>
          )}
          {['Overview', 'Curriculum', 'Strengths and weaknesses'].includes(tab) && (
            <div className="overflow-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    {[
                      'Curriculum',
                      'Accuracy',
                      'Attempted',
                      'Completion',
                      group ? 'Help / assessed' : 'Evidence',
                      group ? 'Priority' : 'Assessment',
                    ].map((h) => (
                      <th className="p-2" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows
                    .filter((r) =>
                      tab === 'Overview'
                        ? r.level === 'subject'
                        : tab === 'Curriculum' || r.level !== 'subject',
                    )
                    .sort((a, b) =>
                      tab === 'Strengths and weaknesses'
                        ? group
                          ? b.helpRate - a.helpRate
                          : a.accuracy - b.accuracy
                        : 0,
                    )
                    .map((r) => (
                      <tr className="border-t border-border" key={keyOf(r)}>
                        <td className="p-2">
                          <details>
                            <summary className="cursor-pointer">{name(r)}</summary>
                            {r.difficulty.map((d) => (
                              <p key={d.difficulty}>
                                {d.difficulty} · {pct(d.accuracy)} ({d.attempted}){' '}
                                {d.suggestion &&
                                  ' · ' +
                                    d.suggestion +
                                    ' · ' +
                                    d.medianSeconds.toFixed(1) +
                                    's median vs ' +
                                    d.baseline.toFixed(1) +
                                    's in subject'}
                              </p>
                            ))}
                            <p>
                              Skipped {r.unanswered} · Marks {pct(r.marksPercentage)}
                            </p>
                          </details>
                        </td>
                        <td>{rate(r)}</td>
                        <td>
                          {r.attempted} / {r.totalQuestions}
                        </td>
                        <td>
                          {pct(r.attemptRate)} {r.lowCompletion && 'Low'}
                        </td>
                        <td>
                          {group
                            ? r.needingHelp +
                              ' / ' +
                              (r.students.length - r.insufficient) +
                              ' (' +
                              r.insufficient +
                              ' insufficient)'
                            : r.distinctQuestionsAttempted +
                              ' distinct · ' +
                              r.papersAssessed +
                              ' papers'}
                        </td>
                        <td>{status(group ? r.priority : r.classification)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
          {tab === 'Overview' && group && (
            <div className="flex flex-wrap gap-3">
              {Object.keys(palette).map((k) => (
                <span key={k} className={'rounded p-2 ' + palette[k]}>
                  {status(k)} · {stats.students.filter((r) => r.classification === k).length}
                </span>
              ))}
            </div>
          )}
          {tab === 'Overview' &&
            data.comparison.map((b) => (
              <p key={b.id}>
                {b.name} · {pct(b.accuracy)} across {b.papers} common papers ·{' '}
                {b.subjects.map((s) => s.name + ' ' + pct(s.accuracy)).join(' / ')}
              </p>
            ))}
          {tab === 'Coverage' && (
            <>
              {coverage.error?.message}
              <p>
                {self
                  ? 'Topics assessed in this selection'
                  : 'Question bank inventory and assessed topics'}
              </p>
              {(data.coverage ?? coverage.data ?? []).map((r) => (
                <p key={r.topicId}>
                  {r.topicName} · {!self && r.available + ' available · '}
                  {r.assessed} assessed · {r.status}
                </p>
              ))}
            </>
          )}
          {tab === 'Review' && (
            <>
              {!self && (
                <label>
                  Revision session date{' '}
                  <input
                    type="date"
                    className={button}
                    value={date}
                    onChange={(e) => when(e.target.value)}
                  />
                </label>
              )}
              {topics.map((t) => (
                <div className="grid gap-2 border-t border-border pt-2" key={t.topicId}>
                  <strong>
                    {name(t)} · {rate(t)}
                  </strong>
                  <p>
                    {t.alerts?.join(' · ') || 'No current alerts'} {t.review && ' · ' + t.review}
                  </p>
                  <p>
                    {t.progress
                      .map(
                        (r) =>
                          lookup(data.papers, r.paperId) +
                          ' ' +
                          pct(r.accuracy) +
                          ' (' +
                          r.attempted +
                          ' attempted, ' +
                          pct(r.skipRate) +
                          ' skipped)',
                      )
                      .join(' / ')}
                  </p>
                  {t.retention?.map((r) => (
                    <p key={r.days}>
                      Day {r.days} · {r.change.toFixed(1)} pp · {r.questions} comparable questions{' '}
                      {r.change <= -10 && ' · Revise this topic'}
                    </p>
                  ))}
                  {t.interventions?.map((e, i) => (
                    <p key={i}>
                      {new Date(e.date).toLocaleDateString()} ·{' '}
                      {e.comparison
                        ? pct(e.comparison.before) +
                          ' to ' +
                          pct(e.comparison.after) +
                          ' · ' +
                          e.comparison.students +
                          ' matched students'
                        : 'Awaiting comparable results'}
                    </p>
                  ))}
                  {!self && (filters.studentId || filters.batchId || filters.classId) && (
                    <div className="flex flex-wrap gap-2">
                      {['acknowledged', 'reviewing', 'resolved', 'intervention'].map((a) => (
                        <button key={a} className={button} onClick={() => review(t.topicId, a)}>
                          {a === 'intervention' ? 'Record revision session' : a}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
          {feedback && <p role="status">{feedback}</p>}
          {tab === 'Paper suggestions' && data.release >= 4 && (
            <>
              <button className={button} onClick={suggest}>
                Suggest revision activities using AI
              </button>
              {advice?.map((a, i) => (
                <p key={i}>
                  Day {i + 1} · {a.name} ({pct(a.accuracy)}) ·{' '}
                  {
                    {
                      review: 'Review foundational examples',
                      practice: 'Practise mixed questions',
                      timed: 'Try a timed exercise',
                      reassess: 'Complete a short diagnostic',
                    }[a.action]
                  }
                </p>
              ))}
            </>
          )}
          {tab === 'Progress' && (
            <>
              <p>Paper accuracy in submission order. Coverage and difficulty may vary.</p>
              {stats.progress.map((r) => (
                <div key={r.attemptId ?? r.paperId}>
                  {lookup(data.papers, r.paperId)} · {new Date(r.date).toLocaleDateString()} ·{' '}
                  {pct(r.accuracy)} ({r.attempted} attempted){' '}
                  {r.coverageChanged && ' · Coverage changed'}
                </div>
              ))}
              <p>
                Last change · {stats.improvementPercentagePoints?.toFixed(1) ?? '—'} percentage
                points
              </p>
            </>
          )}
          {tab === 'Paper suggestions' && (
            <>
              <p>Suggested distribution for {filters.count ?? 20} questions</p>
              {!data.targets.length && 'No eligible revision topics.'}
              {data.targets.map((t) => (
                <div key={t.topicId}>
                  {t.topicName} · {t.questionCount}
                </div>
              ))}
            </>
          )}
          {tab === 'Heatmap' && group && (
            <div className="overflow-auto">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    {topics.map((t) => (
                      <th key={t.topicId}>{name(t)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((s) => (
                    <tr key={s.id}>
                      <th>{s.name}</th>
                      {topics.map((t) => {
                        const cell = t.students.find((r) => r.studentId === s.id);
                        return (
                          <td key={t.topicId}>
                            {cell ? (
                              <button
                                className={'w-full rounded p-2 ' + palette[cell.classification]}
                                onClick={() => {
                                  explain(null);
                                  setSelectedLabels((labels) => ({
                                    ...labels,
                                    studentId: s.name,
                                    topicId: name(t),
                                  }));
                                  set({ ...filters, studentId: s.id, topicId: t.topicId });
                                  show('Curriculum');
                                }}
                              >
                                {pct(cell.accuracy)} · {status(cell.classification)}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {tab === 'History' &&
            data.history.map((r, i) => (
              <div key={i}>
                {lookup(data.papers, r.paperId)} · {new Date(r.date).toLocaleDateString()} ·{' '}
                {r.topicName ?? 'Unclassified'} {r.subtopicName} · Q{r.questionId?.slice(-6)} ·{' '}
                {r.difficulty} · {r.outcome}
              </div>
            ))}
        </>
      )}
    </div>
  );
}
