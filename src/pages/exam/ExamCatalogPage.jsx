import { toPlainText } from '../../lib/rich-text.js';
import { ClipboardList, GraduationCap, Send } from 'lucide-react';
import { Link } from 'react-router';

import { isIndividual } from '../../config/organisation.js';
import { ApiError } from '../../api/client.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import {
  useApplyToExam,
  useEnrolMockExam,
  useExamCatalog,
} from '../../features/attempts/queries.js';
import { formatDateTime, formatDuration } from '../../lib/format.js';
import {
  badge,
  button,
  card,
  cn,
  codeChip,
  muted,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  small,
  tone,
} from '../../lib/ui.js';

export function ExamCatalogPage() {
  const toast = useToast();
  const catalog = useExamCatalog();
  const apply = useApplyToExam();
  const enrol = useEnrolMockExam();

  const exams = catalog.data?.exams ?? [];
  const mocks = catalog.data?.mocks ?? [];

  async function handleApply(examId) {
    try {
      await apply.mutateAsync({ examId });
      toast.success('Enrolled', 'You can open the exam from My papers when the window starts.');
    } catch (error) {
      toast.error(
        'Could not enrol',
        error instanceof ApiError ? error.message : 'Try again in a moment.',
      );
    }
  }

  async function handleEnrol(mockExamId) {
    try {
      await enrol.mutateAsync(mockExamId);
      toast.success('Enrolled', 'The mock exam is now in My exams.');
    } catch (error) {
      toast.error(
        'Could not enrol',
        error instanceof ApiError ? error.message : 'Try again in a moment.',
      );
    }
  }

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>{isIndividual ? 'Mock catalog' : 'Practice & apply'}</h1>
          <p className={pageSubtitle}>
            {isIndividual
              ? 'Take a Super Admin mock or build a practice paper using topics you choose.'
              : 'Enrol in open exams or mock practice papers. Find your papers under My papers.'}
          </p>
        </div>
        {isIndividual && (
          <Link to="/exam/practice/new" className={button('primary')}>
            Build a practice mock
          </Link>
        )}
      </header>

      <ErrorNotice
        error={catalog.error}
        title="Couldn't load the catalog"
        onRetry={catalog.refetch}
      />

      {catalog.isPending ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} label="Loading catalog" />
        </div>
      ) : (
        <>
          {!isIndividual && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold tracking-[-0.02em]">Scheduled exams</h2>
              {exams.length === 0 ? (
                <div className={card}>
                  <EmptyState
                    icon={ClipboardList}
                    title="No open exams"
                    description="When staff open self-enrolment on a published exam, it will show up here."
                  />
                </div>
              ) : (
                <ul className="flex flex-col gap-3">
                  {exams.map((exam) => (
                    <li key={exam.id} className={cn(card, 'gap-3')}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-[16px] font-[650]">{exam.title}</h3>
                          {exam.description ? (
                            <p className={cn(muted, small, 'mt-1 line-clamp-2')}>
                              {toPlainText(exam.description)}
                            </p>
                          ) : null}
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {(exam.subjectIds ?? []).map((subject) => (
                              <span key={subject.id} className={cn(codeChip, tone.blue)}>
                                {subject.code}
                              </span>
                            ))}
                          </div>
                          <p className={cn(muted, small, 'mt-2')}>
                            {formatDateTime(exam.scheduleStart)} →{' '}
                            {formatDateTime(exam.scheduleEnd)} ·{' '}
                            {formatDuration(exam.durationMinutes)}
                            {exam.totalMarks ? ` · ${exam.totalMarks} marks` : ''}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          {exam.assigned ? (
                            <>
                              <span className={cn(badge, tone.green)}>Enrolled</span>
                              <Link to={`/exam/${exam.id}`} className={button('primary', 'sm')}>
                                Open gate
                              </Link>
                            </>
                          ) : (
                            <button
                              type="button"
                              className={button('primary', 'sm')}
                              disabled={!exam.canApply || apply.isPending}
                              onClick={() => handleApply(exam.id)}
                            >
                              <Send size={14} aria-hidden="true" />
                              Enrol
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="flex flex-col gap-3">
            <h2 className="text-[15px] font-semibold tracking-[-0.02em]">Mock exams</h2>
            {mocks.length === 0 ? (
              <div className={card}>
                <EmptyState
                  icon={GraduationCap}
                  title="No mock exams open"
                  description="Published practice papers will appear here for one-click enrolment."
                />
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {mocks.map((mock) => (
                  <li key={mock.id} className={cn(card, 'gap-3')}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[16px] font-[650]">{mock.title}</h3>
                          {mock.personal && (
                            <span className={cn(badge, tone.blue)}>Private practice</span>
                          )}
                          {mock.listedOnLanding ? (
                            <span className={cn(badge, tone.green)}>On landing</span>
                          ) : null}
                        </div>
                        {mock.description ? (
                          <p className={cn(muted, small, 'mt-1 line-clamp-2')}>
                            {toPlainText(mock.description)}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(mock.subjectIds ?? []).map((subject) => (
                            <span key={subject.id} className={cn(codeChip, tone.blue)}>
                              {subject.code}
                            </span>
                          ))}
                        </div>
                        <p className={cn(muted, small, 'mt-2')}>
                          Start any time · {formatDuration(mock.durationMinutes)}
                          {mock.totalMarks ? ` · ${mock.totalMarks} marks` : ''}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {isIndividual && mock.price && (
                          <span className={cn(muted, small)}>
                            Listed price {formatPrice(mock.price)}
                          </span>
                        )}
                        {mock.locked ? (
                          <span className={cn(badge, tone.blue)}>Plan required</span>
                        ) : mock.enrolled ? (
                          <>
                            <span className={cn(badge, tone.green)}>Enrolled</span>
                            <Link to={`/exam/mock/${mock.id}`} className={button('primary', 'sm')}>
                              Open / retake
                            </Link>
                          </>
                        ) : (
                          <button
                            type="button"
                            className={button('primary', 'sm')}
                            disabled={!mock.canEnrol || enrol.isPending}
                            onClick={() => handleEnrol(mock.id)}
                          >
                            Enrol
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function formatPrice({ amountMinor, currency }) {
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits;
  return formatter.format(amountMinor / 10 ** digits);
}
