import { optionalNumber, optionalString, type JsonObject } from '../internal/json';

/**
 * Attributes of a sender ID to create.
 *
 * Every field is required by the API, and {@link senderId} must be 3-11
 * characters long.
 */
export interface SenderIdInput {
  /** The sender name shown to recipients, 3-11 characters. */
  senderId: string;

  company: string;
  taxCode: string;
  vatCode: string;
  address: string;
  city: string;
  province: string;

  /** ISO country code, e.g. `"IT"`. */
  country: string;

  emailAddress: string;
  phone: string;

  /** Certified email (PEC) address. */
  pecAddress: string;
}

/**
 * A sender ID returned by the Sender ID API.
 *
 * A curated set of fields is exposed as properties; the complete object — which
 * varies between the list, show, and create endpoints — is always available as
 * {@link raw}.
 */
export interface SenderId {
  id: number | null;
  uid: string | null;

  /** The sender name itself, e.g. `"YourName"`. */
  senderId: string | null;

  /** Approval status, e.g. `"active"` or `"pending"`. */
  status: string | null;

  price: string | null;
  billingCycle: string | null;
  validityDate: string | null;
  company: string | null;
  country: string | null;
  emailAddress: string | null;
  phone: string | null;
  createdAt: string | null;
  updatedAt: string | null;

  /** The full raw sender ID object, for fields without a dedicated property. */
  raw: JsonObject;
}

/**
 * Build a {@link SenderId} from a raw API object.
 *
 * @internal
 */
export function toSenderId(data: JsonObject): SenderId {
  const id = optionalNumber(data['id']);

  return {
    id: id === null ? null : Math.trunc(id),
    uid: optionalString(data['uid']),
    senderId: optionalString(data['sender_id']),
    status: optionalString(data['status']),
    price: optionalString(data['price']),
    billingCycle: optionalString(data['billing_cycle']),
    validityDate: optionalString(data['validity_date']),
    company: optionalString(data['company']),
    country: optionalString(data['country']),
    emailAddress: optionalString(data['email_address']),
    phone: optionalString(data['phone']),
    createdAt: optionalString(data['created_at']),
    updatedAt: optionalString(data['updated_at']),
    raw: data,
  };
}
