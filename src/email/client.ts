import { access, constants } from 'node:fs/promises';

import { EmailError, ValidationError } from '../errors';
import { assertEmailAddress } from '../internal/validation';
import { resolveSmtpConfig, type ResolvedSmtpConfig, type SmtpConfigOptions } from './smtp-config';
import type { EmailAddress, EmailAttachment, SendEmailOptions, SendEmailResult } from './types';

/** An address in the shape nodemailer expects. */
interface MailAddress {
  address: string;
  name?: string;
}

/** The subset of a nodemailer mail object this client produces. */
export interface MailPayload {
  from: MailAddress;
  to?: MailAddress[];
  cc?: MailAddress[];
  bcc?: MailAddress[];
  replyTo?: MailAddress;
  subject: string;
  html?: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    path?: string;
    content?: string | Uint8Array;
    contentType?: string;
  }>;
  headers?: Record<string, string>;
}

/**
 * The transport contract this client needs — structurally satisfied by a
 * nodemailer `Transporter`, and easy to stub in tests.
 */
export interface EmailTransport {
  sendMail(mail: MailPayload): Promise<unknown>;
  close?(): void;
}

/** Options for {@link EmailClient}. */
export type EmailClientOptions = SmtpConfigOptions & {
  /**
   * A pre-built transport to send through. When omitted, a nodemailer SMTP
   * transport is created lazily from the SMTP settings.
   */
  transport?: EmailTransport;
};

/**
 * Sends email over SMTP using nodemailer.
 *
 * ```ts
 * const email = new EmailClient({
 *   host: 'smtp.messageglobe.com',
 *   port: 587,
 *   fromAddress: 'no-reply@yourapp.com',
 *   fromName: 'YourApp',
 *   username: 'smtp-user',
 *   password: 'smtp-password',
 * });
 *
 * await email.send({
 *   to: { email: 'jane@example.com', name: 'Jane Doe' },
 *   subject: 'Welcome',
 *   html: '<h1>Hi Jane</h1>',
 *   text: 'Hi Jane',
 * });
 * ```
 */
export class EmailClient {
  readonly #config: ResolvedSmtpConfig;
  #transport: EmailTransport | undefined;
  #transportPromise: Promise<EmailTransport> | undefined;

  constructor(options: EmailClientOptions) {
    this.#config = resolveSmtpConfig(options);
    this.#transport = options.transport;
  }

  /** The normalised SMTP settings backing this client. */
  get config(): ResolvedSmtpConfig {
    return this.#config;
  }

  /**
   * Send an email message.
   *
   * @throws {ValidationError} When the message is incomplete or invalid.
   * @throws {EmailError} When the SMTP transport fails.
   */
  async send(message: SendEmailOptions): Promise<SendEmailResult> {
    const mail = this.#buildMail(message);

    await assertAttachmentsReadable(message.attachments);

    const transport = await this.#resolveTransport();

    let result: unknown;
    try {
      result = await transport.sendMail(mail);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new EmailError(`Failed to send email: ${reason}`, { cause: error });
    }

    return toSendResult(result);
  }

  /**
   * Close the underlying SMTP connection pool, if one was opened.
   *
   * Call this when shutting down a long-running process; it is a no-op
   * otherwise.
   */
  async close(): Promise<void> {
    const transport = this.#transport;
    this.#transport = undefined;
    this.#transportPromise = undefined;

    transport?.close?.();
  }

  #buildMail(message: SendEmailOptions): MailPayload {
    const to = normalizeAddressList(message.to, 'to');
    const cc = normalizeAddressList(message.cc, 'cc');
    const bcc = normalizeAddressList(message.bcc, 'bcc');

    if (to.length === 0 && cc.length === 0 && bcc.length === 0) {
      throw new ValidationError('An email must have at least one recipient (to, cc or bcc).');
    }

    if (message.html === undefined && message.text === undefined) {
      throw new ValidationError('An email must have an HTML or text body.');
    }

    const mail: MailPayload = {
      from:
        message.from === undefined
          ? buildAddress(this.#config.fromAddress, this.#config.fromName)
          : normalizeAddress(message.from, 'from address'),
      subject: message.subject ?? '',
    };

    if (to.length > 0) {
      mail.to = to;
    }
    if (cc.length > 0) {
      mail.cc = cc;
    }
    if (bcc.length > 0) {
      mail.bcc = bcc;
    }

    if (message.replyTo !== undefined) {
      mail.replyTo = normalizeAddress(message.replyTo, 'reply-to address');
    }

    if (message.html !== undefined) {
      mail.html = message.html;
    }
    if (message.text !== undefined) {
      mail.text = message.text;
    }

    if (message.attachments !== undefined && message.attachments.length > 0) {
      mail.attachments = message.attachments.map(normalizeAttachment);
    }

    if (message.headers !== undefined) {
      mail.headers = normalizeHeaders(message.headers);
    }

    return mail;
  }

  async #resolveTransport(): Promise<EmailTransport> {
    if (this.#transport !== undefined) {
      return this.#transport;
    }

    // Cache the in-flight import so concurrent sends share one transport.
    this.#transportPromise ??= this.#createTransport();

    try {
      this.#transport = await this.#transportPromise;
    } catch (error) {
      this.#transportPromise = undefined;
      throw error;
    }

    return this.#transport;
  }

  async #createTransport(): Promise<EmailTransport> {
    let nodemailer: { createTransport(options: unknown): EmailTransport };

    try {
      const imported = (await import('nodemailer')) as unknown as {
        default?: { createTransport(options: unknown): EmailTransport };
        createTransport?(options: unknown): EmailTransport;
      };

      // nodemailer is CommonJS, so the callable lives on `default` under ESM.
      const resolved = imported.default ?? imported;

      if (typeof resolved.createTransport !== 'function') {
        throw new Error('the module did not export createTransport');
      }

      nodemailer = resolved as { createTransport(options: unknown): EmailTransport };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new EmailError(
        `Email support requires the "nodemailer" package: ${reason}. Install it with "npm install nodemailer".`,
        { cause: error },
      );
    }

    return nodemailer.createTransport(this.#transportOptions());
  }

  #transportOptions(): Record<string, unknown> {
    const config = this.#config;

    const options: Record<string, unknown> = {
      host: config.host,
      port: config.port,
      // `secure` means implicit TLS from the first byte; STARTTLS upgrades later.
      secure: config.encryption === 'ssl',
      connectionTimeout: config.timeout,
      greetingTimeout: config.timeout,
      socketTimeout: config.timeout,
    };

    if (config.encryption === 'tls') {
      // Fail rather than silently sending in the clear if STARTTLS is unavailable.
      options['requireTLS'] = true;
    }

    if (config.encryption === 'none') {
      options['ignoreTLS'] = true;
    }

    if (config.username !== null) {
      options['auth'] = { user: config.username, pass: config.password ?? '' };
    }

    return options;
  }
}

/**
 * Normalise a single address, validating the email part.
 *
 * @internal
 */
function normalizeAddress(address: EmailAddress, label: string): MailAddress {
  if (typeof address === 'string') {
    return buildAddress(assertEmailAddress(address, label), null);
  }

  if (address === null || typeof address !== 'object' || typeof address.email !== 'string') {
    throw new ValidationError(`Invalid ${label} "${String(address)}".`);
  }

  return buildAddress(assertEmailAddress(address.email, label), address.name ?? null);
}

function normalizeAddressList(
  addresses: EmailAddress | readonly EmailAddress[] | undefined,
  label: string,
): MailAddress[] {
  if (addresses === undefined) {
    return [];
  }

  const list = Array.isArray(addresses)
    ? (addresses as readonly EmailAddress[])
    : [addresses as EmailAddress];

  return list.map((address) => normalizeAddress(address, `${label} address`));
}

function buildAddress(email: string, name: string | null): MailAddress {
  return name === null || name === '' ? { address: email } : { address: email, name };
}

function normalizeAttachment(attachment: EmailAttachment): NonNullable<
  MailPayload['attachments']
>[number] {
  if (typeof attachment.filename !== 'string' || attachment.filename.trim() === '') {
    throw new ValidationError('Attachment filename must not be empty.');
  }

  const hasPath = typeof attachment.path === 'string' && attachment.path !== '';
  const hasContent = attachment.content !== undefined;

  if (hasPath === hasContent) {
    throw new ValidationError(
      `Attachment "${attachment.filename}" must have exactly one of "path" or "content".`,
    );
  }

  const normalized: NonNullable<MailPayload['attachments']>[number] = {
    filename: attachment.filename,
  };

  if (hasPath) {
    normalized.path = attachment.path as string;
  } else {
    normalized.content = attachment.content as string | Uint8Array;
  }

  if (attachment.contentType !== undefined) {
    normalized.contentType = attachment.contentType;
  }

  return normalized;
}

function normalizeHeaders(headers: Record<string, string>): Record<string, string> {
  const normalized: Record<string, string> = {};

  for (const [name, value] of Object.entries(headers)) {
    if (name.trim() === '') {
      throw new ValidationError('Custom header name must not be empty.');
    }

    normalized[name] = value;
  }

  return normalized;
}

/**
 * Fail early — and with a clear message — when a file attachment is missing,
 * rather than midway through an SMTP conversation.
 */
async function assertAttachmentsReadable(
  attachments: readonly EmailAttachment[] | undefined,
): Promise<void> {
  if (attachments === undefined) {
    return;
  }

  for (const attachment of attachments) {
    if (typeof attachment.path !== 'string' || attachment.path === '') {
      continue;
    }

    try {
      await access(attachment.path, constants.R_OK);
    } catch (error) {
      throw new ValidationError(
        `Attachment file "${attachment.path}" does not exist or is not readable.`,
        { cause: error },
      );
    }
  }
}

function toSendResult(result: unknown): SendEmailResult {
  const info = (typeof result === 'object' && result !== null ? result : {}) as Record<
    string,
    unknown
  >;

  return {
    messageId: typeof info['messageId'] === 'string' ? info['messageId'] : null,
    accepted: toAddressStrings(info['accepted']),
    rejected: toAddressStrings(info['rejected']),
    response: typeof info['response'] === 'string' ? info['response'] : null,
  };
}

function toAddressStrings(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((entry) => {
    if (typeof entry === 'string') {
      return entry;
    }

    if (typeof entry === 'object' && entry !== null && 'address' in entry) {
      return String((entry as { address: unknown }).address);
    }

    return String(entry);
  });
}
