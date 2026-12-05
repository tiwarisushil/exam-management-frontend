import { Navigate, Outlet } from 'react-router';

import { WORKSPACE_ROLES } from '../config/brand.js';
import { homePathFor, PERMISSIONS, useAuth } from './AuthContext.jsx';

/** Staff AppShell: students are sent to the exam lobby. */
export function RequireStaff() {
  const { user } = useAuth();
  if (!WORKSPACE_ROLES.has(user?.role)) {
    return <Navigate to="/exam" replace />;
  }
  return <Outlet />;
}

/** Student ExamShell: staff are sent to their home. */
export function RequireStudent() {
  const { user, can } = useAuth();
  if (!can(PERMISSIONS.ATTEMPT_TAKE) || !['student', 'individual'].includes(user?.role)) {
    return <Navigate to={homePathFor(user)} replace />;
  }
  return <Outlet />;
}
