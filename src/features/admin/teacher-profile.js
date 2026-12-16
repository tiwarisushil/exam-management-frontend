export const teacherFields = [
  {
    key: 'phone',
    label: 'Phone',
    type: 'tel',
    maxLength: 30,
    placeholder: '+91 98765 43210',
  },
  { key: 'designation', label: 'Designation', maxLength: 100, placeholder: 'Senior teacher' },
  {
    key: 'qualifications',
    label: 'Qualifications',
    maxLength: 300,
    placeholder: 'M.Sc. Mathematics, B.Ed.',
  },
  {
    key: 'experienceYears',
    label: 'Teaching experience (years)',
    inputMode: 'decimal',
    placeholder: '5',
  },
];
const profileKeys = [...teacherFields.map(({ key }) => key), 'photo'];

export function teacherProfileValues(account = {}) {
  return Object.fromEntries(profileKeys.map((key) => [key, String(account[key] ?? '')]));
}

export function teacherProfileErrors(values) {
  const errors = {};
  const phone = values.phone.trim();
  if (phone && (!/^\+?[\d ().-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, '')))) {
    errors.phone = 'Enter a phone number with 7 to 15 digits';
  }
  const years = values.experienceYears.trim();
  if (years && (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(years) || Number(years) > 100)) {
    errors.experienceYears = 'Enter 0 to 100 years, for example 2.5';
  }
  return errors;
}

// Omit blank fields on create. On edit, null explicitly clears a saved value.
export function teacherProfileChanges(values, account = {}) {
  const changes = {};
  for (const key of profileKeys) {
    const text = values[key].trim();
    const value = !text ? null : key === 'experienceYears' ? Number(text) : text;
    if (value !== (account[key] ?? null)) changes[key] = value;
  }
  return changes;
}

export async function prepareTeacherPhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG or WebP photo.');
  }
  if (file.size > 5 * 1024 * 1024) throw new Error('Choose a photo of 5 MB or less.');

  // Keep a small square portrait and discard original file metadata.
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Could not read this photo. Choose a different image.');
  });
  try {
    const side = Math.min(image.width, image.height);
    const size = Math.min(side, 192);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, size, size);
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    image.close();
  }
}
