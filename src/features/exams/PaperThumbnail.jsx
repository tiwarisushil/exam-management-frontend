import { ClipboardList } from 'lucide-react';
import { useState } from 'react';

import { cn } from '../../lib/ui.js';

export function PaperThumbnail({ url, className }) {
  const [failedUrl, setFailedUrl] = useState(null);

  return (
    <div
      className={cn(
        'relative grid aspect-[3/2] w-full shrink-0 place-items-center overflow-hidden bg-surface-muted text-text-subtle',
        className,
      )}
      aria-hidden="true"
    >
      {url && url !== failedUrl ? (
        <img
          src={url}
          alt=""
          className="absolute inset-0 size-full object-contain"
          loading="lazy"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <ClipboardList size={32} />
      )}
    </div>
  );
}
