/**
 * Error hierarchy for the SDK.
 *
 * Every error thrown by the SDK extends {@link MessageGlobeError}, so a single
 * `instanceof` check handles them all:
 *
 * ```ts
 * try {
 *   await mg.sms.send({ ... });
 * } catch (error) {
 *   if (error instanceof MessageGlobeError) {
 *     // any SDK error
 *   }
 * }
 * ```
 */

/**
 * Base class for every error thrown by the SDK.
 */
export class MessageGlobeError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;

    // Keep `instanceof` working when the package is transpiled to an older target.
    Object.setPrototypeOf(this, new.target.prototype);

    if (typeof Error.captureStackTrace === 'function') {
      Error.captureStackTrace(this, new.target);
    }
  }
}

/**
 * Thrown when the SDK is configured with invalid or missing values.
 */
export class ConfigurationError extends MessageGlobeError {}

/**
 * Thrown when a message, contact, or sender ID fails client-side validation
 * before it is handed to a transport.
 */
export class ValidationError extends MessageGlobeError {}

/**
 * Thrown when a transport-level failure occurs, e.g. a network error,
 * a timeout, or an unreadable response.
 */
export class TransportError extends MessageGlobeError {}

/**
 * Thrown when an email cannot be sent through the SMTP transport.
 */
export class EmailError extends MessageGlobeError {}

/**
 * Thrown when the MessageGlobe REST API returns an error response — either a
 * non-2xx HTTP status, or a JSON body with `status: "error"`.
 */
export class ApiError extends MessageGlobeError {
  /** The HTTP status code returned by the API. */
  readonly httpStatusCode: number;

  /**
   * The application-level error code from the response `error` field, or
   * `null` when the response did not carry one.
   */
  readonly apiErrorCode: number | null;

  /**
   * Field-level validation errors, e.g.
   * `{ recipient: '... is not a valid mobile number' }`.
   */
  readonly errors: Readonly<Record<string, string>>;

  /** The full decoded response body, for debugging or custom handling. */
  readonly raw: unknown;

  constructor(
    message: string,
    options: {
      httpStatusCode: number;
      apiErrorCode?: number | null;
      errors?: Record<string, string>;
      raw?: unknown;
      cause?: unknown;
    },
  ) {
    super(message, { cause: options.cause });

    this.httpStatusCode = options.httpStatusCode;
    this.apiErrorCode = options.apiErrorCode ?? null;
    this.errors = Object.freeze({ ...(options.errors ?? {}) });
    this.raw = options.raw ?? null;
  }
}
