import { useCallback, useEffect, useRef, useState } from 'react';

/** Coalesce fullscreen exit + tab hide from one Ctrl+Tab into a single warning. */
const VIOLATION_COOLDOWN_MS = 1_800;
/** Ignore focus blips right after Start/Resume mounts the paper. */
const ARM_DELAY_MS = 1_200;

/**
 * Soft exam-day client lockdown: require live fullscreen, detect tab switches,
 * and block inspect/clipboard. Deterrent only — browsers can still leave the page.
 */
export function useExamLockdown({
  enabled = false,
  onIntegrityViolation,
  /** @deprecated use onIntegrityViolation */
  onExitFullscreen,
} = {}) {
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(getFullscreenElement()));
  const [devtoolsSuspected, setDevtoolsSuspected] = useState(false);
  const wasFullscreenRef = useRef(Boolean(getFullscreenElement()));
  const intentionalExitRef = useRef(false);
  const armedAtRef = useRef(0);
  const lastViolationAtRef = useRef(0);
  const onViolationRef = useRef(onIntegrityViolation ?? onExitFullscreen);
  onViolationRef.current = onIntegrityViolation ?? onExitFullscreen;

  const emitViolation = useCallback((type) => {
    if (intentionalExitRef.current) return;
    if (Date.now() < armedAtRef.current) return;
    const now = Date.now();
    if (now - lastViolationAtRef.current < VIOLATION_COOLDOWN_MS) return;
    lastViolationAtRef.current = now;
    onViolationRef.current?.({ type });
  }, []);

  const enterFullscreen = useCallback(async () => {
    intentionalExitRef.current = false;
    const root = document.documentElement;
    if (!root) return false;
    if (getFullscreenElement()) {
      wasFullscreenRef.current = true;
      setIsFullscreen(true);
      return true;
    }
    try {
      if (root.requestFullscreen) await root.requestFullscreen();
      else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen();
      else if (root.msRequestFullscreen) await root.msRequestFullscreen();
      const active = Boolean(getFullscreenElement());
      wasFullscreenRef.current = active;
      setIsFullscreen(active);
      return active;
    } catch {
      setIsFullscreen(Boolean(getFullscreenElement()));
      return false;
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    intentionalExitRef.current = true;
    if (!getFullscreenElement()) {
      setIsFullscreen(false);
      return;
    }
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      else if (document.msExitFullscreen) await document.msExitFullscreen();
    } catch {
      // ignore
    } finally {
      setIsFullscreen(Boolean(getFullscreenElement()));
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      // Keep whatever fullscreen Start already opened — do NOT exit here.
      setIsFullscreen(Boolean(getFullscreenElement()));
      setDevtoolsSuspected(false);
      return undefined;
    }

    armedAtRef.current = Date.now() + ARM_DELAY_MS;
    wasFullscreenRef.current = Boolean(getFullscreenElement());
    setIsFullscreen(wasFullscreenRef.current);

    function syncFullscreen() {
      const active = Boolean(getFullscreenElement());
      const leftFullscreen = wasFullscreenRef.current && !active;
      wasFullscreenRef.current = active;
      setIsFullscreen(active);

      if (active) {
        intentionalExitRef.current = false;
        return;
      }

      if (leftFullscreen) {
        emitViolation('fullscreen_exit');
      }
    }

    function onVisibilityChange() {
      if (document.hidden) {
        emitViolation('tab_switch');
      }
    }

    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, emitViolation]);

  useEffect(() => {
    if (!enabled) return undefined;

    function blockEvent(event) {
      event.preventDefault();
      event.stopPropagation();
    }

    function onKeyDown(event) {
      if (isBlockedInspectShortcut(event) || isBlockedClipboardShortcut(event)) {
        blockEvent(event);
      }
    }

    document.addEventListener('contextmenu', blockEvent, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('paste', blockEvent, true);
    document.addEventListener('copy', blockEvent, true);
    document.addEventListener('cut', blockEvent, true);

    return () => {
      document.removeEventListener('contextmenu', blockEvent, true);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('paste', blockEvent, true);
      document.removeEventListener('copy', blockEvent, true);
      document.removeEventListener('cut', blockEvent, true);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;

    const id = window.setInterval(() => {
      setDevtoolsSuspected(detectDevtoolsOpen());
      const active = Boolean(getFullscreenElement());
      if (active !== wasFullscreenRef.current) {
        const left = wasFullscreenRef.current && !active;
        wasFullscreenRef.current = active;
        setIsFullscreen(active);
        if (left) emitViolation('fullscreen_exit');
      } else {
        setIsFullscreen(active);
      }
    }, 800);

    return () => window.clearInterval(id);
  }, [enabled, emitViolation]);

  return {
    isFullscreen,
    /** Always true while the attempt is live and not actually fullscreen. */
    needsFullscreen: enabled && !isFullscreen,
    devtoolsSuspected: enabled && isFullscreen && devtoolsSuspected,
    enterFullscreen,
    exitFullscreen,
  };
}

function getFullscreenElement() {
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.msFullscreenElement ||
    null
  );
}

function isBlockedInspectShortcut(event) {
  const key = event.key?.toLowerCase?.() ?? '';
  const code = event.code;

  if (key === 'f12' || code === 'F12') return true;

  if ((event.ctrlKey || event.metaKey) && event.shiftKey) {
    if (key === 'i' || key === 'j' || key === 'c' || key === 'k') return true;
  }

  if ((event.ctrlKey || event.metaKey) && (key === 'u' || key === 's')) return true;

  if ((event.ctrlKey || event.metaKey) && event.shiftKey && key === 'p') return true;

  return false;
}

function isBlockedClipboardShortcut(event) {
  const key = event.key?.toLowerCase?.() ?? '';
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return false;
  if (key === 'v' || key === 'c' || key === 'x') return true;
  if (event.shiftKey && (key === 'insert' || event.code === 'Insert')) return true;
  return false;
}

function detectDevtoolsOpen() {
  const widthGap = window.outerWidth - window.innerWidth;
  const heightGap = window.outerHeight - window.innerHeight;
  return widthGap > 160 || heightGap > 160;
}

/** Call from a click handler (e.g. Start exam) so the browser allows fullscreen. */
export async function requestExamFullscreen() {
  const root = document.documentElement;
  if (!root) return false;
  if (getFullscreenElement()) return true;
  try {
    if (root.requestFullscreen) await root.requestFullscreen();
    else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen();
    else if (root.msRequestFullscreen) await root.msRequestFullscreen();
    return Boolean(getFullscreenElement());
  } catch {
    return false;
  }
}
