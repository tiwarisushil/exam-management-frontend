import { useState } from 'react';

export function OrganisationLogo({ src, name, className }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    <img
      src={src}
      alt={name + ' logo'}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
