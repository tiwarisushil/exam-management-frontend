import { useMemo, useState } from 'react';

import { cn, select } from '../../lib/ui.js';
import { BANDS, BandBadge, DataTable, Empty, NameLink, Section, TONES, pct } from './ui.jsx';

const FILTERS = [
  ['all', 'All'],
  ['needs_help', 'Needs help'],
  ['fair', 'Fair'],
  ['good', 'Good or strong'],
  ['limited', 'Not enough data'],
];
const matches = (filter, band) =>
  filter === 'all' || filter === band || (filter === 'good' && ['good', 'strong'].includes(band));

/**
 * Pick a topic or subtopic and see every student's marks on it, weakest first,
 * so teachers can find who needs help. Proficiency = marks earned / marks possible.
 */
export function TopicStudentPerformance({ data, description }) {
  const topics = data?.topics ?? [];
  const [topicId, setTopicId] = useState(topics[0]?.topicId ?? '');
  const [subtopicId, setSubtopicId] = useState('');
  const [filter, setFilter] = useState('all');
  const topic = topics.find((t) => t.topicId === topicId) ?? topics[0];

  const rows = useMemo(() => {
    if (!topic) return [];
    return data.students
      .map((s) => {
        const cell = subtopicId ? s.subtopics[subtopicId] : s.topics[topic.topicId];
        return cell ? { studentId: s.studentId, name: s.name, ...cell } : null;
      })
      .filter(Boolean);
  }, [data, topic, subtopicId]);

  if (!topics.length)
    return (
      <Section title="Topic performance by student" description={description}>
        <Empty>No topic data yet. It appears for papers whose questions have topics.</Empty>
      </Section>
    );

  const counts = Object.fromEntries(FILTERS.map(([key]) => [key, rows.filter((r) => matches(key, r.band)).length]));
  const visible = rows.filter((r) => matches(filter, r.band));
  const untested = data.students.length - rows.length;
  const bySubject = [...new Set(topics.map((t) => t.subjectName))];

  return (
    <Section
      title="Topic performance by student"
      description={description ?? 'Choose a topic or subtopic to see how each student scored on it. Weakest students are listed first.'}
      info="Proficiency is marks earned divided by marks possible on that topic's questions, like subject performance. Strong 85%+, Good 70–84%, Fair 50–69%, Needs help below 50%. Fewer than 3 questions shows Not enough data."
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-semibold text-text-muted">
          Topic
          <select
            className={select + ' h-[38px] min-w-56'}
            value={topic.topicId}
            onChange={(e) => {
              setTopicId(e.target.value);
              setSubtopicId('');
            }}
          >
            {bySubject.map((subject) => (
              <optgroup key={subject} label={subject}>
                {topics
                  .filter((t) => t.subjectName === subject)
                  .map((t) => (
                    <option key={t.topicId} value={t.topicId}>
                      {t.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-text-muted">
          Subtopic
          <select
            className={select + ' h-[38px] min-w-48'}
            value={subtopicId}
            disabled={!topic.subtopics.length}
            onChange={(e) => setSubtopicId(e.target.value)}
          >
            <option value="">{topic.subtopics.length ? 'Whole topic' : 'No subtopics'}</option>
            {topic.subtopics.map((s) => (
              <option key={s.subtopicId} value={s.subtopicId}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter students by level">
        {FILTERS.map(([key, label]) => {
          const tone = key === 'all' ? 'muted' : BANDS[key === 'good' ? 'good' : key].tone;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 border px-3 text-[13px] font-semibold',
                filter === key ? TONES[tone].soft + ' ring-2 ring-border-strong' : 'border-border bg-surface text-text-muted hover:text-text',
              )}
            >
              {label} <span className="tabular-nums">{counts[key]}</span>
            </button>
          );
        })}
      </div>

      <DataTable
        label="Students on this topic"
        rows={visible}
        rowKey={(r) => r.studentId}
        initialSort={{ key: 'proficiencyPercent', dir: 'asc' }}
        empty="No students at this level."
        columns={[
          {
            key: 'name',
            label: 'Student',
            sort: (r) => r.name,
            render: (r) => <NameLink to={'/analytics/students/' + r.studentId}>{r.name}</NameLink>,
          },
          {
            key: 'marks',
            label: 'Marks',
            align: 'right',
            sort: (r) => r.earnedMarks,
            render: (r) => `${r.earnedMarks} / ${r.possibleMarks}`,
          },
          {
            key: 'proficiencyPercent',
            label: 'Proficiency',
            align: 'right',
            sort: (r) => r.proficiencyPercent,
            render: (r) => <strong className={TONES[BANDS[r.band].tone].text}>{pct(r.proficiencyPercent)}</strong>,
          },
          { key: 'band', label: 'Level', sort: (r) => r.proficiencyPercent, render: (r) => <BandBadge band={r.band} /> },
          { key: 'questions', label: 'Questions', align: 'right', sort: (r) => r.questions },
          { key: 'papers', label: 'Papers', align: 'right', sort: (r) => r.papers },
        ]}
      />
      {untested > 0 && (
        <p className="text-xs text-text-muted">
          {untested} student{untested === 1 ? ' has' : 's have'} not answered any question on this {subtopicId ? 'subtopic' : 'topic'} yet.
        </p>
      )}
    </Section>
  );
}
