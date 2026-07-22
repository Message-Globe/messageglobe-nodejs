import type { ApiClientOptions } from '../config';
import { ValidationError } from '../errors';
import { RestClient } from '../http/rest-client';
import { dataObject, type JsonObject } from '../internal/json';
import { assertEmailAddress, normalizePhoneNumber, requireNonEmpty } from '../internal/validation';
import { toContact, type Contact, type ContactInput } from './types';

/**
 * Client for the MessageGlobe Contacts REST API (v3).
 *
 * Contacts live inside a list identified by its group id (the list uid).
 *
 * ```ts
 * const contacts = new ContactsClient({ apiToken: 'XX|your-api-token' });
 *
 * const contact = await contacts.create('list_uid_example', {
 *   phone: '393310000000',
 *   firstName: 'Jane',
 * });
 * ```
 *
 * @see https://dashboard.messageglobe.com/developers
 */
export class ContactsClient {
  readonly #rest: RestClient;

  constructor(options: ApiClientOptions | RestClient) {
    this.#rest = options instanceof RestClient ? options : new RestClient(options);
  }

  /**
   * Create a contact inside the given list.
   *
   * @param groupId The list uid the contact belongs to.
   * @param contact The contact attributes; at least a phone or an email.
   *
   * @throws {ValidationError} When the group id is empty or the contact is invalid.
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async create(groupId: string, contact: ContactInput): Promise<Contact> {
    const id = requireNonEmpty(groupId, 'A group id (list uid) is required to create a contact.');

    const payload = buildContactPayload(contact);

    const response = await this.#rest.post(`contacts/${encodeURIComponent(id)}/store`, payload);

    return toContact(dataObject(response));
  }

  /**
   * Delete a contact from the given list.
   *
   * @param groupId The list uid the contact belongs to.
   * @param uid The contact uid returned at creation.
   *
   * @throws {ValidationError} When the group id or contact uid is empty.
   * @throws {ApiError} When the API responds with an error, e.g. not found.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async delete(groupId: string, uid: string): Promise<void> {
    const id = requireNonEmpty(groupId, 'A group id (list uid) is required to delete a contact.');
    const contactUid = requireNonEmpty(uid, 'A contact uid is required to delete a contact.');

    await this.#rest.delete(
      `contacts/${encodeURIComponent(id)}/delete/${encodeURIComponent(contactUid)}`,
    );
  }
}

/**
 * Validate contact attributes and build the JSON request payload, omitting
 * fields that were not provided.
 *
 * @internal
 */
export function buildContactPayload(contact: ContactInput): JsonObject {
  const payload: JsonObject = {};

  if (contact.phone !== undefined) {
    payload['phone'] = normalizePhoneNumber(contact.phone);
  }

  if (contact.email !== undefined) {
    payload['email'] = assertEmailAddress(contact.email);
  }

  if (contact.firstName !== undefined) {
    payload['first_name'] = contact.firstName;
  }

  if (contact.lastName !== undefined) {
    payload['last_name'] = contact.lastName;
  }

  if (payload['phone'] === undefined && payload['email'] === undefined) {
    throw new ValidationError('A contact must have at least a phone or an email.');
  }

  return payload;
}
