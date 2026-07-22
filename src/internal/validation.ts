import { ValidationError } from '../errors';

/**
 * Practical RFC 5322 subset — the same addresses PHP's `FILTER_VALIDATE_EMAIL`
 * accepts, which is what the PHP SDK validated against.
 */
const EMAIL_PATTERN =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;

/** An international phone number, with or without a leading `+`. */
const PHONE_PATTERN = /^\+?[0-9]{6,20}$/;

/**
 * True when the value looks like a deliverable email address.
 */
export function isEmailAddress(value: string): boolean {
  return EMAIL_PATTERN.test(value);
}

/**
 * Validate an email address, returning it unchanged.
 *
 * @throws {ValidationError} When the address is malformed.
 */
export function assertEmailAddress(value: string, label = 'email address'): string {
  if (!isEmailAddress(value)) {
    throw new ValidationError(`Invalid ${label} "${value}".`);
  }

  return value;
}

/**
 * Validate a phone number and strip its leading `+`, matching the format the
 * API expects on the wire.
 *
 * @throws {ValidationError} When the number is malformed.
 */
export function normalizePhoneNumber(value: string, label = 'phone number'): string {
  const trimmed = value.trim();

  if (!PHONE_PATTERN.test(trimmed)) {
    throw new ValidationError(`Invalid ${label} "${value}".`);
  }

  return trimmed.replace(/^\+/, '');
}

/**
 * Require a non-blank string, returning it trimmed.
 *
 * @throws {ValidationError} When the value is missing or only whitespace.
 */
export function requireNonEmpty(value: string | null | undefined, message: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(message);
  }

  return value.trim();
}

/**
 * Validate an absolute http(s) URL, returning it unchanged.
 *
 * @throws {ValidationError} When the URL is malformed or uses another scheme.
 */
export function assertHttpUrl(value: string, label = 'URL'): string {
  let parsed: URL;

  try {
    parsed = new URL(value);
  } catch {
    throw new ValidationError(`Invalid ${label} "${value}".`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ValidationError(`Invalid ${label} "${value}": expected an http or https URL.`);
  }

  return value;
}
