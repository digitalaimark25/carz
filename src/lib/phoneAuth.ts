const ARABIC_INDIC_DIGITS = /[٠-٩]/g;
const EASTERN_ARABIC_DIGITS = /[۰-۹]/g;

/**
 * Converts Arabic/Persian digits to western numerals, strips non-digit symbols,
 * and normalizes Egyptian country-code prefixes (+201... / 00201...) to 01...
 */
export function sanitizePhone(raw: string): string {
  const westernized = raw
    .replace(ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EASTERN_ARABIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x06f0));

  let digits = westernized.replace(/\D/g, '');

  if (digits.startsWith('0020') && digits.length === 14) {
    digits = digits.slice(3);
  } else if (digits.startsWith('20') && digits.length === 12) {
    digits = digits.slice(1);
  }

  return digits;
}

/**
 * Converts a sanitized phone number into Carz's Firebase Email/Password identity.
 * Example: "010 1234 5678" -> "01012345678@carz.app"
 */
export function phoneToAuthEmail(raw: string): string {
  const sanitized = sanitizePhone(raw);
  return `${sanitized}@carz.app`;
}

/**
 * Extracts the sanitized phone number (Firestore `users` doc ID) from a Firebase Auth email.
 * Example: "01012345678@carz.app" -> "01012345678"
 */
export function authEmailToPhone(email: string | null | undefined): string {
  if (!email) return '';
  const beforeAt = email.split('@')[0] ?? '';
  return sanitizePhone(beforeAt);
}

/**
 * Formats an 11-digit Egyptian mobile number for clean LTR display (e.g., 010 40015114 / 010 1234 5678).
 */
export function formatPhoneDisplay(phone: string): string {
  const digits = sanitizePhone(phone);
  if (digits.length === 11) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`;
  }
  return digits || phone;
}
