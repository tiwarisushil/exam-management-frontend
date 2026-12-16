import { initials } from '../lib/format.js';
import { avatar, cn } from '../lib/ui.js';

export function UserAvatar({ name, photo, size = 'xl' }) {
  return (
    <span className={cn(avatar[size], 'overflow-hidden')} aria-hidden="true">
      {photo ? <img src={photo} alt="" className="size-full object-cover" /> : initials(name)}
    </span>
  );
}
