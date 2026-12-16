import { ChevronDown, ChevronRight } from 'lucide-react';
import { Fragment, useState } from 'react';

import { SortHeader } from '../../components/SortHeader.jsx';
import { sortRows, useSort } from '../../lib/sort.js';
import { card, cn, muted, num, sectionTitle, small, table } from '../../lib/ui.js';

const compactPercent = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function SubjectPerformancePanel({
  subjects,
  title = 'Subject Performance',
  compact = false,
}) {
  const { rows, sort, toggle } = useSort(subjects, MARK_COLUMNS);
  if (!subjects?.length) return null;
  const showAttempts = subjects.some((subject) => subject.attempts != null);

  return (
    <section className={cn(card, compact && 'gap-2! p-3!')} aria-label={title}>
      <div>
        <h2 className={sectionTitle}>{title}</h2>
        {!compact && (
          <p className={cn(muted, small, 'mt-1')}>Marks earned and proficiency for each subject.</p>
        )}
      </div>
      <div className="overflow-x-auto">
        <table
          className={cn(
            table,
            compact &&
              'min-w-0! table-fixed [&_td]:px-2! [&_td]:py-1.5! [&_td]:wrap-anywhere [&_th]:px-2! [&_th]:py-1.5! [&_th]:whitespace-normal! [&_th]:wrap-anywhere',
          )}
        >
          <thead>
            <MarkHeaders
              label="Subject"
              sort={sort}
              onSort={toggle}
              compact={compact}
              showAttempts={showAttempts}
            />
          </thead>
          <tbody className={compact ? '[&_tr:last-child_th]:border-b-0' : undefined}>
            {rows.map((subject) => (
              <tr key={subject.subjectId}>
                <th
                  scope="row"
                  className={cn('font-medium', compact && 'bg-transparent!')}
                  title={compact ? subject.code : undefined}
                >
                  {subject.name}
                  {!compact && subject.code && subject.code !== subject.name ? (
                    <span className={cn(muted, small, 'ml-2')}>{subject.code}</span>
                  ) : null}
                </th>
                <td className={num}>
                  {subject.earnedMarks} / {subject.possibleMarks}
                </td>
                <td className={num}>
                  {subject.proficiencyPercent == null
                    ? '—'
                    : `${compact ? compactPercent.format(subject.proficiencyPercent) : subject.proficiencyPercent}%`}
                </td>
                {showAttempts && <td className={num}>{subject.attempts ?? '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SubjectPerformanceDetails({ subjects }) {
  if (!subjects?.length) return null;
  return (
    <details className={cn(muted, small, 'mt-1')}>
      <summary className="w-fit cursor-pointer font-medium hover:text-accent-text">
        Subject Marks
      </summary>
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        {subjects.map((subject) => (
          <li key={subject.subjectId}>
            <span className="font-medium text-text">{subject.code || subject.name}</span>:{' '}
            {subject.earnedMarks}/{subject.possibleMarks} ({subject.proficiencyPercent}%)
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Text colour for a proficiency value: green from 70%, amber from 50%, red below. */
function proficiencyTone(value) {
  if (value == null) return '';
  if (value >= 70) return 'text-success';
  if (value >= 50) return 'text-level-medium-text';
  return 'text-danger';
}

function proficiencyText(value, compact) {
  if (value == null) return '—';
  return `${compact ? compactPercent.format(value) : value}%`;
}

/** Sort accessors shared by the subject, topic and subtopic tables. */
const MARK_COLUMNS = {
  name: (row) => row.name,
  marks: (row) => row.earnedMarks,
  proficiency: (row) => row.proficiencyPercent,
  papers: (row) => row.attempts,
};

function MarkHeaders({ label, sort, onSort, compact, showAttempts }) {
  return (
    <tr>
      <SortHeader label={label} column="name" sort={sort} onSort={onSort} />
      <SortHeader
        label="Marks"
        column="marks"
        first="desc"
        sort={sort}
        onSort={onSort}
        className={cn(num, compact && 'w-16')}
      />
      <SortHeader
        label="Proficiency"
        column="proficiency"
        first="desc"
        sort={sort}
        onSort={onSort}
        className={cn(num, compact && 'w-21')}
      />
      {showAttempts && (
        <SortHeader
          label="Papers"
          column="papers"
          first="desc"
          sort={sort}
          onSort={onSort}
          className={cn(num, compact && 'w-12')}
        />
      )}
    </tr>
  );
}

/**
 * Topic and subtopic marks, the same measure as subject performance.
 * Each topic row expands to show its subtopics. Weakest topics come first;
 * click a column header to sort by it. Subtopics follow the same order.
 */
export function TopicPerformancePanel({
  topics,
  title = 'Topic Performance',
  description = 'Marks earned and proficiency for each topic. Expand a topic to see its subtopics.',
  empty,
  compact = false,
}) {
  const [open, setOpen] = useState(() => new Set());
  const {
    rows: sorted,
    sort,
    toggle: onSort,
  } = useSort(topics, MARK_COLUMNS, {
    key: 'proficiency',
    direction: 'asc',
  });
  if (!topics?.length && !empty) return null;
  if (!topics?.length) {
    return (
      <section className={card} aria-label={title}>
        <h2 className={sectionTitle}>{title}</h2>
        <p className={muted}>{empty}</p>
      </section>
    );
  }
  const showAttempts = topics.some((topic) => topic.attempts != null);
  const sortSubtopics = (list) =>
    sort ? sortRows(list, MARK_COLUMNS[sort.key], sort.direction) : list;
  const toggle = (id) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className={cn(card, compact && 'gap-2! p-3!')} aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className={sectionTitle}>{title}</h2>
          {!compact && <p className={cn(muted, small, 'mt-1')}>{description}</p>}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table
          className={cn(
            table,
            compact &&
              'min-w-0! table-fixed [&_td]:px-2! [&_td]:py-1.5! [&_td]:wrap-anywhere [&_th]:px-2! [&_th]:py-1.5! [&_th]:whitespace-normal! [&_th]:wrap-anywhere',
          )}
        >
          <thead>
            <MarkHeaders
              label="Topic"
              sort={sort}
              onSort={onSort}
              compact={compact}
              showAttempts={showAttempts}
            />
          </thead>
          <tbody>
            {sorted.map((topic) => {
              const expandable = topic.subtopics?.length > 0;
              const expanded = open.has(topic.topicId);
              return (
                <Fragment key={topic.topicId}>
                  <tr>
                    <th scope="row" className={cn('font-medium', compact && 'bg-transparent!')}>
                      {expandable ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-left hover:text-accent-text"
                          aria-expanded={expanded}
                          onClick={() => toggle(topic.topicId)}
                        >
                          {expanded ? (
                            <ChevronDown size={14} aria-hidden="true" />
                          ) : (
                            <ChevronRight size={14} aria-hidden="true" />
                          )}
                          {topic.name}
                        </button>
                      ) : (
                        <span className={compact ? undefined : 'pl-[18px]'}>{topic.name}</span>
                      )}
                      {!compact && topic.subjectName && (
                        <span className={cn(muted, small, 'ml-2 font-normal')}>
                          {topic.subjectName}
                        </span>
                      )}
                    </th>
                    <td className={num}>
                      {topic.earnedMarks} / {topic.possibleMarks}
                    </td>
                    <td
                      className={cn(
                        num,
                        'font-semibold',
                        proficiencyTone(topic.proficiencyPercent),
                      )}
                    >
                      {proficiencyText(topic.proficiencyPercent, compact)}
                    </td>
                    {showAttempts && <td className={num}>{topic.attempts ?? '—'}</td>}
                  </tr>
                  {expanded &&
                    sortSubtopics(topic.subtopics).map((subtopic) => (
                      <tr key={subtopic.subtopicId} className="bg-surface-muted/50">
                        <th scope="row" className={cn('font-normal', compact ? 'pl-5!' : 'pl-10!')}>
                          {subtopic.name}
                        </th>
                        <td className={num}>
                          {subtopic.earnedMarks} / {subtopic.possibleMarks}
                        </td>
                        <td className={cn(num, proficiencyTone(subtopic.proficiencyPercent))}>
                          {proficiencyText(subtopic.proficiencyPercent, compact)}
                        </td>
                        {showAttempts && <td className={num}>{subtopic.attempts ?? '—'}</td>}
                      </tr>
                    ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function TopicPerformanceDetails({ topics }) {
  if (!topics?.length) return null;
  return (
    <details className={cn(muted, small, 'mt-1')}>
      <summary className="w-fit cursor-pointer font-medium hover:text-accent-text">
        Topic Marks
      </summary>
      <ul className="mt-1 grid gap-1">
        {topics.map((topic) => (
          <li key={topic.topicId}>
            <span className="font-medium text-text">{topic.name}</span>: {topic.earnedMarks}/
            {topic.possibleMarks} ({topic.proficiencyPercent}%)
            {topic.subtopics?.length > 0 && (
              <span>
                {' · '}
                {topic.subtopics
                  .map(
                    (s) =>
                      `${s.name} ${s.earnedMarks}/${s.possibleMarks} (${s.proficiencyPercent}%)`,
                  )
                  .join(' · ')}
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
