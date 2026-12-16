import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { useStudentInsights } from '../../features/insights/queries.js';
import { StudentReport } from '../../features/insights/StudentReport.jsx';
import { KindToggle, LoadingBlock, PageHeader, PeriodSelect } from '../../features/insights/ui.jsx';
import { useBreadcrumbTitle } from '../../layout/breadcrumb-title.js';
import { page } from '../../lib/ui.js';

function useFilters() {
  const [kind, setKind] = useState('all');
  const [days, setDays] = useState(90);
  return { kind, setKind, days, setDays };
}

function Filters({ kind, setKind, days, setDays }) {
  return (
    <>
      <KindToggle value={kind} onChange={setKind} />
      <PeriodSelect value={days} onChange={setDays} />
    </>
  );
}

export function StudentAnalyticsPage() {
  const { id } = useParams();
  const filters = useFilters();
  const query = useStudentInsights(id, { kind: filters.kind, days: filters.days });
  const student = query.data?.student;
  useBreadcrumbTitle(student?.name);
  const context = student
    ? [student.registrationNumber, student.batch && 'Batch ' + student.batch, ...student.classes]
        .filter(Boolean)
        .join(' · ')
    : undefined;
  return (
    <div className={page + ' min-w-0'} aria-busy={query.isFetching}>
      <PageHeader eyebrow="Student" title={student?.name ?? 'Student analytics'} subtitle={context}>
        <Filters {...filters} />
      </PageHeader>
      <ErrorNotice
        error={query.error}
        title="Could not load student analytics"
        onRetry={query.refetch}
      />
      {query.isPending && <LoadingBlock />}
      {query.data && <StudentReport data={query.data} />}
      <p className="text-xs text-text-muted">
        Looking for another student?{' '}
        <Link className="underline" to="/analytics?tab=students">
          Back to all students
        </Link>
      </p>
    </div>
  );
}

export function MyAnalyticsPage() {
  const filters = useFilters();
  const query = useStudentInsights(null, { kind: filters.kind, days: filters.days });
  return (
    <div className={page + ' min-w-0'} aria-busy={query.isFetching}>
      <PageHeader title="My analytics" subtitle="How you are doing across your published results.">
        <Filters {...filters} />
      </PageHeader>
      <ErrorNotice
        error={query.error}
        title="Could not load your analytics"
        onRetry={query.refetch}
      />
      {query.isPending && <LoadingBlock />}
      {query.data && <StudentReport data={query.data} self />}
    </div>
  );
}
