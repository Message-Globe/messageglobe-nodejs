/**
 * Helpers for reading loosely-typed JSON payloads returned by the API.
 *
 * The API documents most objects only by example, so every accessor here is
 * defensive: a missing or unexpected value becomes `null` rather than throwing,
 * and the untouched payload is always kept around as `raw`.
 */

export type JsonObject = Record<string, unknown>;

/**
 * True for plain objects (and not for arrays or `null`).
 */
export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Read `payload.data` as an object, falling back to an empty object.
 */
export function dataObject(payload: unknown): JsonObject {
  if (!isJsonObject(payload)) {
    return {};
  }

  return isJsonObject(payload['data']) ? payload['data'] : {};
}

/**
 * Read `payload.data` as an array, falling back to an empty array.
 */
export function dataArray(payload: unknown): unknown[] {
  if (!isJsonObject(payload)) {
    return [];
  }

  const data = payload['data'];

  return Array.isArray(data) ? data : [];
}

/**
 * Coerce a value to a string, or `null` when it is absent.
 */
export function optionalString(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  return typeof value === 'string' ? value : String(value);
}

/**
 * Coerce a value to a string, or `''` when it is absent.
 */
export function requiredString(value: unknown): string {
  return optionalString(value) ?? '';
}

/**
 * Coerce a value to a number, or `null` when it is absent or not numeric.
 */
export function optionalNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const parsed = typeof value === 'number' ? value : Number(value);

  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Coerce a value to an integer, defaulting to `fallback` when absent.
 */
export function integerOr(value: unknown, fallback: number): number {
  const parsed = optionalNumber(value);

  return parsed === null ? fallback : Math.trunc(parsed);
}
