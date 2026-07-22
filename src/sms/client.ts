import type { ApiClientOptions } from '../config';
import { ValidationError } from '../errors';
import { RestClient } from '../http/rest-client';
import { dataObject, type JsonObject } from '../internal/json';
import { assertHttpUrl, normalizePhoneNumber, requireNonEmpty } from '../internal/validation';
import { detectSmsType } from './gsm';
import {
  GATEWAYS,
  toSmsResponse,
  toSmsResult,
  type Gateway,
  type SendSmsOptions,
  type SmsResponse,
  type SmsResult,
} from './types';

const MAX_ALPHANUMERIC_SENDER_LENGTH = 11;

/**
 * Client for the MessageGlobe SMS REST API (v3).
 *
 * ```ts
 * const sms = new SmsClient({ apiToken: 'XX|your-api-token' });
 *
 * const response = await sms.send({
 *   to: '393612345678',
 *   from: 'YourName',
 *   message: 'Hello world',
 * });
 * ```
 *
 * @see https://dashboard.messageglobe.com/developers
 */
export class SmsClient {
  readonly #rest: RestClient;

  constructor(options: ApiClientOptions | RestClient) {
    this.#rest = options instanceof RestClient ? options : new RestClient(options);
  }

  /**
   * Send an SMS to one or more recipients.
   *
   * @throws {ValidationError} When the message is incomplete or invalid.
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async send(options: SendSmsOptions): Promise<SmsResponse> {
    const payload = buildSendPayload(options);

    return toSmsResponse(await this.#rest.post('sms/send', payload));
  }

  /**
   * Retrieve the current status of a previously sent message.
   *
   * @param messageId The unique message id returned when sending.
   *
   * @throws {ValidationError} When the message id is empty.
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async status(messageId: string): Promise<SmsResult> {
    const id = requireNonEmpty(messageId, 'A message id is required to query SMS status.');

    const payload = await this.#rest.get(`sms/status/${encodeURIComponent(id)}`);

    return toSmsResult(dataObject(payload));
  }
}

/**
 * Validate the options and build the JSON request payload.
 *
 * Exported for testing so the wire format can be asserted without a round trip.
 *
 * @internal
 */
export function buildSendPayload(options: SendSmsOptions): JsonObject {
  const recipients = normalizeRecipients(options.to);
  if (recipients.length === 0) {
    throw new ValidationError('An SMS must have at least one recipient.');
  }

  if (typeof options.message !== 'string' || options.message === '') {
    throw new ValidationError('An SMS must have a non-empty message.');
  }

  const gateway = resolveGateway(options.gateway);
  const senderId = options.from;

  if (gateway === 'HQ' && (senderId === undefined || senderId.trim() === '')) {
    throw new ValidationError('A sender_id is required when using the HQ gateway.');
  }

  if (senderId !== undefined && isAlphanumericSender(senderId)) {
    // Count by code point so multi-byte senders are measured the way the API sees them.
    const length = [...senderId].length;
    if (length > MAX_ALPHANUMERIC_SENDER_LENGTH) {
      throw new ValidationError(
        `An alphanumeric sender_id must not exceed ${MAX_ALPHANUMERIC_SENDER_LENGTH} characters, got "${senderId}".`,
      );
    }
  }

  const payload: JsonObject = {
    recipient: recipients.join(','),
    sender_id: senderId ?? '',
    type: resolveType(options.type, options.message),
    message: options.message,
    gateway,
  };

  if (options.dlrCallbackUrl !== undefined) {
    payload['dlr_callback_url'] = assertHttpUrl(options.dlrCallbackUrl, 'DLR callback URL');
  }

  return payload;
}

/**
 * Split, trim, validate, and normalise recipients from any accepted shape.
 */
function normalizeRecipients(to: string | readonly string[]): string[] {
  const entries = typeof to === 'string' ? [to] : Array.isArray(to) ? to : [];

  const recipients: string[] = [];

  for (const entry of entries) {
    for (const candidate of String(entry).split(',')) {
      const trimmed = candidate.trim();
      if (trimmed === '') {
        continue;
      }

      recipients.push(normalizePhoneNumber(trimmed, 'recipient number'));
    }
  }

  return recipients;
}

function resolveGateway(gateway: Gateway | undefined): Gateway {
  if (gateway === undefined) {
    return 'HQ';
  }

  if (!GATEWAYS.includes(gateway)) {
    throw new ValidationError(
      `Invalid gateway "${String(gateway)}". Expected one of: ${GATEWAYS.join(', ')}.`,
    );
  }

  return gateway;
}

function resolveType(type: SendSmsOptions['type'], message: string): string {
  if (type === undefined) {
    return 'plain';
  }

  if (type === 'auto') {
    return detectSmsType(message);
  }

  if (type !== 'plain' && type !== 'unicode') {
    throw new ValidationError(
      `Invalid SMS type "${String(type)}". Expected one of: plain, unicode, auto.`,
    );
  }

  return type;
}

/**
 * True when the sender is not a bare phone number, and so is subject to the
 * 11-character alphanumeric limit.
 */
function isAlphanumericSender(senderId: string): boolean {
  return !/^\+?[0-9]+$/.test(senderId);
}
