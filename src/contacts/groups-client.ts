import type { ApiClientOptions } from '../config';
import { RestClient } from '../http/rest-client';
import { dataObject } from '../internal/json';
import { requireNonEmpty } from '../internal/validation';
import { toGroup, type Group } from './types';

/**
 * Client for the MessageGlobe Lists (contact groups) REST API (v3).
 *
 * A group is a container of contacts, identified by its uid — the `groupId`
 * used by {@link ContactsClient}.
 *
 * ```ts
 * const groups = new GroupsClient({ apiToken: 'XX|your-api-token' });
 *
 * const group = await groups.create('Newsletter subscribers');
 * ```
 *
 * @see https://dashboard.messageglobe.com/developers
 */
export class GroupsClient {
  readonly #rest: RestClient;

  constructor(options: ApiClientOptions | RestClient) {
    this.#rest = options instanceof RestClient ? options : new RestClient(options);
  }

  /**
   * Create a new group.
   *
   * @throws {ValidationError} When the name is empty.
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async create(name: string): Promise<Group> {
    const groupName = requireNonEmpty(name, 'A group name is required.');

    return toGroup(dataObject(await this.#rest.post('contacts', { name: groupName })));
  }

  /**
   * Retrieve a single group by its uid.
   *
   * @throws {ValidationError} When the group id is empty.
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async show(groupId: string): Promise<Group> {
    const id = this.#requireGroupId(groupId);

    return toGroup(dataObject(await this.#rest.post(`contacts/${encodeURIComponent(id)}/show`)));
  }

  /**
   * Rename an existing group.
   *
   * @throws {ValidationError} When the group id or name is empty.
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async update(groupId: string, name: string): Promise<Group> {
    const id = this.#requireGroupId(groupId);
    const groupName = requireNonEmpty(name, 'A group name is required.');

    return toGroup(
      dataObject(await this.#rest.patch(`contacts/${encodeURIComponent(id)}`, { name: groupName })),
    );
  }

  /**
   * Delete a group.
   *
   * @throws {ValidationError} When the group id is empty.
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async delete(groupId: string): Promise<void> {
    const id = this.#requireGroupId(groupId);

    await this.#rest.delete(`contacts/${encodeURIComponent(id)}`);
  }

  /**
   * List all groups.
   *
   * The API returns paginated data whose exact shape is not documented, so the
   * raw decoded `data` value is returned as-is — typically including pagination
   * metadata alongside the groups themselves.
   *
   * @throws {ApiError} When the API responds with an error.
   * @throws {TransportError} When the request cannot be completed or decoded.
   */
  async list(): Promise<unknown> {
    return dataObject(await this.#rest.get('contacts'));
  }

  #requireGroupId(groupId: string): string {
    return requireNonEmpty(groupId, 'A group id (list uid) is required.');
  }
}
