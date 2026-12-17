import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { actionLoginHref, takeLoginAction } from './login-action.js';

export function useLoginAction(ready, run) {
  const location = useLocation();
  const handled = useRef(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!ready || handled.current === location.key) return;
    const pending = takeLoginAction(location);
    if (!pending) return;
    handled.current = location.key;
    navigate(pending.clean, { replace: true, preventScrollReset: true });
    if (pending.action) run?.(pending.action);
  }, [location, navigate, ready, run]);
  return (action) => window.location.assign(actionLoginHref(location, action));
}
