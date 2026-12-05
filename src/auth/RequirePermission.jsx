import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet } from 'react-router';

import { EmptyState } from '../components/EmptyState.jsx';
import { homePathFor, useAuth } from './AuthContext.jsx';

/** Route guard for a capability. The server enforces it too; this keeps the UI honest. */
export function RequirePermission({ permission }) {
  const { can, user } = useAuth();

  if (can(permission)) return <Outlet />;

  return (
    <div className="page page-narrow">
      <div className="card">
        <EmptyState
          icon={ShieldAlert}
          title="You don't have access to this page"
          description="Your role does not include this area. Ask an administrator if you think it should."
          action={
            <Link to={homePathFor(user)} className="btn btn-secondary">
              Go to your home page
            </Link>
          }
        />
      </div>
    </div>
  );
}

/** "/" sends each role to its own home. */
export function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={homePathFor(user)} replace />;
}
