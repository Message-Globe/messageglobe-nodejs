import type { ApiClientOptions } from './config';
import { ContactsClient } from './contacts/contacts-client';
import { GroupsClient } from './contacts/groups-client';
import { EmailClient, type EmailClientOptions } from './email/client';
import { ConfigurationError } from './errors';
import { RestClient } from './http/rest-client';
import { SendersClient } from './senders/client';
import { SmsClient } from './sms/client';

/**
 * Options for the {@link MessageGlobe} facade.
 *
 * Provide `apiToken` for the REST features, `smtp` for email, or both.
 */
export interface MessageGlobeOptions extends Partial<ApiClientOptions> {
  /**
   * API token from the developers dashboard. Enables `sms`, `contacts`,
   * `groups`, and `senders`.
   */
  apiToken?: string;

  /** SMTP settings. Enables `email`. */
  smtp?: EmailClientOptions;
}

/**
 * Entry point that ties together the REST features (SMS, Contacts, Lists,
 * Sender IDs) and the SMTP email transport.
 *
 * A single `apiToken` authorises every REST feature:
 *
 * ```ts
 * const mg = new MessageGlobe({
 *   apiToken: 'XX|your-api-token',
 *   smtp: {
 *     host: 'smtp.messageglobe.com',
 *     port: 587,
 *     fromAddress: 'no-reply@yourapp.com',
 *   },
 * });
 *
 * await mg.sms.send({ to: '393612345678', from: 'YourName', message: 'Hi' });
 * await mg.contacts.create(groupId, { phone: '393310000000' });
 * await mg.groups.create('My list');
 * await mg.senders.list();
 * await mg.email.send({ to: 'jane@example.com', subject: 'Hi', text: 'Hello' });
 * ```
 *
 * Accessing a feature that was not configured throws a
 * {@link ConfigurationError}, so a misconfiguration surfaces immediately rather
 * than as a confusing failure later.
 */
export class MessageGlobe {
  readonly #sms: SmsClient | null = null;
  readonly #contacts: ContactsClient | null = null;
  readonly #groups: GroupsClient | null = null;
  readonly #senders: SendersClient | null = null;
  readonly #email: EmailClient | null = null;

  constructor(options: MessageGlobeOptions) {
    if (options.apiToken !== undefined) {
      // One transport, shared by every REST feature.
      const rest = new RestClient({ ...options, apiToken: options.apiToken });

      this.#sms = new SmsClient(rest);
      this.#contacts = new ContactsClient(rest);
      this.#groups = new GroupsClient(rest);
      this.#senders = new SendersClient(rest);
    }

    if (options.smtp !== undefined) {
      this.#email = new EmailClient(options.smtp);
    }

    if (this.#sms === null && this.#email === null) {
      throw new ConfigurationError('Provide an "apiToken", an "smtp" configuration, or both.');
    }
  }

  /**
   * The SMS client.
   *
   * @throws {ConfigurationError} When no API token was configured.
   */
  get sms(): SmsClient {
    return requireClient(this.#sms, 'SMS support is not configured (missing apiToken).');
  }

  /**
   * The Contacts client.
   *
   * @throws {ConfigurationError} When no API token was configured.
   */
  get contacts(): ContactsClient {
    return requireClient(this.#contacts, 'Contacts support is not configured (missing apiToken).');
  }

  /**
   * The Lists (groups) client.
   *
   * @throws {ConfigurationError} When no API token was configured.
   */
  get groups(): GroupsClient {
    return requireClient(this.#groups, 'Groups support is not configured (missing apiToken).');
  }

  /**
   * The Sender ID client.
   *
   * @throws {ConfigurationError} When no API token was configured.
   */
  get senders(): SendersClient {
    return requireClient(this.#senders, 'Sender ID support is not configured (missing apiToken).');
  }

  /**
   * The email client.
   *
   * @throws {ConfigurationError} When email support was not configured.
   */
  get email(): EmailClient {
    return requireClient(this.#email, 'Email support is not configured (missing smtp).');
  }

  /** True when an API token was configured. */
  get hasSms(): boolean {
    return this.#sms !== null;
  }

  /** True when an API token was configured. */
  get hasContacts(): boolean {
    return this.#contacts !== null;
  }

  /** True when an API token was configured. */
  get hasGroups(): boolean {
    return this.#groups !== null;
  }

  /** True when an API token was configured. */
  get hasSenders(): boolean {
    return this.#senders !== null;
  }

  /** True when SMTP settings were configured. */
  get hasEmail(): boolean {
    return this.#email !== null;
  }

  /**
   * Release any resources held by the configured clients — currently the SMTP
   * connection pool. Safe to call when email is not configured.
   */
  async close(): Promise<void> {
    await this.#email?.close();
  }
}

function requireClient<T>(client: T | null, message: string): T {
  if (client === null) {
    throw new ConfigurationError(message);
  }

  return client;
}
