import { describe, expect, it } from 'vitest';

import { DEFAULT_BASE_URL, endpoint, resolveApiConfig, type Language } from '../src/config';
import { ConfigurationError } from '../src/errors';

describe('resolveApiConfig', () => {
  it('applies the documented defaults', () => {
    const config = resolveApiConfig({ apiToken: 'XX|token' });

    expect(config.apiToken).toBe('XX|token');
    expect(config.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(config.acceptLanguage).toBeNull();
    expect(config.timeout).toBe(30_000);
    expect(config.userAgent).toBe('messageglobe-node-sdk');
  });

  it('rejects an empty token', () => {
    expect(() => resolveApiConfig({ apiToken: '   ' })).toThrow(/token must not be empty/);
  });

  it('rejects an empty base URL', () => {
    expect(() => resolveApiConfig({ apiToken: 'XX|token', baseUrl: '' })).toThrow(
      /base URL must not be empty/,
    );
  });

  it('strips trailing slashes from the base URL', () => {
    const config = resolveApiConfig({
      apiToken: 'XX|token',
      baseUrl: 'https://example.com/api/v3//',
    });

    expect(config.baseUrl).toBe('https://example.com/api/v3');
  });

  it('accepts the supported languages', () => {
    expect(resolveApiConfig({ apiToken: 'XX|t', acceptLanguage: 'it' }).acceptLanguage).toBe('it');
    expect(resolveApiConfig({ apiToken: 'XX|t', acceptLanguage: 'en' }).acceptLanguage).toBe('en');
  });

  it('rejects an unsupported language', () => {
    expect(() => resolveApiConfig({ apiToken: 'XX|t', acceptLanguage: 'de' as Language })).toThrow(
      ConfigurationError,
    );
  });

  it('rejects a non-positive timeout', () => {
    expect(() => resolveApiConfig({ apiToken: 'XX|t', timeout: 0 })).toThrow(/positive number/);
  });

  it('allows omitting the user agent', () => {
    expect(resolveApiConfig({ apiToken: 'XX|t', userAgent: null }).userAgent).toBeNull();
  });
});

describe('endpoint', () => {
  it('joins the base URL and path exactly once', () => {
    const config = resolveApiConfig({ apiToken: 'XX|token' });

    expect(endpoint(config, 'sms/send')).toBe(`${DEFAULT_BASE_URL}/sms/send`);
    expect(endpoint(config, '/sms/send')).toBe(`${DEFAULT_BASE_URL}/sms/send`);
  });
});
