/**
 * Minimal HTTP abstraction used by the REST transport.
 *
 * The SDK ships with a `fetch`-based implementation
 * ({@link FetchHttpClient}), but any client may be supplied as long as it
 * fulfils this contract — useful for testing, or for reusing a host
 * application's HTTP stack.
 */

/** A single outbound HTTP request. */
export interface HttpRequest {
  /** HTTP method, e.g. `"GET"` or `"POST"`. */
  method: string;

  /** Fully-qualified request URL. */
  url: string;

  /** Header name => value pairs. */
  headers: Record<string, string>;

  /** Raw request body, or `undefined` for none. */
  body?: string | undefined;

  /** Abort signal applied by the caller's timeout, when there is one. */
  signal?: AbortSignal | undefined;
}

/** A single inbound HTTP response. */
export interface HttpResponse {
  /** HTTP status code. */
  statusCode: number;

  /** Raw response body. */
  body: string;

  /** Lower-cased header name => value pairs. */
  headers: Record<string, string>;
}

/**
 * Contract for a pluggable HTTP client.
 *
 * Implementations should throw a
 * {@link import('../errors').TransportError TransportError} when a request
 * cannot be completed.
 */
export interface HttpClient {
  request(request: HttpRequest): Promise<HttpResponse>;
}

/**
 * True for any 2xx status code.
 */
export function isSuccessful(response: HttpResponse): boolean {
  return response.statusCode >= 200 && response.statusCode < 300;
}
