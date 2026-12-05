/** Mirrors backend/src/utils/validators.js passwordSchema. */
export const PASSWORD_RULES = [
  { test: (value) => value.length >= 10, label: 'At least 10 characters' },
  { test: (value) => /[a-z]/.test(value), label: 'A lowercase letter' },
  { test: (value) => /[A-Z]/.test(value), label: 'An uppercase letter' },
  { test: (value) => /\d/.test(value), label: 'A number' },
];

export function meetsPasswordPolicy(value) {
  return PASSWORD_RULES.every((rule) => rule.test(value));
}

// Ambiguous characters (0/O, 1/l/I) are left out so a temporary password can be read aloud.
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const ALL = LOWER + UPPER + DIGITS;

/** Cryptographically random temporary password that satisfies the policy. */
export function generateTemporaryPassword(length = 14, random = globalThis.crypto) {
  const pick = (alphabet) => {
    const bytes = new Uint32Array(1);
    random.getRandomValues(bytes);
    return alphabet[bytes[0] % alphabet.length];
  };

  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS)];
  while (chars.length < length) chars.push(pick(ALL));

  // Fisher-Yates so the guaranteed characters are not always first.
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const bytes = new Uint32Array(1);
    random.getRandomValues(bytes);
    const swap = bytes[0] % (index + 1);
    [chars[index], chars[swap]] = [chars[swap], chars[index]];
  }

  return chars.join('');
}
