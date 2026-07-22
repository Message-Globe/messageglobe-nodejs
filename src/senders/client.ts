import type { ApiClientOptions } from '../config';
import { ValidationError } from '../errors';
import { RestClient } from '../http/rest-client';
import { dataArray, dataObject, isJsonObject, type JsonObject } from '../internal/json';
import { assertEmailAddress, requireNonEmpty } from '../internal/validation';
import { toSenderId, type SenderId, type SenderIdInput } from './types';

const MIN_SENDER_LENGTH = 3;
const MAX_SENDER_LENGTH = 11;

/**
 * Client for the MessageGlobe Sender ID REST API (v3).
 *
 * Sender IDs are the custom senders used with the `"HQ"` SMS gateway.
 *
 * ```ts
 * const senders = new SendersClient({ apiToken: 'XX|your-api-token' });
 *
 * for (const sender of await senders.list()) {
 *   console.log(sender.senderId, sender.status);
 * }
 * ```
 *
 * @see https://dashboard.messageglobe.com/developers
 */
export class SendersClient {
  readonly #rest: RestClient;

  constructor(options: ApiClientOptions | RestClient) {
    this.#rest = options instanceof RestClient ? options : new RestClient(options);
  }

  /**
   * List all sender IDs on the account.
   *
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async list(): Promise<SenderId[]> {
    const payload = await this.#rest.get('sms-sender');

    return dataArray(payload).filter(isJsonObject).map(toSenderId);
  }

  /**
   * Retrieve a single sender ID by its name.
   *
   * @throws {ValidationError} When the name is empty.
   * @throws {ApiError} When the sender ID is not found, or another error occurs.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async show(senderIdName: string): Promise<SenderId> {
    const name = this.#requireName(senderIdName);

    return toSenderId(dataObject(await this.#rest.get(`sms-sender/${encodeURIComponent(name)}`)));
  }

  /**
   * Create a new sender ID, submitted for approval.
   *
   * @throws {ValidationError} When a required field is missing or invalid.
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async create(request: SenderIdInput): Promise<SenderId> {
    const payload = buildSenderIdPayload(request);

    return toSenderId(dataObject(await this.#rest.post('sms-sender', payload)));
  }

  /**
   * Delete a sender ID by its name.
   *
   * @throws {ValidationError} When the name is empty.
   * @throws {ApiError} When the sender ID is not found, or another error occurs.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async delete(senderIdName: string): Promise<void> {
    const name = this.#requireName(senderIdName);

    await this.#rest.delete(`sms-sender/${encodeURIComponent(name)}`);
  }

  #requireName(senderIdName: string): string {
    return requireNonEmpty(senderIdName, 'A sender ID name is required.');
  }
}

/**
 * Validate a sender ID request and build the JSON request payload.
 *
 * @internal
 */
export function buildSenderIdPayload(request: SenderIdInput): JsonObject {
  const fields: Array<[keyof SenderIdInput, string]> = [
    ['senderId', 'sender_id'],
    ['company', 'company'],
    ['taxCode', 'tax_code'],
    ['vatCode', 'vat_code'],
    ['address', 'address'],
    ['city', 'city'],
    ['province', 'province'],
    ['country', 'country'],
    ['emailAddress', 'email_address'],
    ['phone', 'phone'],
    ['pecAddress', 'pec_address'],
  ];

  const payload: JsonObject = {};

  for (const [property, wireName] of fields) {
    const value = request[property];

    if (typeof value !== 'string' || value.trim() === '') {
      throw new ValidationError(`The sender ID field "${wireName}" is required.`);
    }

    payload[wireName] = value;
  }

  assertEmailAddress(request.emailAddress);
  assertEmailAddress(request.pecAddress, 'PEC address');

  // Count by code point so multi-byte names are measured the way the API sees them.
  const length = [...request.senderId].length;
  if (length < MIN_SENDER_LENGTH || length > MAX_SENDER_LENGTH) {
    throw new ValidationError(
      `A sender ID must be between ${MIN_SENDER_LENGTH} and ${MAX_SENDER_LENGTH} characters, got ${length}.`,
    );
  }

  return payload;
}
