import { Link } from 'react-router';
import { TestAccess } from './TestAccess.jsx';
import { money } from './bundle-price.js';

export function CatalogBundle({ bundle, guest, onStart, busy }) {
  const detail = '/exam/bundles/' + bundle.id;
  return (
    <article className="ls-card ls-series">
      {bundle.thumbnailUrl ? (
        <img src={bundle.thumbnailUrl} loading="lazy" alt="" />
      ) : (
        <div className="ls-pack">
          <span>{bundle.categories?.map((c) => c.name).join(' · ') || 'Practice'}</span>
          <strong>{bundle.tests.length} mock tests</strong>
          <span>
            {bundle.purchase ? 'Purchased' : money(bundle.amountMinor) + ' · Lifetime access'}
          </span>
        </div>
      )}
      <div className="ls-body">
        <h2>
          <Link to={detail}>{bundle.name}</Link>
        </h2>
        <ol>
          {bundle.tests.map((t) => {
            const path = detail + '?test=' + t.mockId;
            const unlocked = ['available', 'resume', 'trial'].includes(t.access);
            return (
              <li key={t.mockId}>
                <Link to={path}>{t.title}</Link>
                <div className="ls-row">
                  <TestAccess test={t} bundle={bundle} />
                  {unlocked ? (
                    <button
                      type="button"
                      className="ls-link"
                      disabled={busy}
                      onClick={() => onStart(t, bundle)}
                    >
                      {guest
                        ? 'Start Test'
                        : t.access === 'resume'
                          ? 'Resume'
                          : t.completed
                            ? 'Retake'
                            : t.access === 'trial'
                              ? 'Try free'
                              : 'Start test'}
                    </button>
                  ) : (
                    t.access !== 'hidden' && (
                      <Link className="ls-link" to={path}>
                        Unlock bundle
                      </Link>
                    )
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <Link className="ls-action" to={detail}>
          {bundle.purchase ? 'View my bundle' : 'View bundle · ' + money(bundle.amountMinor)}
        </Link>
      </div>
    </article>
  );
}
