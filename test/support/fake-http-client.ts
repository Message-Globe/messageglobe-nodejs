import type { HttpClient, HttpRequest, HttpResponse } from '../../src/http/types';

/**
 * Test double that records every request and replays canned responses.
 *
 * Pass one response to reuse it for every call, or several to return them in
 * order.
 */
export class FakeHttpClient implements HttpClient {
  readonly requests: HttpRequest[] = [];

  readonly #responses: HttpResponse[];

  constructor(...responses: HttpResponse[]) {
    if (responses.length === 0) {
      throw new Error('FakeHttpClient needs at least one response.');
    }

    this.#responses = responses;
  }

  request(request: HttpRequest): Promise<HttpResponse> {
    this.requests.push(request);

    const index = Math.min(this.requests.length - 1, this.#responses.length - 1);

    return Promise.resolve(this.#responses[index] as HttpResponse);
  }

  /** The most recent request. */
  get lastRequest(): HttpRequest {
    const request = this.requests.at(-1);

    if (request === undefined) {
      throw new Error('No request was made.');
    }

    return request;
  }

  get method(): string {
    return this.lastRequest.method;
  }

  get url(): string {
    return this.lastRequest.url;
  }

  get headers(): Record<string, string> {
    return this.lastRequest.headers;
  }

  get body(): string | undefined {
    return this.lastRequest.body;
  }

  /** The most recent request body, parsed as JSON. */
  get json(): Record<string, unknown> {
    return JSON.parse(this.body ?? 'null') as Record<string, unknown>;
  }
}

/**
 * Build an {@link HttpResponse} with a JSON body.
 */
export function jsonResponse(statusCode: number, body: string): HttpResponse {
  return {
    statusCode,
    body,
    headers: { 'content-type': 'application/json' },
  };
}
