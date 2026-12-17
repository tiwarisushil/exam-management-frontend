import { ArrowLeft, Check, ClipboardList } from 'lucide-react';
import { OrganisationLogo } from '../components/OrganisationLogo.jsx';
import { SMARTTEST } from '../config/brand.js';
import './auth-layout.css';

const individualBrand = {
  ...SMARTTEST,
  description: 'Take mock exams, build practice tests, and track your results.',
};

export function AuthLayout({
  title,
  description,
  brand = individualBrand,
  logoUrl = brand === individualBrand ? SMARTTEST.logoUrl : undefined,
  appearance,
  footer,
  showHomeLink,
  children,
}) {
  return (
    <main className="auth-page" style={appearance}>
      <div className="auth-page__card">
        <aside className="auth-page__panel">
          <div
            className={
              brand === individualBrand
                ? 'auth-page__intro'
                : 'auth-page__intro auth-page__intro--workspace'
            }
          >
            {logoUrl && (
              <OrganisationLogo
                key={logoUrl}
                src={logoUrl}
                name={brand.name}
                className="auth-page__logo"
              />
            )}
            <p className="auth-page__panel-title">
              {brand.href ? (
                <a href={brand.href} aria-label={brand.name + ' home'}>
                  {brand.name}
                </a>
              ) : (
                brand.name
              )}
            </p>
            {brand.description && (
              <p className="auth-page__panel-description">{brand.description}</p>
            )}
          </div>
          <div className="auth-page__illustration" aria-hidden="true">
            <div className="auth-page__sheet">
              <ClipboardList size={25} strokeWidth={1.75} />
              <span>
                <Check size={14} />
              </span>
              <span>
                <Check size={14} />
              </span>
              <span>
                <i />
              </span>
            </div>
          </div>
        </aside>
        <section className="auth-page__content" aria-labelledby="auth-page-title">
          {logoUrl && (
            <OrganisationLogo
              key={logoUrl}
              src={logoUrl}
              name={brand.name}
              className="auth-page__logo auth-page__logo--mobile"
            />
          )}
          <div className="auth-page__heading">
            <h1 id="auth-page-title">{title}</h1>
            {description && <p>{description}</p>}
          </div>
          {children}
          {(footer || showHomeLink) && (
            <div className="auth-page__footer">
              {footer}
              {showHomeLink && (
                <a href="/" className="auth-page__home">
                  <ArrowLeft size={16} aria-hidden="true" /> Back to home
                </a>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
