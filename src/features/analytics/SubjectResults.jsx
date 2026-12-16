import { card } from '../../lib/ui.js';

export function SubjectResults({ subjects, items, mock, attemptDescription, pagination }) {
  return (
    <section className={card + ' min-w-0'}>
      <div>
        <h2 className="font-semibold">Student Results by Subject</h2>
        <p className="mt-1 text-xs text-text-muted">
          R = right · W = wrong · T = total questions. Unanswered questions count toward T. A dash means no data.
          {attemptDescription && ' ' + attemptDescription}
          {mock && !attemptDescription && ' Showing each student’s latest attempt in the selected period.'}
        </p>
      </div>
      {!items.length ? (
        <p className="text-sm text-text-muted">No attempts in the selected period.</p>
      ) : (
        <div
          className="relative overflow-auto border border-border"
          tabIndex={0}
          role="region"
          aria-label="Student subject results"
        >
          <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
            <thead className="bg-surface-muted">
              <tr>
                <th
                  scope="col"
                  rowSpan={2}
                  className="sticky left-0 z-10 min-w-40 border-r border-b border-border bg-surface-muted px-3 py-3 text-left"
                >
                  Student
                </th>
                {subjects.map((subject) => (
                  <th
                    key={subject.id}
                    scope="colgroup"
                    colSpan={3}
                    className="min-w-40 border-r border-b border-border px-3 py-2 text-center last:border-r-0"
                  >
                    {subject.name}
                  </th>
                ))}
              </tr>
              <tr>
                {subjects.flatMap((subject) =>
                  [
                    ['R', 'Right'],
                    ['W', 'Wrong'],
                    ['T', 'Total questions'],
                  ].map(([short, label]) => (
                    <th
                      key={subject.id + short}
                      scope="col"
                      className={
                        short === 'T'
                          ? 'border-r border-b border-border px-3 py-2 last:border-r-0'
                          : 'border-b border-border px-3 py-2'
                      }
                    >
                      <span aria-hidden="true">{short}</span>
                      <span className="sr-only">{label}</span>
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.attemptId ?? row.studentId} className="odd:bg-surface even:bg-surface-muted">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-b border-border bg-inherit px-3 py-2.5 text-left font-medium"
                  >
                    {row.name}
                    <span className="block text-xs font-normal text-text-muted">
                      {attemptDescription ? [row.batch, mock && `Attempt ${row.attemptNumber}`].filter(Boolean).join(' · ') : row.status === 'graded'
                        ? row.startAt?.slice(0, 10)
                        : row.status.replaceAll('_', ' ')}
                    </span>
                  </th>
                  {subjects.flatMap(({ id }) => {
                    const cells = row.bySubject[id];
                    return [cells?.right, cells?.wrong, cells?.total].map((value, index) => (
                      <td
                        key={id + index}
                        className={
                          index === 2
                            ? 'border-r border-b border-border px-3 py-2 text-center font-medium last:border-r-0'
                            : 'border-b border-border px-3 py-2 text-center'
                        }
                      >
                        {value ?? '—'}
                      </td>
                    ));
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pagination}
    </section>
  );
}
