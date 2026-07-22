import { endpoint, resolveApiConfig, type ApiClientOptions, type ResolvedApiConfig } from '../config';
import { ApiError, TransportError } from '../errors';
import { isJsonObject, type JsonObject } from '../internal/json';
import { FetchHttpClient } from './fetch-client';
import { isSuccessful, type HttpClient, type HttpResponse } from './types';

/**
 * Internal JSON transport shared by the REST feature clients.
 *
 * It applies authentication headers, encodes and decodes JSON, and converts any
 * error response — a non-2xx status, or a body with `status: "error"` — into an
 * {@link ApiError}. The payload it returns is always a success.
 */
export class RestClient {
  readonly #config: ResolvedApiConfig;
  readonly #httpClient: HttpClient;

  constructor(options: ApiClientOptions) {
    this.#config = resolveApiConfig(options);
    this.#httpClient = options.httpClient ?? new FetchHttpClient();
  }

  /** The normalised configuration backing this client. */
  get config(): ResolvedApiConfig {
    return this.#config;
  }

  async get(path: string): Promise<unknown> {
    return this.#send('GET', path);
  }

  async post(path: string, payload: JsonObject = {}): Promise<unknown> {
    return this.#send('POST', path, payload);
  }

  async patch(path: string, payload: JsonObject = {}): Promise<unknown> {
    return this.#send('PATCH', path, payload);
  }

  async delete(path: string): Promise<unknown> {
    return this.#send('DELETE', path);
  }

  async #send(method: string, path: string, payload?: JsonObject): Promise<unknown> {
    const hasBody = payload !== undefined;

    const response = await this.#httpClient.request({
      method,
      url: endpoint(this.#config, path),
      headers: this.#headers(hasBody),
      body: hasBody ? encodeBody(payload) : undefined,
      signal: this.#timeoutSignal(),
    });

    return guard(response);
  }

  #headers(withContentType: boolean): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.#config.apiToken}`,
      Accept: 'application/json',
    };

    if (withContentType) {
      headers['Content-Type'] = 'application/json';
    }

    if (this.#config.acceptLanguage !== null) {
      headers['Accept-Language'] = this.#config.acceptLanguage;
    }

    if (this.#config.userAgent !== null) {
      headers['User-Agent'] = this.#config.userAgent;
    }

    return headers;
  }

  #timeoutSignal(): AbortSignal | undefined {
    // AbortSignal.timeout landed in Node 17.3; fall back to no timeout below that.
    return typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(this.#config.timeout)
      : undefined;
  }
}

/**
 * Encode a request payload as JSON.
 *
 * An empty payload becomes `"{}"` rather than `"[]"`, so no-parameter
 * POST/PATCH requests still send a valid empty JSON object.
 *
 * @throws {TransportError} When the payload cannot be encoded.
 */
function encodeBody(payload: JsonObject): string {
  if (Object.keys(payload).length === 0) {
    return '{}';
  }

  try {
    return JSON.stringify(payload);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new TransportError(`Failed to encode request payload: ${reason}`, { cause: error });
  }
}

/**
 * Decode a response body as JSON.
 *
 * @throws {TransportError} When the body is not a valid JSON object or array.
 */
function decodeBody(response: HttpResponse): unknown {
  if (response.body === '') {
    return {};
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(response.body);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new TransportError(`Failed to decode JSON response: ${reason}`, { cause: error });
  }

  if (typeof decoded !== 'object' || decoded === null) {
    throw new TransportError('Failed to decode JSON response: expected an object or array.');
  }

  return decoded;
}

/**
 * Return the decoded payload for a successful response, or throw.
 *
 * @throws {ApiError} When the API reports an error.
 * @throws {TransportError} When the body cannot be decoded.
 */
function guard(response: HttpResponse): unknown {
  const payload = decodeBody(response);

  const isErrorStatus = isJsonObject(payload) && payload['status'] === 'error';

  if (isSuccessful(response) && !isErrorStatus) {
    return payload;
  }

  const body = isJsonObject(payload) ? payload : {};

  const message =
    typeof body['message'] === 'string' && body['message'] !== ''
      ? body['message']
      : 'The API request failed.';

  const apiErrorCode = body['error'] === undefined ? null : toInteger(body['error']);

  throw new ApiError(message, {
    httpStatusCode: response.statusCode,
    apiErrorCode,
    errors: extractErrors(body),
    raw: payload,
  });
}

/**
 * Flatten a `data.errors` map into field => message strings.
 *
 * The API returns error reasons either as a string or as an array of strings
 * depending on the endpoint; both are normalised here.
 */
function extractErrors(payload: JsonObject): Record<string, string> {
  const data = payload['data'];
  if (!isJsonObject(data)) {
    return {};
  }

  const rawErrors = data['errors'];
  if (!isJsonObject(rawErrors)) {
    return {};
  }

  const errors: Record<string, string> = {};

  for (const [field, reason] of Object.entries(rawErrors)) {
    if (Array.isArray(reason)) {
      errors[field] = reason.map((item) => String(item)).join(' ');
    } else if (reason === null || typeof reason === 'object') {
      errors[field] = JSON.stringify(reason);
    } else {
      errors[field] = String(reason);
    }
  }

  return errors;
}

function toInteger(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);

  return Number.isNaN(parsed) ? null : Math.trunc(parsed);
}
