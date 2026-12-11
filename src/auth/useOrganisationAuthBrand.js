import { useQuery } from '@tanstack/react-query';
import { useHref } from 'react-router';

import { BRAND } from '../config/brand.js';

export function useOrganisationAuthBrand() {
  const { data: branding = BRAND } = useQuery({ queryKey: ['branding'], enabled: false });
  const href = useHref('/');
  return {
    name: branding.name,
    description: branding.tagline,
    loginPage: branding.loginPage,
    logoUrl: branding.logoUrl,
    href,
  };
}
