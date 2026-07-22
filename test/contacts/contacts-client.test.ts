import { describe, expect, it } from 'vitest';

import { ContactsClient } from '../../src/contacts/contacts-client';
import { ApiError, ValidationError } from '../../src/errors';
import { FakeHttpClient, jsonResponse } from '../support/fake-http-client';

const CREATE_SUCCESS = JSON.stringify({
  status: 'success',
  message: 'Contatto aggiunto con successo',
  data: {
    uid: 'contact_uid_example',
    // The API returns the phone as a JSON number here.
    phone: 393310000000,
    created_at: '2025-01-01T12:02:39.000000Z',
    status: 'subscribe',
  },
});

const CREATE_ERROR = JSON.stringify({
  status: 'error',
  error: 1001,
  message: 'Errore di validazione dei dati',
  data: { errors: { phone: ['Cellulare non valido'] } },
});

const DELETE_SUCCESS = JSON.stringify({
  status: 'success',
  message: 'Contatto eliminato con successo',
  data: null,
});

const DELETE_NOT_FOUND = JSON.stringify({
  status: 'error',
  error: 1002,
  message: 'Risorsa non trovata',
  data: null,
});

function client(body: string, statusCode = 200) {
  const http = new FakeHttpClient(jsonResponse(statusCode, body));

  return { http, contacts: new ContactsClient({ apiToken: '26|token', httpClient: http }) };
}

describe('ContactsClient.create', () => {
  it('builds the request and parses the contact', async () => {
    const { http, contacts } = client(CREATE_SUCCESS);

    const contact = await contacts.create('list_uid_example', { phone: '393310000000' });

    expect(http.method).toBe('POST');
    expect(http.url).toBe(
      'https://dashboard.messageglobe.com/api/v3/contacts/list_uid_example/store',
    );
    expect(http.headers['Authorization']).toBe('Bearer 26|token');
    expect(http.json).toEqual({ phone: '393310000000' });

    expect(contact.uid).toBe('contact_uid_example');
    expect(contact.phone).toBe('393310000000');
    expect(contact.status).toBe('subscribe');
    expect(contact.createdAt).toBe('2025-01-01T12:02:39.000000Z');
  });

  it('sends the optional fields', async () => {
    const { http, contacts } = client(CREATE_SUCCESS);

    await contacts.create('list_uid_example', {
      phone: '393310000000',
      email: 'jane@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
    });

    expect(http.json).toEqual({
      phone: '393310000000',
      email: 'jane@example.com',
      first_name: 'Jane',
      last_name: 'Doe',
    });
  });

  it('rejects a contact without a phone or an email', async () => {
    const { contacts } = client(CREATE_SUCCESS);

    await expect(contacts.create('list_uid_example', {})).rejects.toThrow(
      /at least a phone or an email/,
    );
  });

  it('rejects a malformed email', async () => {
    const { contacts } = client(CREATE_SUCCESS);

    await expect(
      contacts.create('list_uid_example', { email: 'not-an-email' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('requires a group id', async () => {
    const { contacts } = client(CREATE_SUCCESS);

    await expect(contacts.create('   ', { phone: '393310000000' })).rejects.toThrow(
      /group id \(list uid\) is required/,
    );
  });

  it('flattens array error reasons into a single message', async () => {
    const { contacts } = client(CREATE_ERROR, 422);

    const error = await contacts
      .create('list_uid_example', { phone: '393310000000' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).apiErrorCode).toBe(1001);
    expect((error as ApiError).errors['phone']).toBe('Cellulare non valido');
  });
});

describe('ContactsClient.delete', () => {
  it('builds the request', async () => {
    const { http, contacts } = client(DELETE_SUCCESS);

    await contacts.delete('list_uid_example', 'contact_uid_example');

    expect(http.method).toBe('DELETE');
    expect(http.url).toBe(
      'https://dashboard.messageglobe.com/api/v3/contacts/list_uid_example/delete/contact_uid_example',
    );
    expect(http.body).toBeUndefined();
  });

  it('throws ApiError when the contact does not exist', async () => {
    const { contacts } = client(DELETE_NOT_FOUND, 404);

    const error = await contacts
      .delete('list_uid_example', 'missing')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).apiErrorCode).toBe(1002);
    expect((error as ApiError).message).toBe('Risorsa non trovata');
  });

  it('requires both identifiers', async () => {
    const { contacts } = client(DELETE_SUCCESS);

    await expect(contacts.delete('', 'contact_uid_example')).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(contacts.delete('list_uid_example', '')).rejects.toBeInstanceOf(ValidationError);
  });
});
