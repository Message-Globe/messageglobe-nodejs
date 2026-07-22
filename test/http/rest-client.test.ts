import { describe, expect, it } from 'vitest';

import { ApiError, TransportError } from '../../src/errors';
import { FetchHttpClient } from '../../src/http/fetch-client';
import { RestClient } from '../../src/http/rest-client';
import { FakeHttpClient, jsonResponse } from '../support/fake-http-client';

function rest(...responses: ReturnType<typeof jsonResponse>[]) {
  const http = new FakeHttpClient(...responses);

  return { http, client: new RestClient({ apiToken: 'XX|token', httpClient: http }) };
}

describe('RestClient', () => {
  it('sends the auth and accept headers', async () => {
    const { http, client } = rest(jsonResponse(200, '{"status":"success"}'));

    await client.get('ping');

    expect(http.headers['Authorization']).toBe('Bearer XX|token');
    expect(http.headers['Accept']).toBe('application/json');
    expect(http.headers['User-Agent']).toBe('messageglobe-node-sdk');
  });

  it('encodes an empty payload as an empty JSON object', async () => {
    const { http, client } = rest(jsonResponse(200, '{"status":"success"}'));

    await client.post('thing');

    expect(http.body).toBe('{}');
    expect(http.headers['Content-Type']).toBe('application/json');
  });

  it('omits the body and Content-Type on GET and DELETE', async () => {
    const { http, client } = rest(jsonResponse(200, '{"status":"success"}'));

    await client.get('thing');
    expect(http.body).toBeUndefined();
    expect(http.headers['Content-Type']).toBeUndefined();

    await client.delete('thing');
    expect(http.body).toBeUndefined();
    expect(http.headers['Content-Type']).toBeUndefined();
  });

  it('treats an empty response body as an empty object', async () => {
    const { client } = rest({ statusCode: 204, body: '', headers: {} });

    await expect(client.delete('thing')).resolves.toEqual({});
  });

  it('throws TransportError on an undecodable body', async () => {
    const { client } = rest(jsonResponse(200, 'not json at all'));

    await expect(client.get('thing')).rejects.toBeInstanceOf(TransportError);
  });

  it('throws TransportError on a non-object JSON body', async () => {
    const { client } = rest(jsonResponse(200, '42'));

    await expect(client.get('thing')).rejects.toThrow(/expected an object or array/);
  });

  it('falls back to a generic message when the error body has none', async () => {
    const { client } = rest(jsonResponse(500, '{}'));

    const error = await client.get('thing').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('The API request failed.');
    expect((error as ApiError).httpStatusCode).toBe(500);
  });

  it('keeps the raw payload on the error', async () => {
    const body = '{"status":"error","error":7,"message":"Nope"}';
    const { client } = rest(jsonResponse(400, body));

    const error = (await client.get('thing').catch((caught: unknown) => caught)) as ApiError;

    expect(error.raw).toEqual({ status: 'error', error: 7, message: 'Nope' });
    expect(error.apiErrorCode).toBe(7);
  });

  it('joins array error reasons and stringifies object reasons', async () => {
    const body = JSON.stringify({
      status: 'error',
      message: 'Validation failed',
      data: {
        errors: {
          phone: ['Too short', 'Not mobile'],
          name: 'Required',
          meta: { nested: true },
        },
      },
    });

    const { client } = rest(jsonResponse(422, body));

    const error = (await client.get('thing').catch((caught: unknown) => caught)) as ApiError;

    expect(error.errors['phone']).toBe('Too short Not mobile');
    expect(error.errors['name']).toBe('Required');
    expect(error.errors['meta']).toBe('{"nested":true}');
  });

  it('exposes an immutable errors map', async () => {
    const { client } = rest(jsonResponse(422, '{"status":"error","message":"x"}'));

    const error = (await client.get('thing').catch((caught: unknown) => caught)) as ApiError;

    expect(Object.isFrozen(error.errors)).toBe(true);
  });
});

describe('FetchHttpClient', () => {
  it('passes the method, headers, and body through to fetch', async () => {
    let seenUrl: string | undefined;
    let seenInit: RequestInit | undefined;

    const fakeFetch = ((url: string, init: RequestInit) => {
      seenUrl = url;
      seenInit = init;

      return Promise.resolve(
        new Response('{"ok":true}', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }) as unknown as typeof fetch;

    const response = await new FetchHttpClient(fakeFetch).request({
      method: 'post',
      url: 'https://example.com/thing',
      headers: { Accept: 'application/json' },
      body: '{"a":1}',
    });

    expect(seenUrl).toBe('https://example.com/thing');
    expect(seenInit?.method).toBe('POST');
    expect(seenInit?.body).toBe('{"a":1}');
    expect(response.statusCode).toBe(200);
    expect(response.body).toBe('{"ok":true}');
    // Response headers are lower-cased for predictable lookups.
    expect(response.headers['content-type']).toContain('application/json');
  });

  it('wraps a network failure in a TransportError', async () => {
    const failing = (() => Promise.reject(new Error('ECONNREFUSED'))) as unknown as typeof fetch;

    await expect(
      new FetchHttpClient(failing).request({
        method: 'GET',
        url: 'https://example.com',
        headers: {},
      }),
    ).rejects.toBeInstanceOf(TransportError);
  });

  it('reports an aborted request as a timeout', async () => {
    const aborting = (() => {
      const error = new Error('aborted');
      error.name = 'TimeoutError';

      return Promise.reject(error);
    }) as unknown as typeof fetch;

    await expect(
      new FetchHttpClient(aborting).request({
        method: 'GET',
        url: 'https://example.com',
        headers: {},
      }),
    ).rejects.toThrow(/timed out/);
  });
});
