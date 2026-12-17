import { AuthLayout } from './AuthLayout.jsx';
import { PasswordSignInForm } from './PasswordSignInForm.jsx';
import { SMARTTEST } from '../config/brand.js';

const platformBrand = {
  name: SMARTTEST.name,
  description: 'Manage organisations, pricing, and billing.',
};

export function PlatformLogin({ onSubmit, busy, message }) {
  return (
    <AuthLayout
      title="Super Admin Sign-In"
      description="Use your platform email and password."
      brand={platformBrand}
      logoUrl={SMARTTEST.logoUrl}
      showHomeLink
    >
      <PasswordSignInForm
        onSubmit={onSubmit}
        busy={busy}
        error={message}
        submitLabel="Sign in to platform"
      />
    </AuthLayout>
  );
}
