/**
 * Pure Indian mobile phone validation helpers (no OTP or Firebase Auth changes).
 * Stores/validates strictly 10 ASCII digits while displaying `+91` separately.
 */

export const INDIA_COUNTRY_CODE = '+91';
export const INDIAN_PHONE_LENGTH = 10;

const TEN_DIGITS_RE = /^\d{10}$/;
const DIGITS_ONLY_RE = /^\d*$/;

export function isDigitsOnly(value) {
  return typeof value === 'string' && DIGITS_ONLY_RE.test(value);
}

/**
 * Resolves the phone value when switching to a saved address at Checkout.
 * Always isolates contact details to the selected address (never carrying
 * over a previous address's phone when the new address has none).
 */
export function resolveSavedAddressPhone(addr) {
  return typeof addr?.phone === 'string' ? addr.phone : addr?.phone ? String(addr.phone) : '';
}

/**
 * Computes live inline feedback for a controlled phone input without blocking
 * keystrokes, backspaces, or pastes, and without truncating input values.
 * Empty input defers required-field messaging to form submission.
 */
export function getPhoneFieldFeedback(
  rawValue,
  { existingValue = null, allowUnchangedLegacy = false } = {}
) {
  if (rawValue === undefined || rawValue === null || rawValue === '') return '';
  if (allowUnchangedLegacy && existingValue && rawValue === existingValue) return '';
  const result = validateIndianPhone(rawValue, {
    required: false,
    existingValue,
    allowUnchangedLegacy,
  });
  return result.valid ? '' : result.error;
}

/**
 * Validates an Indian 10-digit mobile number without silently truncating.
 * When `allowUnchangedLegacy` is true and `rawValue` equals `existingValue`,
 * legacy stored values (e.g. from older records) are preserved when editing
 * unrelated fields such as display name.
 */
export function validateIndianPhone(
  rawValue,
  { required = false, existingValue = null, allowUnchangedLegacy = false } = {}
) {
  if (rawValue === undefined || rawValue === null) {
    if (required) return { valid: false, error: 'Enter a valid 10-digit mobile number' };
    return { valid: true, value: '', error: '' };
  }

  if (typeof rawValue !== 'string') {
    return { valid: false, error: 'Enter digits only (no letters, spaces, or special characters)' };
  }

  if (allowUnchangedLegacy && existingValue && rawValue === existingValue) {
    return { valid: true, value: existingValue, error: '' };
  }

  if (rawValue.length === 0) {
    if (required) return { valid: false, error: 'Enter a valid 10-digit mobile number' };
    return { valid: true, value: '', error: '' };
  }

  if (!DIGITS_ONLY_RE.test(rawValue)) {
    return {
      valid: false,
      error: 'Phone number must contain digits only (no letters, spaces, or special characters)',
    };
  }

  if (rawValue.length < INDIAN_PHONE_LENGTH) {
    return {
      valid: false,
      error: `Phone number must be exactly ${INDIAN_PHONE_LENGTH} digits (entered ${rawValue.length})`,
    };
  }

  if (rawValue.length > INDIAN_PHONE_LENGTH) {
    return {
      valid: false,
      error: `Phone number must be exactly ${INDIAN_PHONE_LENGTH} digits (entered ${rawValue.length})`,
    };
  }

  if (!TEN_DIGITS_RE.test(rawValue)) {
    return { valid: false, error: 'Enter a valid 10-digit mobile number' };
  }

  return { valid: true, value: rawValue, error: '' };
}
