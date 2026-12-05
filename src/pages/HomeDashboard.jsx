import { useAuth } from '../auth/AuthContext.jsx';
import { DashboardPage } from './DashboardPage.jsx';
import { ModeratorDashboardPage } from './ModeratorDashboardPage.jsx';

/** The Dashboard entry: moderators get their own overview, everyone else the teacher one. */
export function HomeDashboard() {
  const { user } = useAuth();
  return user.role === 'moderator' ? <ModeratorDashboardPage /> : <DashboardPage />;
}
