import { describe, expect, it } from 'vitest';

import {
  messageGlobeSmtp,
  resolveSmtpConfig,
  type Encryption,
  type SmtpConfigOptions,
} from '../../src/email/smtp-config';
import { ConfigurationError } from '../../src/errors';

const base: SmtpConfigOptions = {
  host: 'smtp.example.com',
  port: 587,
  fromAddress: 'no-reply@example.com',
};

describe('resolveSmtpConfig', () => {
  it('normalises a valid config', () => {
    const config = resolveSmtpConfig({
      ...base,
      fromName: 'YourApp',
      username: 'user',
      password: 'secret',
      encryption: 'tls',
    });

    expect(config.host).toBe('smtp.example.com');
    expect(config.port).toBe(587);
    expect(config.fromAddress).toBe('no-reply@example.com');
    expect(config.fromName).toBe('YourApp');
    expect(config.username).toBe('user');
    expect(config.encryption).toBe('tls');
    expect(config.timeout).toBe(30_000);
  });

  it('defaults optional values', () => {
    const config = resolveSmtpConfig(base);

    expect(config.encryption).toBe('tls');
    expect(config.fromName).toBeNull();
    expect(config.username).toBeNull();
    expect(config.password).toBeNull();
  });

  it('rejects an empty host', () => {
    expect(() => resolveSmtpConfig({ ...base, host: '  ' })).toThrow(ConfigurationError);
  });

  it('rejects an out-of-range port', () => {
    expect(() => resolveSmtpConfig({ ...base, port: 0 })).toThrow(/between 1 and 65535/);
    expect(() => resolveSmtpConfig({ ...base, port: 70_000 })).toThrow(/between 1 and 65535/);
  });

  it('rejects a malformed from address', () => {
    expect(() => resolveSmtpConfig({ ...base, fromAddress: 'nope' })).toThrow(
      /Invalid from address/,
    );
  });

  it('rejects an unknown encryption', () => {
    expect(() =>
      resolveSmtpConfig({ ...base, encryption: 'quantum' as Encryption }),
    ).toThrow(/Invalid encryption/);
  });

  it('rejects a non-positive timeout', () => {
    expect(() => resolveSmtpConfig({ ...base, timeout: 0 })).toThrow(/positive number/);
  });
});

describe('messageGlobeSmtp', () => {
  it('builds the documented MessageGlobe preset', () => {
    const config = resolveSmtpConfig(
      messageGlobeSmtp({
        username: 'you@yourlogin.com',
        apiToken: 'XX|your-api-token',
        fromAddress: 'no-reply@yourapp.com',
        fromName: 'YourApp',
      }),
    );

    expect(config.host).toBe('dashboard.messageglobe.com');
    expect(config.port).toBe(465);
    expect(config.encryption).toBe('ssl');
    expect(config.username).toBe('you@yourlogin.com');
    // The API token doubles as the SMTP password.
    expect(config.password).toBe('XX|your-api-token');
    expect(config.fromName).toBe('YourApp');
  });

  it('omits the from name when not given', () => {
    const config = resolveSmtpConfig(
      messageGlobeSmtp({
        username: 'you@yourlogin.com',
        apiToken: 'XX|token',
        fromAddress: 'no-reply@yourapp.com',
      }),
    );

    expect(config.fromName).toBeNull();
  });
});
