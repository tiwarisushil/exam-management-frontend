import { api, platformApi } from './client.js';
import { isPlatform } from '../config/organisation.js';

export async function resolveLogoUrl({ logoFile, logoUrl }, uploadPath) {
  if (!logoFile?.name) return logoUrl;
  if (logoFile.size === 0) throw new Error('Choose a logo file that is not empty.');
  if (logoFile.size >= 10 * 1024 * 1024) throw new Error('The logo must be less than 10 MB.');
  const { data } = await (isPlatform ? platformApi : api).post(uploadPath, logoFile);
  return data.url;
}
