import { optionalString, requiredString, type JsonObject } from '../internal/json';

/**
 * Attributes of a contact to create.
 *
 * At least one of {@link phone} or {@link email} must be provided.
 */
export interface ContactInput {
  /** Phone number with international prefix. A leading `+` is stripped. */
  phone?: string;

  /** Email address. */
  email?: string;

  firstName?: string;
  lastName?: string;
}

/**
 * A contact returned by the Contacts API.
 */
export interface Contact {
  uid: string;
  phone: string | null;
  email: string | null;
  firstName: string | null;
  lastName: string | null;

  /** Subscription status, e.g. `"subscribe"`. */
  status: string | null;

  createdAt: string | null;

  /** The full raw contact object, for fields without a dedicated property. */
  raw: JsonObject;
}

/**
 * A contact list (group) — the container contacts belong to.
 *
 * The API documents the group payload loosely, so common fields are surfaced
 * as properties and the full object is always available as {@link raw}.
 */
export interface Group {
  /** The list uid, used as the `groupId` by the Contacts client. */
  uid: string | null;

  name: string | null;
  createdAt: string | null;
  updatedAt: string | null;

  /** The full raw group object, for fields without a dedicated property. */
  raw: JsonObject;
}

/**
 * Build a {@link Contact} from a raw API object.
 *
 * @internal
 */
export function toContact(data: JsonObject): Contact {
  return {
    uid: requiredString(data['uid']),
    phone: optionalString(data['phone']),
    email: optionalString(data['email']),
    firstName: optionalString(data['first_name']),
    lastName: optionalString(data['last_name']),
    status: optionalString(data['status']),
    createdAt: optionalString(data['created_at']),
    raw: data,
  };
}

/**
 * Build a {@link Group} from a raw API object.
 *
 * @internal
 */
export function toGroup(data: JsonObject): Group {
  return {
    uid: optionalString(data['uid']),
    name: optionalString(data['name']),
    createdAt: optionalString(data['created_at']),
    updatedAt: optionalString(data['updated_at']),
    raw: data,
  };
}
