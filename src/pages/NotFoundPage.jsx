import { Compass } from 'lucide-react';
import { Link } from 'react-router';

import { homePathFor, useAuth } from '../auth/AuthContext.jsx';
import { Breadcrumbs } from '../layout/Breadcrumbs.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { button, card, page } from '../lib/ui.js';

export function NotFoundPage() {
  const { user } = useAuth();
  const homePath = user ? homePathFor(user) : '/';
  const area = !user ? 'auth' : homePath === '/exam' ? 'learner' : 'staff';
  return (
    <div className={page}>
      <Breadcrumbs area={area} homePath={homePath} />
      <div className={card}>
        <EmptyState
          icon={Compass}
          title="Page not found"
          description="The link may be wrong, or the page has moved."
          action={
            <Link to={homePath} className={button('primary')}>
              Go to home
            </Link>
          }
        />
      </div>
    </div>
  );
}
