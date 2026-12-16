import { useCallback, useEffect, useRef, useState } from 'react';

import { attemptApi, directAttemptApi } from '../../api/endpoints.js';
import { clearDraft, readDraft, writeDraft } from './draft-store.js';

const DEBOUNCE_MS = 1_500;

/**
 * Local answer map + debounced Redis autosave + IndexedDB draft.
 * Prefer server savedAnswers on first hydrate; keep dirty local edits on top.
 */
export function useAutosave(
  attemptId,
  { currentId, initialAnswers = [], enabled = true, ready = false, directToken } = {},
) {
  const [answers, setAnswers] = useState({});
  const [flaggedIds, setFlaggedIds] = useState(() => new Set());
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | offline | error
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const clock = useRef(new Map());
  const tick = useRef(null);
  const pendingTimes = useRef(new Map());
  useEffect(() => {
    if (!currentId || !enabled || !ready) return;
    let start = performance.now();
    let active = !document.hidden;
    const record = () => {
      const now = performance.now();
      const seconds =
        clock.current.get(currentId) ??
        initialAnswers.find((r) => r.questionId === currentId)?.timeSpentSeconds ??
        0;
      clock.current.set(currentId, seconds + (active ? (now - start) / 1000 : 0));
      if (active) pendingTimes.current.set(currentId, Math.round(clock.current.get(currentId)));
      start = now;
      active = !document.hidden;
    };
    tick.current = record;
    document.addEventListener('visibilitychange', record);
    const interval = window.setInterval(() => {
      if (active && navigator.onLine) flushRef.current?.();
    }, 30000);
    return () => {
      record();
      tick.current = null;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', record);
    };
  }, [currentId, enabled, ready, initialAnswers]);
  const dirtyRef = useRef(new Map());
  const lastEditTime = useRef(0);
  const answersRef = useRef(answers);
  const flaggedRef = useRef(flaggedIds);
  const hydratedRef = useRef(false);
  const timerRef = useRef(null);
  const flushInFlight = useRef(null);
  const flushRef = useRef(null);
  const mountedRef = useRef(false);

  // Hydrate once from server list + IndexedDB after the paper is loaded.
  useEffect(() => {
    if (!attemptId || !ready || hydratedRef.current) return;
    let cancelled = false;

    (async () => {
      const fromServer = mapFromList(initialAnswers);
      const draft = await readDraft(attemptId);
      if (cancelled) return;

      const merged = { ...fromServer };
      const serverById = new Map(initialAnswers.map((row) => [row.questionId, row]));
      if (draft?.answers) {
        for (const questionId of draft.dirtyIds ?? []) {
          const serverEntry = serverById.get(questionId);
          const serverTime = serverEntry?.savedAt ? new Date(serverEntry.savedAt).getTime() : 0;
          const draftTime = Date.parse(draft.editedAt?.[questionId] ?? draft.clientSavedAt) || 0;
          if (!dirtyRef.current.has(questionId) && draftTime > serverTime) {
            merged[questionId] = draft.answers[questionId];
            dirtyRef.current.set(questionId, draftTime);
            lastEditTime.current = Math.max(lastEditTime.current, draftTime);
          }
        }
      }
      for (const questionId of dirtyRef.current.keys()) {
        if (Object.hasOwn(answersRef.current, questionId)) {
          merged[questionId] = answersRef.current[questionId];
        }
      }

      const flags = new Set(draft?.flaggedIds ?? []);
      hydratedRef.current = true;
      setAnswers(merged);
      answersRef.current = merged;
      setFlaggedIds(flags);
      flaggedRef.current = flags;
      if (dirtyRef.current.size > 0) flushRef.current?.();
    })();

    return () => {
      cancelled = true;
    };
    // initialAnswers is captured when ready flips true (paper loaded once).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId, ready]);

  const persistDraft = useCallback(async () => {
    if (!attemptId) return;
    await writeDraft(attemptId, {
      answers: answersRef.current,
      clientSavedAt: new Date().toISOString(),
      dirtyIds: [...dirtyRef.current.keys()],
      editedAt: Object.fromEntries(
        [...dirtyRef.current].map(([id, time]) => [id, new Date(time).toISOString()]),
      ),
      flaggedIds: [...flaggedRef.current],
    });
  }, [attemptId]);

  const flush = useCallback(async () => {
    if (!attemptId || !enabled) return { ok: false };
    if (flushInFlight.current) return flushInFlight.current;
    tick.current?.();
    const edits = [...dirtyRef.current].slice(0, 100);
    const timing = [...pendingTimes.current]
      .slice(0, 100)
      .map(([questionId, seconds]) => ({ questionId, seconds }));
    if (edits.length === 0 && !timing.length) return { ok: true };

    const payload = {
      timing,
      answers: edits.map(([questionId, editedAt]) => ({
        questionId,
        value: answersRef.current[questionId] ?? null,
        savedAt: new Date(editedAt).toISOString(),
      })),
      clientSavedAt: new Date().toISOString(),
    };

    setSaveState(navigator.onLine ? 'saving' : 'offline');

    const run = (async () => {
      let retry = true;
      try {
        if (!navigator.onLine) {
          retry = false;
          await persistDraft();
          setSaveState('offline');
          return { ok: false };
        }
        const { data } = await (directToken
          ? directAttemptApi.saveAnswers(attemptId, payload, directToken)
          : attemptApi.saveAnswers(attemptId, payload));
        for (const { questionId, seconds } of timing)
          if (pendingTimes.current.get(questionId) === seconds)
            pendingTimes.current.delete(questionId);
        for (const [id, editedAt] of edits) {
          if (dirtyRef.current.get(id) === editedAt) dirtyRef.current.delete(id);
        }
        setLastSavedAt(data?.savedAt ?? payload.clientSavedAt);
        setSaveState(dirtyRef.current.size ? 'idle' : 'saved');
        await persistDraft();
        return { ok: true };
      } catch (error) {
        retry = navigator.onLine && (!error?.status || error.status === 429 || error.status >= 500);
        await persistDraft();
        setSaveState(navigator.onLine ? 'error' : 'offline');
        return { ok: false, error };
      } finally {
        flushInFlight.current = null;
        if (retry && mountedRef.current && dirtyRef.current.size > 0) {
          if (timerRef.current) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => flushRef.current?.(), DEBOUNCE_MS);
        }
      }
    })();

    flushInFlight.current = run;
    return run;
  }, [attemptId, directToken, enabled, persistDraft]);

  flushRef.current = flush;

  const scheduleFlush = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => flushRef.current?.(), DEBOUNCE_MS);
  }, []);

  const setAnswer = useCallback(
    (questionId, value) => {
      if (!enabled) return;
      const next = { ...answersRef.current, [questionId]: value };
      answersRef.current = next;
      setAnswers(next);
      const editTime = Math.max(Date.now(), lastEditTime.current + 1);
      lastEditTime.current = editTime;
      dirtyRef.current.set(questionId, editTime);
      setSaveState('idle');
      persistDraft();
      scheduleFlush();
    },
    [enabled, persistDraft, scheduleFlush],
  );

  const flushNow = useCallback(async () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    tick.current?.();
    while (dirtyRef.current.size > 0 || pendingTimes.current.size > 0) {
      const { ok, error } = await flush();
      if (error?.code === 'ATTEMPT_NOT_IN_PROGRESS' || error?.code === 'ATTEMPT_TIME_UP') {
        // The server has closed the paper. Let the submit endpoint return its final state.
        return;
      }
      if (!ok && !dirtyRef.current.size) return;
      if (!ok) {
        throw (
          error ?? new Error('Your latest answers could not be saved. Reconnect and try again.')
        );
      }
    }
  }, [flush]);

  useEffect(() => {
    function onOnline() {
      if (dirtyRef.current.size > 0) flushRef.current?.();
    }
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const toggleFlag = useCallback(
    (questionId) => {
      if (!enabled || !questionId) return;
      const next = new Set(flaggedRef.current);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      flaggedRef.current = next;
      setFlaggedIds(next);
      persistDraft();
    },
    [enabled, persistDraft],
  );

  const discardDraft = useCallback(async () => {
    dirtyRef.current.clear();
    flaggedRef.current = new Set();
    setFlaggedIds(new Set());
    if (attemptId) await clearDraft(attemptId);
  }, [attemptId]);

  return {
    answers,
    setAnswer,
    flaggedIds,
    toggleFlag,
    saveState,
    lastSavedAt,
    flushNow,
    discardDraft,
    dirtyCount: dirtyRef.current.size,
  };
}

function mapFromList(list) {
  const map = {};
  for (const row of list ?? []) {
    if (row?.questionId != null) map[row.questionId] = row.value;
  }
  return map;
}
