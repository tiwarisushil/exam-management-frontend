import { api } from './client.js';

const logoTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const organisationLogoAccept = logoTypes.join(',');

export function logoFileError(file) {
  if (!logoTypes.includes(file.type) || file.size === 0) {
    return 'Choose a non-empty PNG, JPEG, WebP or GIF.';
  }
  if (file.size >= 10 * 1024 * 1024) return 'Choose a logo under 10 MB.';
  return null;
}

export async function uploadOrganisationLogo(file) {
  const { data } = await api.post('/branding/logo', file);
  return data.url;
}
