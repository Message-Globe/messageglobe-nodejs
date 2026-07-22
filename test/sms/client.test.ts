import { describe, expect, it } from 'vitest';

import { ApiError } from '../../src/errors';
import { SmsClient } from '../../src/sms/client';
import { toSmsResponse } from '../../src/sms/types';
import { FakeHttpClient, jsonResponse } from '../support/fake-http-client';

const SUCCESS_BODY = JSON.stringify({
  status: 'success',
  message: 'The message was scheduled correctly',
  data: {
    message_id: '11111111-2222-3333-4444-555555555555',
    gateway: 'HQ',
    sender_id: 'YourName',
    recipient: '393612345678',
    country: 'IT',
    message: 'This is a test message',
    sms_count: 1,
    sms_type: 'plain',
    status: 'Sent',
    cost: 0.06,
    created_at: '2024-06-28T11:41:51.000000Z',
  },
});

const ERROR_BODY = JSON.stringify({
  status: 'error',
  error: 200,
  message: 'Invalid params',
  data: {
    errors: {
      recipient: '393612345678 non è un numero mobile valido',
    },
  },
});

describe('SmsClient.send', () => {
  it('builds the request and parses the response', async () => {
    const http = new FakeHttpClient(jsonResponse(200, SUCCESS_BODY));
    const client = new SmsClient({
      apiToken: 'XX|token',
      acceptLanguage: 'en',
      httpClient: http,
    });

    const response = await client.send({
      to: '393612345678',
      from: 'YourName',
      message: 'This is a test message',
      gateway: 'HQ',
    });

    expect(http.method).toBe('POST');
    expect(http.url).toBe('https://dashboard.messageglobe.com/api/v3/sms/send');
    expect(http.headers['Authorization']).toBe('Bearer XX|token');
    expect(http.headers['Accept']).toBe('application/json');
    expect(http.headers['Content-Type']).toBe('application/json');
    expect(http.headers['Accept-Language']).toBe('en');

    expect(http.json).toMatchObject({
      recipient: '393612345678',
      sender_id: 'YourName',
      gateway: 'HQ',
    });

    expect(response.messageId).toBe('11111111-2222-3333-4444-555555555555');
    expect(response.results).toHaveLength(1);
    expect(response.message).toBe('The message was scheduled correctly');
    expect(response.results[0]?.cost).toBe(0.06);
    expect(response.results[0]?.status).toBe('Sent');
    expect(response.results[0]?.country).toBe('IT');
    expect(response.results[0]?.smsCount).toBe(1);
  });

  it('omits Accept-Language when no language is configured', async () => {
    const http = new FakeHttpClient(jsonResponse(200, SUCCESS_BODY));
    const client = new SmsClient({ apiToken: 'XX|token', httpClient: http });

    await client.send({ to: '393612345678', from: 'YourName', message: 'Hi' });

    expect(http.headers['Accept-Language']).toBeUndefined();
  });

  it('throws ApiError on an error response', async () => {
    const http = new FakeHttpClient(jsonResponse(422, ERROR_BODY));
    const client = new SmsClient({ apiToken: 'XX|token', httpClient: http });

    const error = await client
      .send({ to: '393612345678', from: 'YourName', message: 'Hi' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('Invalid params');
    expect((error as ApiError).apiErrorCode).toBe(200);
    expect((error as ApiError).httpStatusCode).toBe(422);
    expect((error as ApiError).errors).toHaveProperty('recipient');
  });

  it('throws when status is "error" even on HTTP 200', async () => {
    const http = new FakeHttpClient(jsonResponse(200, ERROR_BODY));
    const client = new SmsClient({ apiToken: 'XX|token', httpClient: http });

    await expect(
      client.send({ to: '393612345678', from: 'YourName', message: 'Hi' }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe('SmsClient.status', () => {
  it('builds a GET request without a Content-Type header', async () => {
    const http = new FakeHttpClient(jsonResponse(200, SUCCESS_BODY));
    const client = new SmsClient({ apiToken: 'XX|token', httpClient: http });

    const result = await client.status('11111111-2222-3333-4444-555555555555');

    expect(http.method).toBe('GET');
    expect(http.url).toBe(
      'https://dashboard.messageglobe.com/api/v3/sms/status/11111111-2222-3333-4444-555555555555',
    );
    expect(http.headers['Content-Type']).toBeUndefined();
    expect(http.body).toBeUndefined();
    expect(result.messageId).toBe('11111111-2222-3333-4444-555555555555');
  });

  it('rejects an empty message id', async () => {
    const http = new FakeHttpClient(jsonResponse(200, SUCCESS_BODY));
    const client = new SmsClient({ apiToken: 'XX|token', httpClient: http });

    await expect(client.status('  ')).rejects.toThrow(/message id is required/);
  });

  it('percent-encodes the message id', async () => {
    const http = new FakeHttpClient(jsonResponse(200, SUCCESS_BODY));
    const client = new SmsClient({ apiToken: 'XX|token', httpClient: http });

    await client.status('a b/c');

    expect(http.url).toBe('https://dashboard.messageglobe.com/api/v3/sms/status/a%20b%2Fc');
  });
});

describe('toSmsResponse', () => {
  it('parses a single data object', () => {
    const response = toSmsResponse({
      status: 'success',
      message: 'ok',
      data: { message_id: 'abc', recipient: '393612345678' },
    });

    expect(response.results).toHaveLength(1);
    expect(response.messageId).toBe('abc');
    expect(response.message).toBe('ok');
  });

  it('parses a data array', () => {
    const response = toSmsResponse({
      status: 'success',
      message: 'ok',
      data: [
        { message_id: 'a', recipient: '111111111' },
        { message_id: 'b', recipient: '222222222' },
      ],
    });

    expect(response.results).toHaveLength(2);
    expect(response.results[0]?.messageId).toBe('a');
    expect(response.results[1]?.messageId).toBe('b');
  });

  it('yields no results for empty data', () => {
    const response = toSmsResponse({ status: 'success', message: 'ok', data: [] });

    expect(response.results).toHaveLength(0);
    expect(response.messageId).toBeNull();
  });

  it('defaults missing fields rather than throwing', () => {
    const response = toSmsResponse({ data: { message_id: 'abc' } });

    expect(response.message).toBe('');
    expect(response.results[0]?.cost).toBeNull();
    expect(response.results[0]?.smsCount).toBe(0);
    expect(response.results[0]?.status).toBeNull();
  });
});
