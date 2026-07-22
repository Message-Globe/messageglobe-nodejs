/**
 * Official MessageGlobe Node.js SDK.
 *
 * Send SMS, manage contacts, lists and sender IDs over the REST API, and send
 * email over SMTP.
 *
 * ```ts
 * import { MessageGlobe } from '@messageglobe/sdk';
 *
 * const mg = new MessageGlobe({ apiToken: 'XX|your-api-token' });
 *
 * const response = await mg.sms.send({
 *   to: '393612345678',
 *   from: 'YourName',
 *   message: 'Hello world',
 * });
 *
 * console.log(response.messageId);
 * ```
 *
 * @see https://messageglobe.com
 * @see https://dashboard.messageglobe.com/developers
 */

// Facade
export { MessageGlobe, type MessageGlobeOptions } from './messageglobe';

// Configuration
export {
  DEFAULT_BASE_URL,
  LANGUAGES,
  type ApiClientOptions,
  type Language,
  type ResolvedApiConfig,
} from './config';

// Errors
export {
  ApiError,
  ConfigurationError,
  EmailError,
  MessageGlobeError,
  TransportError,
  ValidationError,
} from './errors';

// HTTP layer
export { FetchHttpClient } from './http/fetch-client';
export { RestClient } from './http/rest-client';
export { isSuccessful, type HttpClient, type HttpRequest, type HttpResponse } from './http/types';

// SMS
export { SmsClient } from './sms/client';
export { detectSmsType, SMS_TYPES, type SmsType } from './sms/gsm';
export {
  GATEWAYS,
  type Gateway,
  type SendSmsOptions,
  type SmsResponse,
  type SmsResult,
} from './sms/types';

// Contacts and lists
export { ContactsClient } from './contacts/contacts-client';
export { GroupsClient } from './contacts/groups-client';
export type { Contact, ContactInput, Group } from './contacts/types';

// Sender IDs
export { SendersClient } from './senders/client';
export type { SenderId, SenderIdInput } from './senders/types';

// Email
export { EmailClient, type EmailClientOptions, type EmailTransport } from './email/client';
export {
  ENCRYPTIONS,
  MESSAGEGLOBE_SMTP_HOST,
  MESSAGEGLOBE_SMTP_PORT,
  messageGlobeSmtp,
  type Encryption,
  type ResolvedSmtpConfig,
  type SmtpConfigOptions,
} from './email/smtp-config';
export type {
  EmailAddress,
  EmailAttachment,
  SendEmailOptions,
  SendEmailResult,
} from './email/types';
