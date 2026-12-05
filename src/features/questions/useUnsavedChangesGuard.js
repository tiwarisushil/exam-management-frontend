import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';

/**
 * Blocks in-app navigation and tab close while the editor has unsaved work.
 *
 * The blocker reads a ref rather than the `dirty` prop: after a successful
 * save the page navigates in the same tick, before React has re-rendered with
 * `dirty = false`. `markClean()` clears the ref synchronously so that
 * navigation is not mistaken for abandoning unsaved changes.
 */
export function useUnsavedChangesGuard(dirty) {
  const dirtyRef = useRef(dirty);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirtyRef.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!dirty) return undefined;

    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const markClean = useCallback(() => {
    dirtyRef.current = false;
  }, []);

  return { blocker, markClean };
}
