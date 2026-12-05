import { Navigate, Outlet, useLocation } from 'react-router';

import { FullPageState } from '../components/FullPageState.jsx';
import { useAuth } from './AuthContext.jsx';

export function RequireAuth() {
  const { status, user, profileStatus, profileError, logout } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageState loading title="Restoring your session" />;

  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (profileStatus === 'error') {
    return (
      <FullPageState
        title="We couldn't load your account"
        description={profileError?.message}
        action={
          <button type="button" className="btn btn-secondary" onClick={logout}>
            Back to login
          </button>
        }
      />
    );
  }

  if (!user) return <FullPageState loading title="Loading your workspace" />;

  return <Outlet />;
}
