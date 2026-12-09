import { api, platformApi } from './client.js';
import { isPlatform } from '../config/organisation.js';

// Large photos are common logo uploads. Keep the original when resizing would
// provide little benefit or when the format can contain animation.
export async function prepareLogo(file) {
  if (file.type !== 'image/jpeg' || file.size < 256 * 1024) return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name, { type: blob.type });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

export async function resolveLogoUrl({ logoFile, logoUrl }, uploadPath) {
  if (!logoFile?.name) return logoUrl;
  if (logoFile.size === 0) throw new Error('Choose a logo file that is not empty.');
  if (logoFile.size >= 10 * 1024 * 1024) throw new Error('The logo must be less than 10 MB.');
  const { data } = await (isPlatform ? platformApi : api).post(
    uploadPath,
    await prepareLogo(logoFile),
  );
  return data.url;
}
