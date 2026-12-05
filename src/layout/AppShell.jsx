import { Outlet } from 'react-router';
import { homePathFor, useAuth } from '../auth/AuthContext.jsx';
import { Sidebar } from './Sidebar.jsx';
import { WorkspaceShell } from './WorkspaceShell.jsx';

export function AppShell() {
  const { user } = useAuth();
  return (
    <WorkspaceShell
      breadcrumbArea="staff"
      breadcrumbHome={homePathFor(user)}
      renderSidebar={(props) => <Sidebar {...props} />}
    >
      <Outlet />
    </WorkspaceShell>
  );
}
