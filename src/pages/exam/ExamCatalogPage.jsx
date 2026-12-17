import { GraduationCap } from 'lucide-react';
import { Link } from 'react-router';

import { isIndividual } from '../../config/organisation.js';
import { ApiError } from '../../api/client.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { CatalogPaperCard } from '../../features/exams/CatalogPaperCard.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { useEnrolMockExam, useExamCatalog } from '../../features/attempts/queries.js';
import {
  badge,
  button,
  card,
  cn,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  paperGrid,
  tone,
} from '../../lib/ui.js';

export function ExamCatalogPage() {
  const toast = useToast();
  const catalog = useExamCatalog();
  const enrol = useEnrolMockExam();

  const mocks = catalog.data?.mocks ?? [];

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
          <h1 className={pageTitle}>Mock Catalog</h1>
          <p className={pageSubtitle}>
            {isIndividual
              ? 'Take a Super Admin mock or build a practice paper using topics you choose.'
              : 'Enrol in mock practice papers. Assigned exams appear under My papers.'}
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
        title="Couldn't Load the Catalog"
        onRetry={catalog.refetch}
      />

      {catalog.isPending ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} label="Loading catalog" />
        </div>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-[15px] font-semibold tracking-[-0.02em]">Mock Exams</h2>
            {mocks.length === 0 ? (
              <div className={card}>
                <EmptyState
                  icon={GraduationCap}
                  title="No Mock Exams Open"
                  description="Published practice papers will appear here for one-click enrolment."
                />
              </div>
            ) : (
              <ul className={paperGrid}>
                {mocks.map((mock) => (
                  <li key={mock.id} className="min-w-0">
                    <CatalogPaperCard
                      paper={mock}
                      isMock
                      showPrice={isIndividual}
                      actions={
                        mock.locked ? (
                          mock.bundleId ? (
                            <Link
                              to={'/exam/bundles/' + mock.bundleId}
                              className={button('secondary', 'sm')}
                            >
                              Unlock Bundle
                            </Link>
                          ) : (
                            <span className={cn(badge, tone.blue)}>Unavailable</span>
                          )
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
                            {mock.trial ? 'Enrol for free trial' : 'Enrol'}
                          </button>
                        )
                      }
                    />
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
