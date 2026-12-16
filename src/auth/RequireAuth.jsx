import { Navigate, Outlet, useLocation } from 'react-router';

import { FullPageState } from '../components/FullPageState.jsx';
import { useAuth } from './useAuth.js';

export function RequireAuth() {
  const { status, user, profileStatus, profileError, logout } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageState loading title="Restoring Your Session" />;

  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (profileStatus === 'error') {
    return (
      <FullPageState
        title="We Couldn't Load Your Account"
        description={profileError?.message}
        action={
          <button type="button" className="btn btn-secondary" onClick={logout}>
            Sign out
          </button>
        }
      />
    );
  }

  if (!user) return <FullPageState loading title="Loading Your Workspace" />;

  return <Outlet />;
}
