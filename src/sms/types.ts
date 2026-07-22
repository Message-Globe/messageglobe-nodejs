import {
  integerOr,
  isJsonObject,
  optionalNumber,
  optionalString,
  requiredString,
  type JsonObject,
} from '../internal/json';
import type { SmsType } from './gsm';

/** SMS gateways offered by the API. */
export const GATEWAYS = ['HQ', 'LQ'] as const;

/**
 * Which gateway sends the message:
 *
 * - `"HQ"` — high quality: custom `sender_id` and delivery reports.
 * - `"LQ"` — low quality: no custom sender and no delivery report.
 */
export type Gateway = (typeof GATEWAYS)[number];

/**
 * Options describing an outbound SMS.
 */
export interface SendSmsOptions {
  /**
   * One or more recipients. Accepts a single number, a comma-separated list,
   * or an array. A leading `+` is stripped automatically.
   */
  to: string | readonly string[];

  /**
   * Sender ID — a phone number with international prefix, or an alphanumeric
   * string of up to 11 characters. Required for the `"HQ"` gateway.
   */
  from?: string;

  /** The message body. */
  message: string;

  /** Gateway to send through. Defaults to `"HQ"`. */
  gateway?: Gateway;

  /**
   * Message encoding. Defaults to `"plain"`. Pass `"auto"` to pick the encoding
   * from the message content — anything outside the GSM 03.38 alphabet
   * (emoji, Cyrillic, …) is sent as `"unicode"`.
   */
  type?: SmsType | 'auto';

  /**
   * Delivery-report callback URL (`"HQ"` gateway only). MessageGlobe POSTs a
   * JSON payload here for each delivery update.
   */
  dlrCallbackUrl?: string;
}

/**
 * A single message as returned by the `sms/send` and `sms/status/{id}`
 * endpoints.
 */
export interface SmsResult {
  /** Unique message id, used to query delivery status later. */
  messageId: string;

  /** Gateway that handled the message. */
  gateway: string | null;

  /** Sender ID the message was sent from. */
  senderId: string | null;

  /** Recipient number. */
  recipient: string | null;

  /** ISO country code detected for the recipient. */
  country: string | null;

  /** The message body as accepted by the API. */
  message: string | null;

  /** Number of SMS segments billed. */
  smsCount: number;

  /** Encoding used, e.g. `"plain"` or `"unicode"`. */
  smsType: string | null;

  /** Delivery status, e.g. `"Sent"` or `"Delivered"`. */
  status: string | null;

  /** Cost of the message. */
  cost: number | null;

  createdAt: string | null;
  updatedAt: string | null;

  /** The full raw message object, for fields without a dedicated property. */
  raw: JsonObject;
}

/**
 * Result of a successful `sms/send` request.
 *
 * A request may target several recipients, so this wraps a collection of
 * {@link SmsResult} objects together with the human-readable API message.
 */
export interface SmsResponse {
  /** One result per recipient, in the order the API returned them. */
  results: SmsResult[];

  /** Convenience accessor for the first result's message id. */
  messageId: string | null;

  /** Human-readable message from the API. */
  message: string;

  /** The full decoded response body. */
  raw: unknown;
}

/**
 * Build an {@link SmsResult} from a raw API message object.
 *
 * @internal
 */
export function toSmsResult(data: JsonObject): SmsResult {
  return {
    messageId: requiredString(data['message_id']),
    gateway: optionalString(data['gateway']),
    senderId: optionalString(data['sender_id']),
    recipient: optionalString(data['recipient']),
    country: optionalString(data['country']),
    message: optionalString(data['message']),
    smsCount: integerOr(data['sms_count'], 0),
    smsType: optionalString(data['sms_type']),
    status: optionalString(data['status']),
    cost: optionalNumber(data['cost']),
    createdAt: optionalString(data['created_at']),
    updatedAt: optionalString(data['updated_at']),
    raw: data,
  };
}

/**
 * Build an {@link SmsResponse} from a decoded successful API payload.
 *
 * The `data` field is a single object for one recipient and an array for
 * several, so both shapes are normalised into a list here.
 *
 * @internal
 */
export function toSmsResponse(payload: unknown): SmsResponse {
  const body = isJsonObject(payload) ? payload : {};
  const data = body['data'];

  let results: SmsResult[] = [];

  if (Array.isArray(data)) {
    results = data.filter(isJsonObject).map(toSmsResult);
  } else if (isJsonObject(data) && Object.keys(data).length > 0) {
    results = [toSmsResult(data)];
  }

  return {
    results,
    messageId: results[0]?.messageId ?? null,
    message: typeof body['message'] === 'string' ? body['message'] : '',
    raw: payload,
  };
}
