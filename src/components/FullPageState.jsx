import { Spinner } from './Spinner.jsx';

export function FullPageState({ loading = false, title, description, action }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-2.5 p-6 text-center">
      {loading && <Spinner size={28} />}
      <p className="font-semibold">{title}</p>
      {description && <p className="max-w-[420px] text-text-muted">{description}</p>}
      {action}
    </div>
  );
}
