import { useEffect, useState } from 'react';

/**
 * Display-only countdown from serverEndAt. Calls onExpire once when remaining hits 0.
 */
export function useExamTimer(serverEndAt, { onExpire, enabled = true } = {}) {
  const timer = useCountdownTo(serverEndAt, { enabled, onReach: onExpire });
  return {
    remainingMs: timer.remainingMs,
    expired: timer.reached,
    label: timer.label,
    urgent: timer.remainingMs != null && timer.remainingMs <= 5 * 60_000,
  };
}

/**
 * Live countdown to a target timestamp. Ticks while enabled and the target is in the future
 * (or until onReach fires once at zero).
 */
export function useCountdownTo(targetAt, { enabled = true, onReach } = {}) {
  const targetMs = targetAt ? new Date(targetAt).getTime() : null;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled || !targetMs) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [enabled, targetMs]);

  const remainingMs = targetMs == null ? null : Math.max(0, targetMs - now);
  const reached = remainingMs === 0;

  useEffect(() => {
    if (!enabled || !reached || !onReach) return;
    onReach();
  }, [enabled, reached, onReach]);

  return {
    now,
    remainingMs,
    reached,
    label: remainingMs == null ? '—' : formatCountdown(remainingMs),
  };
}

function formatCountdown(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}
