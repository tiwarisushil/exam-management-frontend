import { useState } from 'react';

import { button, cn, input } from '../../lib/ui.js';

export function AudienceStudentList({
  students,
  renderAction,
  selection,
  heightClass = 'max-h-72',
  empty = 'No students in this audience.',
}) {
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const visibleStudents = students.filter(({ fullName, email }) =>
    `${fullName} ${email ?? ''}`.toLowerCase().includes(term),
  );

  const allVisibleSelected = selection && visibleStudents.every(({ id }) => selection.ids.has(id));

  if (!students.length) return <p className="text-text-muted">{empty}</p>;

  return (
    <div
      className={cn('min-w-0 overflow-y-auto scroll-pt-24 focus-visible:outline-2', heightClass)}
      role="region"
      aria-label="Student roster"
      tabIndex={0}
    >
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-surface pb-2">
        <input
          className={cn(input, selection && 'min-w-40 flex-1')}
          aria-label="Search audience students"
          placeholder="Search students"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {selection && visibleStudents.length > 0 && (
          <button
            type="button"
            className={button('secondary')}
            disabled={selection.disabled}
            onClick={() =>
              selection.onChange(
                visibleStudents.map(({ id }) => id),
                !allVisibleSelected,
              )
            }
          >
            {allVisibleSelected ? 'Deselect all shown' : 'Select all shown'}
          </button>
        )}
      </div>
      {visibleStudents.length ? (
        <ul className="divide-y divide-border">
          {visibleStudents.map((student) => (
            <li
              key={student.id}
              className={cn(
                'flex items-center justify-between gap-2 py-2',
                student.banned && 'border-l-4 border-danger-border bg-danger-soft pl-2.5 text-danger-ink',
              )}
            >
              <div className="flex min-w-0 items-start gap-2">
                {selection && (
                  <input
                    className="mt-1 shrink-0"
                    type="checkbox"
                    aria-label={`Select ${student.fullName}${student.email ? ` (${student.email})` : ''}`}
                    checked={selection.ids.has(student.id)}
                    disabled={selection.disabled}
                    onChange={(event) => selection.onChange([student.id], event.target.checked)}
                  />
                )}
                <span className="min-w-0 break-words">
                  {student.fullName}
                  {student.banned && (
                    <span className="ml-2 inline-flex border border-danger-border bg-surface px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-danger-ink">
                      Banned
                    </span>
                  )}
                  {student.status === 'disabled' && (
                    <span className="text-xs text-text-muted"> · Disabled</span>
                  )}
                  {student.email && (
                    <span className="block text-xs text-text-muted">{student.email}</span>
                  )}
                </span>
              </div>
              {renderAction(student)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-text-muted">No matching students.</p>
      )}
    </div>
  );
}
