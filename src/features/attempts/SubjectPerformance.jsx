import { card, cn, muted, num, sectionTitle, small, table } from '../../lib/ui.js';

export function SubjectPerformancePanel({ subjects, title = 'Subject performance' }) {
  if (!subjects?.length) return null;

  return (
    <section className={card} aria-label={title}>
      <div>
        <h2 className={sectionTitle}>{title}</h2>
        <p className={cn(muted, small, 'mt-1')}>Marks earned and proficiency for each subject.</p>
      </div>
      <div className="overflow-x-auto">
        <table className={table}>
          <thead>
            <tr>
              <th scope="col">Subject</th>
              <th scope="col" className={num}>
                Marks
              </th>
              <th scope="col" className={num}>
                Proficiency
              </th>
              {subjects.some((subject) => subject.attempts != null) && (
                <th scope="col" className={num}>
                  Papers
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {subjects.map((subject) => (
              <tr key={subject.subjectId}>
                <th scope="row" className="font-medium">
                  {subject.name}
                  {subject.code && subject.code !== subject.name ? (
                    <span className={cn(muted, small, 'ml-2')}>{subject.code}</span>
                  ) : null}
                </th>
                <td className={num}>
                  {subject.earnedMarks} / {subject.possibleMarks}
                </td>
                <td className={num}>{subject.proficiencyPercent}%</td>
                {subjects.some((entry) => entry.attempts != null) && (
                  <td className={num}>{subject.attempts ?? '—'}</td>
                )}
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
