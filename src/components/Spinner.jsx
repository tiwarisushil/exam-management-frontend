import { LoaderCircle } from 'lucide-react';

export function Spinner({ size = 18, label = 'Loading' }) {
  return (
    <span className="inline-flex text-text-subtle" role="status" aria-label={label}>
      <LoaderCircle size={size} className="animate-spin-slow" aria-hidden="true" />
    </span>
  );
}
