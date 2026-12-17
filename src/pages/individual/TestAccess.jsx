import { CheckCircle2, LockKeyhole, PlayCircle, History, Clock3 } from 'lucide-react';
import { Link } from 'react-router';

const labels = {
  hidden: ['Unavailable', LockKeyhole, 'locked'],
  resume: ['In progress', Clock3, 'open'],
  used: ['Trial used', History, 'locked'],
  locked: ['Locked', LockKeyhole, 'locked'],
  trial: ['Free trial', PlayCircle, 'trial'],
  purchased: ['Purchased', CheckCircle2, 'open'],
  available: ['Available', CheckCircle2, 'open'],
};

export function TestAccess({ test, bundle, mock }) {
  const access = test?.access;
  const locked = mock ? mock.locked : access === 'bundle_required' || access === 'plan_required';
  const key =
    access === 'hidden' || access === 'resume'
      ? access
      : locked
        ? test?.trial && test?.completed
          ? 'used'
          : 'locked'
        : bundle?.purchase
          ? 'purchased'
          : (mock ? mock.trial : access === 'trial')
            ? 'trial'
            : 'available';
  const [label, Icon, tone] = labels[key];
  return (
    <span className={'ls-access ls-access-' + tone}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}

export function IncludedTests({ bundle, except }) {
  const tests = bundle.tests.filter((t) => t.mockId !== except);
  if (!tests.length) return null;
  return (
    <div className="ls-included">
      <h4>{except ? 'Also in this bundle' : 'Included tests'}</h4>
      <ul>
        {tests.slice(0, except ? 2 : 3).map((t) => (
          <li key={t.mockId}>
            <Link to={'/exam/bundles/' + bundle.id + '?test=' + t.mockId}>{t.title}</Link>
            <TestAccess test={t} bundle={bundle} />
          </li>
        ))}
      </ul>
      {tests.length > (except ? 2 : 3) && (
        <Link className="ls-link" to={'/exam/bundles/' + bundle.id}>
          See all {bundle.tests.length} tests →
        </Link>
      )}
    </div>
  );
}
