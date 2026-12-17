import { BundleGrid } from './BundlePages.jsx';
import { TestAccess, IncludedTests } from './TestAccess.jsx';
import { PaperCover } from './IndividualPaperCard.jsx';
import { useLoginAction } from './useLoginAction.js';
import { useState } from 'react';
import { ArrowRight, Clock3, FileCheck2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { useExamCatalog, useEnrolMockExam } from '../../features/attempts/queries.js';
import { useBundles } from './useBundles.js';
import { money } from './bundle-price.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { page } from '../../lib/ui.js';
import { ExamIcon } from '../../components/ExamIcon.jsx';

export default function LearnerStore({ home = false }) {
  const bundles = useBundles('');
  const { guest } = bundles;
  if (!home) return <MockPreview bundles={bundles} />;
  const groups = bundles.data ?? [];
  const categories = new Map(groups.flatMap((b) => (b.categories ?? []).map((c) => [c.id, c])));
  return (
    <div className={page + ' ls-home'}>
      <section className="ls-hero">
        <div>
          <span className="ls-eyebrow">Mock test series</span>
          <h1>
            Practise for your <em>next exam.</em>
          </h1>
          <p>Take a timed mock test, review your score and see where to improve.</p>
          <div className="flex flex-wrap gap-3">
            <Link className="ls-action" to="/exam/bundles?access=trial">
              Explore free trials <ArrowRight size={17} />
            </Link>
            <Link className="ls-action ls-soft" to={guest ? '/exam/bundles' : '/exam/exams'}>
              {guest ? 'Explore bundles' : 'My papers'}
            </Link>
          </div>
        </div>
        <img src="/exam-sprint.png" alt="" />
      </section>
      {!!categories.size && (
        <>
          <div className="ls-row">
            <h2>Select your exam</h2>
            <Link to="/exam/bundles">All bundles →</Link>
          </div>
          <div className="ls-exams">
            {[...categories.values()].map((c) => (
              <Link key={c.id} to={'/exam/bundles?exam=' + c.id}>
                <ExamIcon size={34} icon={c.icon} />
                <span>{c.name}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </>
      )}
      <div className="ls-row">
        <h2>Featured bundles</h2>
        <Link to="/exam/bundles">View all →</Link>
      </div>

      <ErrorNotice error={bundles.error} title="Could not load bundles" onRetry={bundles.refetch} />
      {bundles.isPending ? (
        <p role="status">Loading bundles…</p>
      ) : (
        <BundleGrid rows={groups.slice(0, 3)} />
      )}
      {bundles.isSuccess && !groups.length && (
        <p>No bundles are available for your academic profile.</p>
      )}
    </div>
  );
}

function MockPreview({ bundles }) {
  const { guest } = bundles;
  const session = useExamCatalog({ enabled: !guest });
  const catalog = guest ? { ...bundles, data: { mocks: bundles.mocks } } : session;
  const enrol = useEnrolMockExam();
  const { mockExamId } = useParams();
  const [notice, setNotice] = useState(null);
  const navigate = useNavigate();
  const groups = bundles.data ?? [];
  const mock = catalog.data?.mocks?.find((m) => m.id === mockExamId);
  const matches = groups.filter((b) => b.tests.some((t) => t.mockId === mockExamId));
  const bundle =
    matches.find((b) => b.id === mock?.bundleId) ?? matches.find((b) => b.purchase) ?? matches[0];
  const test = bundle?.tests.find((t) => t.mockId === mockExamId);
  const loginFor = useLoginAction(!guest && session.isSuccess && bundles.isSuccess, (action) => {
    if (action.type !== 'start') return;
    const m = session.data.mocks.find((row) => row.id === action.mockId);
    if (!m || m.locked || (!m.enrolled && !m.canEnrol)) {
      setNotice(
        'This test is no longer available to start for free. Check your test access below.',
      );
      return;
    }
    const group = groups.find(
      (b) => b.id === action.bundleId && b.tests.some((t) => t.mockId === m.id),
    );
    if (
      action.bundleId &&
      !group?.tests.some(
        (t) => t.mockId === m.id && ['available', 'trial', 'resume'].includes(t.access),
      )
    ) {
      setNotice('This test is locked in the selected bundle.');
      return;
    }
    const go = () =>
      navigate('/exam/mock/' + m.id + (group ? '?bundle=' + group.id : ''), {
        replace: !!mockExamId,
      });
    if (m.enrolled) go();
    else enrol.mutate({ mockId: m.id, bundleId: group?.id }, { onSuccess: go });
  });
  return (
    <div className={page}>
      {notice && <p role="status">{notice}</p>}
      <Link to="/exam/bundles">← Explore Bundles</Link>
      <header>
        <h1>Mock test details</h1>
      </header>
      {(guest ? [catalog] : [catalog, bundles]).map((q, i) => (
        <ErrorNotice
          key={i}
          error={q.error}
          title={i ? 'Could not load bundles' : 'Could not load tests'}
          onRetry={q.refetch}
        />
      ))}
      <ErrorNotice error={enrol.error} title="Could not open test" />
      {catalog.isPending || bundles.isPending ? (
        <p role="status">Loading tests…</p>
      ) : !mock ? (
        <p>This test is unavailable.</p>
      ) : (
        <MockCard m={mock} b={bundle} t={test} guest={guest} enrol={enrol} loginFor={loginFor} />
      )}
    </div>
  );
}

function MockCard({ m, b, t, guest, enrol, loginFor }) {
  const navigate = useNavigate();
  const detail = b && '/exam/bundles/' + b.id + '?test=' + m.id;
  const url = '/exam/mock/' + m.id + (b ? '?bundle=' + b.id : '');
  return (
    <article className="ls-card max-w-md">
      <PaperCover exam={{ ...m, kind: 'mock_exam', canPreview: m.personal }} />
      <div className="ls-body">
        <div className="ls-test-name">
          <TestAccess test={t} bundle={b} mock={m} />
          <h3>{m.title}</h3>
        </div>
        <div className="ip-facts">
          <span>
            <Clock3 size={16} />
            {m.durationMinutes} min
          </span>
          <span>
            <FileCheck2 size={16} />
            {m.totalMarks} marks
          </span>
        </div>
        {detail && (
          <Link className="ls-link" to={detail}>
            {b.name} →
          </Link>
        )}
        {b && <IncludedTests bundle={b} except={m.id} />}
        {guest && !m.locked ? (
          <button
            className="ls-action"
            onClick={() => loginFor({ type: 'start', mockId: m.id, bundleId: b?.id })}
          >
            Start Test <ArrowRight size={16} />
          </button>
        ) : m.locked ? (
          detail ? (
            <Link className="ls-action" to={detail}>
              Unlock bundle · {money(b.amountMinor)}
            </Link>
          ) : (
            <span>Unavailable</span>
          )
        ) : (
          <button
            className="ls-action"
            disabled={enrol.isPending || (!m.enrolled && !m.canEnrol)}
            onClick={() =>
              m.enrolled
                ? navigate(url)
                : enrol.mutate(
                    { mockId: m.id, bundleId: b?.id },
                    { onSuccess: () => navigate(url) },
                  )
            }
          >
            {t?.access === 'resume'
              ? 'Resume test'
              : m.trial
                ? 'Try free'
                : t?.completed
                  ? 'Retake test'
                  : 'Open test'}{' '}
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </article>
  );
}
