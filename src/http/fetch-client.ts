import { TransportError } from '../errors';
import type { HttpClient, HttpRequest, HttpResponse } from './types';

/**
 * Zero-dependency HTTP client backed by the global `fetch` (Node 18+).
 */
export class FetchHttpClient implements HttpClient {
  readonly #fetch: typeof fetch;

  /**
   * @param fetchImpl Custom `fetch` implementation. Defaults to the global one.
   *
   * @throws {TransportError} When no `fetch` implementation is available.
   */
  constructor(fetchImpl?: typeof fetch) {
    const resolved = fetchImpl ?? globalThis.fetch;

    if (typeof resolved !== 'function') {
      throw new TransportError(
        'No global fetch implementation was found. Use Node.js 18+, or pass a custom HTTP client.',
      );
    }

    // Bind so the global fetch keeps its expected `this`.
    this.#fetch = fetchImpl ?? resolved.bind(globalThis);
  }

  async request(request: HttpRequest): Promise<HttpResponse> {
    let response: Response;

    try {
      response = await this.#fetch(request.url, {
        method: request.method.toUpperCase(),
        headers: request.headers,
        body: request.body,
        signal: request.signal,
      });
    } catch (error) {
      if (isAbortError(error)) {
        throw new TransportError(`The request to ${request.url} timed out.`, { cause: error });
      }

      throw new TransportError(`HTTP request failed: ${describe(error)}`, { cause: error });
    }

    let body: string;
    try {
      body = await response.text();
    } catch (error) {
      throw new TransportError(`Failed to read the response body: ${describe(error)}`, {
        cause: error,
      });
    }

    const headers: Record<string, string> = {};
    response.headers.forEach((value, name) => {
      headers[name.toLowerCase()] = value;
    });

    return { statusCode: response.status, body, headers };
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError');
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
