import { LoaderCircle } from 'lucide-react';

export function Spinner({ size = 18, label = 'Loading' }) {
  return (
    <span
      className="inline-flex text-text-subtle"
      role={label ? 'status' : undefined}
      aria-label={label || undefined}
    >
      <LoaderCircle
        size={size}
        className="animate-spin-slow motion-reduce:animate-none"
        aria-hidden="true"
      />
    </span>
  );
}
