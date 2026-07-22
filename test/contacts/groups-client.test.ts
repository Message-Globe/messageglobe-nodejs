import { describe, expect, it } from 'vitest';

import { GroupsClient } from '../../src/contacts/groups-client';
import { ApiError, ValidationError } from '../../src/errors';
import { FakeHttpClient, jsonResponse } from '../support/fake-http-client';

const GROUP_SUCCESS = JSON.stringify({
  status: 'success',
  data: {
    uid: 'list_uid_example',
    name: 'Codeglen',
    created_at: '2025-01-01T12:02:39.000000Z',
  },
});

const ERROR = JSON.stringify({
  status: 'error',
  message: "Descrizione leggibile dell'errore.",
});

function client(body: string, statusCode = 200) {
  const http = new FakeHttpClient(jsonResponse(statusCode, body));

  return { http, groups: new GroupsClient({ apiToken: '26|token', httpClient: http }) };
}

describe('GroupsClient', () => {
  it('creates a group by name', async () => {
    const { http, groups } = client(GROUP_SUCCESS);

    const group = await groups.create('Codeglen');

    expect(http.method).toBe('POST');
    expect(http.url).toBe('https://dashboard.messageglobe.com/api/v3/contacts');
    expect(http.json).toEqual({ name: 'Codeglen' });
    expect(group.uid).toBe('list_uid_example');
    expect(group.name).toBe('Codeglen');
    expect(group.updatedAt).toBeNull();
  });

  it('rejects an empty name on create', async () => {
    const { groups } = client(GROUP_SUCCESS);

    await expect(groups.create('   ')).rejects.toBeInstanceOf(ValidationError);
  });

  it('reads a group with POST and an empty JSON body', async () => {
    const { http, groups } = client(GROUP_SUCCESS);

    await groups.show('list_uid_example');

    expect(http.method).toBe('POST');
    expect(http.url).toBe(
      'https://dashboard.messageglobe.com/api/v3/contacts/list_uid_example/show',
    );
    expect(http.body).toBe('{}');
  });

  it('renames a group with PATCH', async () => {
    const { http, groups } = client(GROUP_SUCCESS);

    await groups.update('list_uid_example', 'Codeglen Update');

    expect(http.method).toBe('PATCH');
    expect(http.url).toBe('https://dashboard.messageglobe.com/api/v3/contacts/list_uid_example');
    expect(http.json).toEqual({ name: 'Codeglen Update' });
  });

  it('rejects an empty name on update', async () => {
    const { groups } = client(GROUP_SUCCESS);

    await expect(groups.update('list_uid_example', ' ')).rejects.toBeInstanceOf(ValidationError);
  });

  it('deletes a group', async () => {
    const { http, groups } = client('{"status":"success","data":null}');

    await groups.delete('list_uid_example');

    expect(http.method).toBe('DELETE');
    expect(http.url).toBe('https://dashboard.messageglobe.com/api/v3/contacts/list_uid_example');
  });

  it('requires a group id', async () => {
    const { groups } = client(GROUP_SUCCESS);

    await expect(groups.delete('')).rejects.toThrow(/group id \(list uid\) is required/);
  });

  it('returns the raw paginated data from list', async () => {
    const { http, groups } = client(
      '{"status":"success","data":{"current_page":1,"data":[{"uid":"a"}]}}',
    );

    const data = (await groups.list()) as { current_page: number };

    expect(http.method).toBe('GET');
    expect(data.current_page).toBe(1);
  });

  it('throws ApiError with a null code when the body carries no error field', async () => {
    const { groups } = client(ERROR, 422);

    const error = await groups.create('X').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe("Descrizione leggibile dell'errore.");
    expect((error as ApiError).apiErrorCode).toBeNull();
    expect((error as ApiError).errors).toEqual({});
  });
});
