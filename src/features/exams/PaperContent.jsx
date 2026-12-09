import { RichText } from '../../components/RichText.jsx';
import { toPlainText } from '../../lib/rich-text.js';

function PaperImage({ image }) {
  return image?.url ? <img crossOrigin="anonymous" src={image.url} alt={image.alt ?? ''} /> : null;
}

function PaperQuestion({ entry, number }) {
  const { question, effectiveMarks, effectiveNegativeMarks } = entry;
  const options =
    question.type === 'true_false'
      ? [
          { key: 'true', text: 'True' },
          { key: 'false', text: 'False' },
        ]
      : question.options;
  const shortOptions = options?.every(
    (option) => !option.image && toPlainText(option.text).length <= 34,
  );

  return (
    <article className="question">
      <div className="question-heading">
        <strong>{number}.</strong>
        <div>
          <RichText html={question.stem} />
          {question.type === 'mcq_multi' && <em>Select all correct options.</em>}
        </div>
        <strong className="marks">
          [{effectiveMarks}]
          {effectiveNegativeMarks > 0 && (
            <span className="deduction">[-{effectiveNegativeMarks}]</span>
          )}
        </strong>
      </div>
      <div className="question-body">
        {question.media?.map((image, index) => (
          <PaperImage key={index} image={image} />
        ))}
        {!question.optionsInImage && options?.length > 0 && (
          <ol className={shortOptions ? 'options short' : 'options'}>
            {options.map((option, index) => (
              <li key={option.key}>
                <span>({String.fromCharCode(97 + index)})</span>
                <div>
                  <RichText html={option.text} inline />
                  <PaperImage image={option.image} />
                </div>
              </li>
            ))}
          </ol>
        )}
        {question.type === 'fill_blank' && <div className="answer-line" />}
      </div>
    </article>
  );
}

export function PaperContent({ exam }) {
  let number = 0;
  return (
    <main>
      <header className="block">
        <div className="paper-label">Question paper</div>
        <h1>{exam.title}</h1>
        <div className="specifications">
          <span>
            <b>Time allowed:</b> {exam.durationMinutes} minutes
          </span>
          <span>
            <b>Maximum marks:</b> {exam.totalMarks}
          </span>
        </div>
        <div className="candidate">
          <div>
            Name <span />
          </div>
          <div>
            Roll No. <span />
          </div>
        </div>
        {exam.description?.trim() && (
          <>
            <h3>Instructions</h3>
            <RichText className="instructions" html={exam.description} />
          </>
        )}
      </header>
      {exam.sections.flatMap((section) =>
        section.questions.map((entry, index) => (
          <div className="block" key={`${section.id}-${index}`}>
            {index === 0 && (
              <header>
                <div className="section-heading">
                  <h2>{section.title}</h2>
                </div>
                {section.instructions && <p className="instructions">{section.instructions}</p>}
              </header>
            )}
            <PaperQuestion entry={entry} number={++number} />
          </div>
        )),
      )}
    </main>
  );
}
