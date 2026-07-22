import { describe, expect, it } from 'vitest';

import { ConfigurationError } from '../src/errors';
import { MessageGlobe } from '../src/messageglobe';
import { FakeHttpClient, jsonResponse } from './support/fake-http-client';

const SMTP = {
  host: 'smtp.example.com',
  port: 587,
  fromAddress: 'no-reply@example.com',
};

describe('MessageGlobe', () => {
  it('exposes every REST feature when an API token is given', () => {
    const mg = new MessageGlobe({ apiToken: 'XX|token' });

    expect(mg.hasSms).toBe(true);
    expect(mg.hasContacts).toBe(true);
    expect(mg.hasGroups).toBe(true);
    expect(mg.hasSenders).toBe(true);
    expect(mg.hasEmail).toBe(false);

    expect(() => mg.sms).not.toThrow();
    expect(() => mg.contacts).not.toThrow();
    expect(() => mg.groups).not.toThrow();
    expect(() => mg.senders).not.toThrow();
  });

  it('throws when reaching for an unconfigured feature', () => {
    const mg = new MessageGlobe({ apiToken: 'XX|token' });

    expect(() => mg.email).toThrow(ConfigurationError);
    expect(() => mg.email).toThrow(/Email support is not configured/);
  });

  it('supports an email-only configuration', () => {
    const mg = new MessageGlobe({ smtp: SMTP });

    expect(mg.hasEmail).toBe(true);
    expect(mg.hasSms).toBe(false);
    expect(() => mg.sms).toThrow(/SMS support is not configured/);
    expect(() => mg.contacts).toThrow(/Contacts support is not configured/);
    expect(() => mg.groups).toThrow(/Groups support is not configured/);
    expect(() => mg.senders).toThrow(/Sender ID support is not configured/);
  });

  it('supports both features at once', () => {
    const mg = new MessageGlobe({ apiToken: 'XX|token', smtp: SMTP });

    expect(mg.hasSms).toBe(true);
    expect(mg.hasEmail).toBe(true);
  });

  it('requires at least one of apiToken or smtp', () => {
    expect(() => new MessageGlobe({})).toThrow(/Provide an "apiToken", an "smtp"/);
  });

  it('propagates configuration errors from the API token', () => {
    expect(() => new MessageGlobe({ apiToken: '  ' })).toThrow(ConfigurationError);
  });

  it('shares one HTTP client across the REST features', async () => {
    const http = new FakeHttpClient(
      jsonResponse(200, '{"status":"success","data":{"message_id":"abc"}}'),
      jsonResponse(200, '{"status":"success","data":{"uid":"group_uid"}}'),
    );

    const mg = new MessageGlobe({
      apiToken: 'XX|token',
      acceptLanguage: 'it',
      httpClient: http,
    });

    await mg.sms.send({ to: '393612345678', from: 'YourName', message: 'Hi' });
    await mg.groups.create('My list');

    expect(http.requests).toHaveLength(2);
    expect(http.requests[0]?.url).toBe('https://dashboard.messageglobe.com/api/v3/sms/send');
    expect(http.requests[1]?.url).toBe('https://dashboard.messageglobe.com/api/v3/contacts');
    // The shared config reaches every client.
    expect(http.requests[1]?.headers['Accept-Language']).toBe('it');
  });

  it('closes cleanly when email is not configured', async () => {
    const mg = new MessageGlobe({ apiToken: 'XX|token' });

    await expect(mg.close()).resolves.toBeUndefined();
  });
});
