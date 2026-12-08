import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { RichText } from '../../components/RichText.jsx';
import { QuestionMedia } from '../../features/attempts/AnswerWidgets.jsx';
import { formatDuration, pluralize } from '../../lib/format.js';
import { button, card, muted, page, pageHead, pageSubtitle, pageTitle } from '../../lib/ui.js';

export function PracticePaperPage() {
  const { id } = useParams();
  const paper = useQuery({
    queryKey: ['practice-paper', id],
    queryFn: async () => (await api.get(`/practice/${id}/paper`)).data,
  });

  if (paper.isPending) return <FullPageState loading title="Loading practice paper" />;

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>{paper.data?.title ?? 'Practice paper'}</h1>
          {paper.data && (
            <p className={pageSubtitle}>
              {pluralize(paper.data.questions.length, 'question')} ·{' '}
              {formatDuration(paper.data.durationMinutes)} · Preview
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/exam/exams" className={button('secondary')}>
            My papers
          </Link>
          {paper.data && (
            <Link to={`/exam/mock/${id}`} className={button('primary')}>
              Go to mock
            </Link>
          )}
        </div>
      </header>
      <ErrorNotice
        error={paper.error}
        title="Could not load the practice paper"
        onRetry={paper.refetch}
      />
      {paper.data && (
        <ol className="grid gap-3">
          {paper.data.questions.map((question, index) => (
            <li key={question.questionId} className={card}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">Question {index + 1}</h2>
                <span className={muted}>{pluralize(question.marks, 'mark')}</span>
              </div>
              <RichText html={question.stem} />
              <QuestionMedia media={question.media} optionsInImage={question.optionsInImage} />
              {!question.optionsInImage && question.options?.length > 0 && (
                <ol className="ml-6 list-[upper-alpha] space-y-2">
                  {question.options.map((option) => (
                    <li key={option.key}>
                      <RichText html={option.text} inline />
                      {option.image && <QuestionMedia media={[option.image]} />}
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
