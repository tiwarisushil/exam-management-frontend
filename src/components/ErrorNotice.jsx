import { CircleAlert } from 'lucide-react';

import { button, notice, noticeTitle } from '../lib/ui.js';

export function ErrorNotice({ error, title = 'Something went wrong', onRetry }) {
  if (!error) return null;

  return (
    <div className={notice.error} role="alert">
      <CircleAlert size={18} aria-hidden="true" />
      <div className="flex-1">
        <p className={noticeTitle}>{title}</p>
        <p>
          {error.message}
          {error.requestId && (
            <span className="text-text-subtle"> · Ref {error.requestId.slice(0, 8)}</span>
          )}
        </p>
      </div>
      {onRetry && (
        <button type="button" className={button('secondary', 'sm')} onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
