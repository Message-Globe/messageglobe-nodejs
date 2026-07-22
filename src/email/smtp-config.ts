import { ConfigurationError } from '../errors';
import { isEmailAddress } from '../internal/validation';

/** Transport security modes supported by the SMTP client. */
export const ENCRYPTIONS = ['tls', 'ssl', 'none'] as const;

/**
 * SMTP transport security:
 *
 * - `"tls"` — STARTTLS on a plain connection (typically port 587).
 * - `"ssl"` — implicit TLS / SMTPS (typically port 465).
 * - `"none"` — no encryption.
 */
export type Encryption = (typeof ENCRYPTIONS)[number];

/** MessageGlobe's own SMTP host. */
export const MESSAGEGLOBE_SMTP_HOST = 'dashboard.messageglobe.com';

/** MessageGlobe's own SMTP port (implicit TLS). */
export const MESSAGEGLOBE_SMTP_PORT = 465;

const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * SMTP connection settings.
 */
export interface SmtpConfigOptions {
  /** SMTP server hostname or IP. */
  host: string;

  /** SMTP server port, 1-65535. */
  port: number;

  /** Default from address for outgoing mail. */
  fromAddress: string;

  /** Default from display name. */
  fromName?: string;

  /** SMTP auth username. Omit for an unauthenticated relay. */
  username?: string;

  /** SMTP auth password. */
  password?: string;

  /** Transport security. Defaults to `"tls"`. */
  encryption?: Encryption;

  /** Connection timeout in milliseconds. Defaults to `30000`. */
  timeout?: number;
}

/**
 * Normalised, validated form of {@link SmtpConfigOptions}.
 */
export interface ResolvedSmtpConfig {
  readonly host: string;
  readonly port: number;
  readonly fromAddress: string;
  readonly fromName: string | null;
  readonly username: string | null;
  readonly password: string | null;
  readonly encryption: Encryption;
  readonly timeout: number;
}

/**
 * Validate and normalise SMTP settings.
 *
 * @throws {ConfigurationError} When any value is invalid.
 */
export function resolveSmtpConfig(options: SmtpConfigOptions): ResolvedSmtpConfig {
  if (typeof options.host !== 'string' || options.host.trim() === '') {
    throw new ConfigurationError('SMTP host must not be empty.');
  }

  if (!Number.isInteger(options.port) || options.port < 1 || options.port > 65535) {
    throw new ConfigurationError(
      `SMTP port must be an integer between 1 and 65535, got ${String(options.port)}.`,
    );
  }

  if (typeof options.fromAddress !== 'string' || !isEmailAddress(options.fromAddress)) {
    throw new ConfigurationError(`Invalid from address "${String(options.fromAddress)}".`);
  }

  const encryption = options.encryption ?? 'tls';
  if (!ENCRYPTIONS.includes(encryption)) {
    throw new ConfigurationError(
      `Invalid encryption "${String(encryption)}". Expected one of: ${ENCRYPTIONS.join(', ')}.`,
    );
  }

  const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new ConfigurationError('SMTP timeout must be a positive number of milliseconds.');
  }

  return Object.freeze({
    host: options.host,
    port: options.port,
    fromAddress: options.fromAddress,
    fromName: options.fromName ?? null,
    username: options.username ?? null,
    password: options.password ?? null,
    encryption,
    timeout,
  });
}

/**
 * Build SMTP settings for MessageGlobe's own server
 * (`dashboard.messageglobe.com:465`, implicit TLS).
 *
 * Your **username** is your MessageGlobe login and your **password** is your
 * API token.
 *
 * ```ts
 * const email = new EmailClient(
 *   messageGlobeSmtp({
 *     username: 'you@yourlogin.com',
 *     apiToken: 'XX|your-api-token',
 *     fromAddress: 'no-reply@yourapp.com',
 *     fromName: 'YourApp',
 *   }),
 * );
 * ```
 */
export function messageGlobeSmtp(options: {
  /** Your MessageGlobe login username. */
  username: string;
  /** Your API token, used as the SMTP password. */
  apiToken: string;
  /** Default from address for outgoing mail. */
  fromAddress: string;
  /** Default from display name. */
  fromName?: string;
}): SmtpConfigOptions {
  const config: SmtpConfigOptions = {
    host: MESSAGEGLOBE_SMTP_HOST,
    port: MESSAGEGLOBE_SMTP_PORT,
    fromAddress: options.fromAddress,
    username: options.username,
    password: options.apiToken,
    encryption: 'ssl',
  };

  if (options.fromName !== undefined) {
    config.fromName = options.fromName;
  }

  return config;
}
