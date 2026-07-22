import { ConfigurationError } from './errors';
import type { HttpClient } from './http/types';

/** Default base URL for the MessageGlobe REST API (v3). */
export const DEFAULT_BASE_URL = 'https://dashboard.messageglobe.com/api/v3';

/** Response languages the API can localise messages into. */
export const LANGUAGES = ['en', 'it'] as const;

/** Response language: `"en"` or `"it"`. */
export type Language = (typeof LANGUAGES)[number];

/**
 * Options accepted by every REST client.
 *
 * A single API token — copied from the
 * {@link https://dashboard.messageglobe.com/developers developers dashboard} —
 * authorises all REST features: SMS, Contacts, Lists, and Sender IDs.
 */
export interface ApiClientOptions {
  /** Bearer token from the developers dashboard. */
  apiToken: string;

  /** API base URL. A trailing slash is fine. Defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;

  /** Response language. Omit to use the API default. */
  acceptLanguage?: Language;

  /** Request timeout in milliseconds. Defaults to `30000`. */
  timeout?: number;

  /** Custom HTTP client. Defaults to a `fetch`-based client. */
  httpClient?: HttpClient;

  /** `User-Agent` header sent with each request. Pass `null` to omit it. */
  userAgent?: string | null;
}

/**
 * Normalised, validated form of {@link ApiClientOptions}, used internally.
 */
export interface ResolvedApiConfig {
  readonly apiToken: string;
  readonly baseUrl: string;
  readonly acceptLanguage: Language | null;
  readonly timeout: number;
  readonly userAgent: string | null;
}

const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * Validate and normalise client options.
 *
 * @throws {ConfigurationError} When any value is invalid.
 */
export function resolveApiConfig(options: ApiClientOptions): ResolvedApiConfig {
  if (typeof options.apiToken !== 'string' || options.apiToken.trim() === '') {
    throw new ConfigurationError('The MessageGlobe API token must not be empty.');
  }

  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  if (typeof baseUrl !== 'string' || baseUrl.trim() === '') {
    throw new ConfigurationError('The API base URL must not be empty.');
  }

  if (
    options.acceptLanguage !== undefined &&
    !LANGUAGES.includes(options.acceptLanguage as Language)
  ) {
    throw new ConfigurationError(
      `Invalid acceptLanguage "${String(options.acceptLanguage)}". Expected one of: ${LANGUAGES.join(', ')}.`,
    );
  }

  const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new ConfigurationError('The request timeout must be a positive number of milliseconds.');
  }

  return Object.freeze({
    apiToken: options.apiToken,
    baseUrl: baseUrl.replace(/\/+$/, ''),
    acceptLanguage: options.acceptLanguage ?? null,
    timeout,
    userAgent: options.userAgent === undefined ? 'messageglobe-node-sdk' : options.userAgent,
  });
}

/**
 * Build a fully-qualified endpoint URL for the given path.
 */
export function endpoint(config: ResolvedApiConfig, path: string): string {
  return `${config.baseUrl}/${path.replace(/^\/+/, '')}`;
}
