import { useQuery } from '@tanstack/react-query';

import { OrganisationLogo } from '../components/OrganisationLogo.jsx';
import { isIndividual, isPlatform } from '../config/organisation.js';

export function DashboardLogo() {
  const { data: brand } = useQuery({ queryKey: ['branding'], enabled: false });
  if (isIndividual || isPlatform || !brand?.logoUrl) return null;

  return (
    <OrganisationLogo
      key={brand.logoUrl}
      src={brand.logoUrl}
      name={brand.name}
      className="h-11 w-auto max-w-24 shrink-0 bg-white p-1 object-contain sm:max-w-32"
    />
  );
}
