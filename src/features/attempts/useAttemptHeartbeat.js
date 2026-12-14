import { useEffect, useState } from 'react';

import { attemptApi, directAttemptApi } from '../../api/endpoints.js';

const INTERVAL_MS = 35_000;

/** Poll status while the attempt is live — connectivity + timer sync. */
export function useAttemptHeartbeat(attemptId, { enabled = true, onStatus, directToken } = {}) {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [lastOkAt, setLastOkAt] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    function sync() {
      setOnline(navigator.onLine);
    }
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => {
    if (!enabled || !attemptId) return undefined;
    let cancelled = false;

    async function tick() {
      if (!navigator.onLine) {
        setOnline(false);
        return;
      }
      try {
        const { data } = await (directToken
          ? directAttemptApi.status(attemptId, directToken)
          : attemptApi.status(attemptId));
        if (cancelled) return;
        setLastOkAt(new Date());
        setError(null);
        setOnline(true);
        onStatus?.(data);
      } catch (caught) {
        if (cancelled) return;
        setError(caught);
      }
    }

    tick();
    const id = window.setInterval(tick, INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [attemptId, directToken, enabled, onStatus]);

  return { online, lastOkAt, error };
}
