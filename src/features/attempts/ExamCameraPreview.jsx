import { useCallback, useEffect, useRef, useState } from 'react';

import { button } from '../../lib/ui.js';

export function ExamCameraPreview({ autoStart = true } = {}) {
  const video = useRef(null);
  const stream = useRef(null);
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  function stopCamera() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }

  const startCamera = useCallback(async () => {
    setMessage('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage('Camera preview is unavailable in this browser or connection.');
      return;
    }
    setPending(true);
    try {
      const capture = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 180 }, facingMode: 'user' },
        audio: false,
      });
      if (!video.current) {
        capture.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = capture;
      video.current.srcObject = capture;
      setActive(true);
    } catch {
      if (video.current) setMessage('Camera access was unavailable. You can continue the exam.');
    } finally {
      if (video.current) setPending(false);
    }
  }, []);

  useEffect(() => {
    // Defer until the component survives React StrictMode's initial effect replay.
    const start = autoStart ? window.setTimeout(() => void startCamera(), 0) : undefined;
    return () => {
      window.clearTimeout(start);
      stopCamera();
    };
  }, [autoStart, startCamera]);

  return (
    <section
      className="mt-auto shrink-0 space-y-2 border-t border-border pt-3"
      aria-label="Camera preview"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold">Camera preview</h3>
        {active ? (
          <span role="status" className="text-xs font-medium text-text">
            Camera active
          </span>
        ) : (
          <button
            type="button"
            className={button('secondary', 'sm')}
            disabled={pending}
            onClick={startCamera}
          >
            {pending ? 'Requesting access' : 'Enable camera'}
          </button>
        )}
      </div>
      <video
        ref={video}
        hidden={!active}
        className="aspect-3/4 w-full max-w-40 rounded-md bg-surface-muted object-cover"
        autoPlay
        playsInline
        muted
        aria-label="Your local camera feed"
      />
      <p className="text-[11px] text-text-muted" role="status">
        {message || 'Camera video stays on this device.'}
      </p>
    </section>
  );
}
