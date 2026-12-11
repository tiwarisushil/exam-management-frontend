import { AuthLayout } from './AuthLayout.jsx';
import { PasswordSignInForm } from './PasswordSignInForm.jsx';

const platformBrand = {
  name: 'Platform admin',
  description: 'Manage organisations, pricing, and billing.',
};

export function PlatformLogin({ onSubmit, busy, message }) {
  return (
    <AuthLayout
      title="Super Admin sign-in"
      description="Use your platform email and password."
      brand={platformBrand}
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
