/**
 * An email address, either bare or with a display name.
 *
 * ```ts
 * 'jane@example.com'
 * { email: 'jane@example.com', name: 'Jane Doe' }
 * ```
 */
export type EmailAddress = string | { email: string; name?: string };

/**
 * A file attached to an email.
 *
 * Provide exactly one of {@link path} (read from disk at send time) or
 * {@link content} (in-memory data).
 */
export interface EmailAttachment {
  /** Name shown to the recipient. */
  filename: string;

  /** Path to a readable file on disk. */
  path?: string;

  /** Raw in-memory content. */
  content?: string | Uint8Array;

  /** MIME type. Detected from the filename when omitted. */
  contentType?: string;
}

/**
 * A single email message.
 *
 * At least one recipient (`to`, `cc`, or `bcc`) and at least one body
 * (`html` or `text`) are required.
 */
export interface SendEmailOptions {
  to?: EmailAddress | readonly EmailAddress[];
  cc?: EmailAddress | readonly EmailAddress[];
  bcc?: EmailAddress | readonly EmailAddress[];

  replyTo?: EmailAddress;

  /** Overrides the default from address configured on the transport. */
  from?: EmailAddress;

  subject?: string;

  /**
   * HTML body. When both `html` and `text` are set, `text` is sent as the
   * plain-text alternative part.
   */
  html?: string;

  /** Plain-text body. */
  text?: string;

  attachments?: readonly EmailAttachment[];

  /** Custom headers, e.g. `{ 'X-Campaign-Id': 'summer-2026' }`. */
  headers?: Record<string, string>;
}

/**
 * Delivery outcome reported by the SMTP server.
 */
export interface SendEmailResult {
  /** Message id assigned by the transport. */
  messageId: string | null;

  /** Recipients the server accepted. */
  accepted: string[];

  /** Recipients the server rejected. */
  rejected: string[];

  /** The raw response line from the SMTP server. */
  response: string | null;
}
