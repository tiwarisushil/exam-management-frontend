import { card, cn, muted, num, sectionTitle, small, table } from '../../lib/ui.js';

const compactPercent = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function SubjectPerformancePanel({
  subjects,
  title = 'Subject performance',
  compact = false,
}) {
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
            <tr>
              <th scope="col">Subject</th>
              <th scope="col" className={cn(num, compact && 'w-16')}>
                Marks
              </th>
              <th scope="col" className={cn(num, compact && 'w-21')}>
                Proficiency
              </th>
              {showAttempts && (
                <th scope="col" className={cn(num, compact && 'w-12')}>
                  Papers
                </th>
              )}
            </tr>
          </thead>
          <tbody className={compact ? '[&_tr:last-child_th]:border-b-0' : undefined}>
            {subjects.map((subject) => (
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
        Subject marks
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
