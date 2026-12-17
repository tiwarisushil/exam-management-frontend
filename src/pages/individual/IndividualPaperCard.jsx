import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Clock3, FileCheck2, RotateCcw, History, BookOpen } from 'lucide-react';
import { SubjectArt } from '../SubjectArt.jsx';
import { formatDateTime, formatDuration } from '../../lib/format.js';
import { ExamCardCountdown } from '../../features/exams/ExamCardCountdown.jsx';
import './individual-papers.css';

const labels = {
  live: 'In progress',
  retake: 'Completed',
  done: 'Submitted',
  open: 'Ready to start',
  upcoming: 'Upcoming',
  closed: 'Closed',
};

export function PaperCover({ exam }) {
  const [failed, setFailed] = useState(null);
  if (exam.thumbnailUrl && failed !== exam.thumbnailUrl)
    return (
      <img
        loading="lazy"
        src={exam.thumbnailUrl}
        onError={() => setFailed(exam.thumbnailUrl)}
        alt=""
      />
    );
  const practice = exam.canPreview;
  const title = exam.title.split(' · ')[0];
  return (
    <div className={'ip-cover ' + (practice ? 'ip-practice' : '')} aria-hidden="true">
      <div>
        <span>
          {practice ? 'Personal practice' : exam.kind === 'mock_exam' ? 'Mock test' : 'Exam'}
        </span>
        <strong>{title}</strong>
      </div>
      {practice ? (
        <BookOpen strokeWidth={1.5} />
      ) : (
        <SubjectArt name={/math|algebra/i.test(title) ? 'Algebra' : 'Statistics'} />
      )}
    </div>
  );
}

export function IndividualPaperCard({ exam, phase, href, cta }) {
  const { attempt, attemptCount, canPreview } = exam;
  const isMock = exam.kind === 'mock_exam';
  const finished = phase === 'retake' || phase === 'done';
  return (
    <article className="ls-card ip-card">
      <PaperCover exam={exam} />
      <div className="ip-body">
        <div className="ip-row">
          <span className={'ip-state ip-' + phase}>{labels[phase]}</span>
          {attemptCount > 0 && (
            <span>
              <History size={15} />
              {attemptCount} {attemptCount === 1 ? 'attempt' : 'attempts'}
            </span>
          )}
        </div>
        <h2>{exam.title}</h2>
        <div className="ip-facts">
          <span>
            <Clock3 size={16} />
            {formatDuration(exam.durationMinutes)}
          </span>
          <span>
            <FileCheck2 size={16} />
            {exam.totalMarks} {exam.totalMarks === 1 ? 'mark' : 'marks'}
          </span>
        </div>
        {!isMock && (
          <div className="text-sm">
            {formatDateTime(exam.scheduleStart)} – {formatDateTime(exam.scheduleEnd)}
            <ExamCardCountdown
              scheduleStart={exam.scheduleStart}
              scheduleEnd={exam.scheduleEnd}
              completed={finished}
            />
          </div>
        )}
        <div className="ip-bottom">
          {finished && attempt?.score != null && (
            <div className="ip-row">
              <span>
                Last score{' '}
                <strong>
                  {attempt.score} / {attempt.maxScore ?? exam.totalMarks}
                </strong>
              </span>
              {phase === 'retake' && attempt.attemptId && (
                <Link className="ls-link" to={'/exam/attempts/' + attempt.attemptId + '/done'}>
                  View result
                </Link>
              )}
            </div>
          )}
          <div className="ip-actions">
            {canPreview && (
              <Link className="ls-action ls-soft" to={'/exam/practice/' + exam.id + '/paper'}>
                View paper
              </Link>
            )}
            <Link className="ls-action" to={href}>
              {phase === 'retake' ? <RotateCcw size={16} /> : null}
              {phase === 'open' ? 'Start test' : cta}
              {phase !== 'retake' && <ArrowRight size={16} />}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
