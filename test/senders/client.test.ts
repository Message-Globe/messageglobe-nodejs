import { describe, expect, it } from 'vitest';

import { ApiError, ValidationError } from '../../src/errors';
import { SendersClient } from '../../src/senders/client';
import type { SenderIdInput } from '../../src/senders/types';
import { FakeHttpClient, jsonResponse } from '../support/fake-http-client';

const LIST_SUCCESS = JSON.stringify({
  status: 'success',
  message: null,
  data: [
    { id: 1, uid: 'sender_uid_example_1', sender_id: 'TuoSenderID', status: 'active' },
    { id: 2, uid: 'sender_uid_example_2', sender_id: 'AltroSender', status: 'pending' },
  ],
});

const SHOW_SUCCESS = JSON.stringify({
  status: 'success',
  message: null,
  data: {
    id: 1,
    uid: 'sender_uid_example_2',
    sender_id: 'TuoSenderID',
    status: 'active',
    price: '0',
  },
});

const NOT_FOUND = JSON.stringify({
  status: 'error',
  error: 0,
  message: 'locale.exceptions.not_found',
  data: 404,
});

const CREATE_SUCCESS = JSON.stringify({
  status: 'success',
  message: 'Sender ID creato con successo. In attesa di approvazione',
  data: { sender_id: 'TuoSenderID', uid: 'sender_uid_example_3', status: 'pending', id: 3 },
});

function validRequest(): SenderIdInput {
  return {
    senderId: 'TuoSender',
    company: 'La Tua Azienda',
    taxCode: 'ABCDEF12G34H567I',
    vatCode: '01234567890',
    address: 'Via Roma 1',
    city: 'Roma',
    province: 'RM',
    country: 'IT',
    emailAddress: 'you@example.com',
    phone: '391234567890',
    pecAddress: 'you@pec.example.com',
  };
}

function client(body: string, statusCode = 200) {
  const http = new FakeHttpClient(jsonResponse(statusCode, body));

  return { http, senders: new SendersClient({ apiToken: 'XX|token', httpClient: http }) };
}

describe('SendersClient', () => {
  it('parses the sender list', async () => {
    const { http, senders } = client(LIST_SUCCESS);

    const list = await senders.list();

    expect(http.method).toBe('GET');
    expect(http.url).toBe('https://dashboard.messageglobe.com/api/v3/sms-sender');
    expect(list).toHaveLength(2);
    expect(list[0]?.senderId).toBe('TuoSenderID');
    expect(list[0]?.id).toBe(1);
    expect(list[1]?.status).toBe('pending');
  });

  it('parses a single sender', async () => {
    const { http, senders } = client(SHOW_SUCCESS);

    const sender = await senders.show('TuoSenderID');

    expect(http.method).toBe('GET');
    expect(http.url).toBe('https://dashboard.messageglobe.com/api/v3/sms-sender/TuoSenderID');
    expect(sender.id).toBe(1);
    expect(sender.price).toBe('0');
  });

  it('throws ApiError when the sender is not found', async () => {
    const { senders } = client(NOT_FOUND, 404);

    const error = await senders.show('Missing').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('locale.exceptions.not_found');
    expect((error as ApiError).apiErrorCode).toBe(0);
    expect((error as ApiError).httpStatusCode).toBe(404);
  });

  it('sends every field on create', async () => {
    const { http, senders } = client(CREATE_SUCCESS);

    const sender = await senders.create(validRequest());

    expect(http.method).toBe('POST');
    expect(http.json).toEqual({
      sender_id: 'TuoSender',
      company: 'La Tua Azienda',
      tax_code: 'ABCDEF12G34H567I',
      vat_code: '01234567890',
      address: 'Via Roma 1',
      city: 'Roma',
      province: 'RM',
      country: 'IT',
      email_address: 'you@example.com',
      phone: '391234567890',
      pec_address: 'you@pec.example.com',
    });

    expect(sender.uid).toBe('sender_uid_example_3');
    expect(sender.status).toBe('pending');
  });

  it('rejects a request with a missing field', async () => {
    const { senders } = client(CREATE_SUCCESS);

    await expect(
      senders.create({ senderId: 'ABC' } as unknown as SenderIdInput),
    ).rejects.toThrow(/is required/);
  });

  it('rejects a sender id shorter than 3 characters', async () => {
    const { senders } = client(CREATE_SUCCESS);

    await expect(senders.create({ ...validRequest(), senderId: 'AB' })).rejects.toThrow(
      /between 3 and 11 characters/,
    );
  });

  it('rejects a sender id longer than 11 characters', async () => {
    const { senders } = client(CREATE_SUCCESS);

    await expect(
      senders.create({ ...validRequest(), senderId: 'ThisIsFarTooLong' }),
    ).rejects.toThrow(/between 3 and 11 characters/);
  });

  it('rejects a malformed PEC address', async () => {
    const { senders } = client(CREATE_SUCCESS);

    await expect(
      senders.create({ ...validRequest(), pecAddress: 'not-an-email' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('deletes a sender by name', async () => {
    const { http, senders } = client('{"status":"success","message":"deleted","data":null}');

    await senders.delete('TuoSenderID');

    expect(http.method).toBe('DELETE');
    expect(http.url).toBe('https://dashboard.messageglobe.com/api/v3/sms-sender/TuoSenderID');
  });

  it('rejects an empty name on delete', async () => {
    const { senders } = client('{"status":"success","data":null}');

    await expect(senders.delete('')).rejects.toBeInstanceOf(ValidationError);
  });
});
