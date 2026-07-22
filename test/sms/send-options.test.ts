import { describe, expect, it } from 'vitest';

import { ValidationError } from '../../src/errors';
import { buildSendPayload } from '../../src/sms/client';
import { detectSmsType } from '../../src/sms/gsm';

describe('buildSendPayload', () => {
  it('builds the payload for a single recipient', () => {
    expect(
      buildSendPayload({
        to: '393612345678',
        from: 'YourName',
        message: 'This is a test message',
        gateway: 'HQ',
      }),
    ).toEqual({
      recipient: '393612345678',
      sender_id: 'YourName',
      type: 'plain',
      message: 'This is a test message',
      gateway: 'HQ',
    });
  });

  it('defaults to the HQ gateway and plain type', () => {
    const payload = buildSendPayload({ to: '393612345678', from: 'YourName', message: 'Hi' });

    expect(payload['gateway']).toBe('HQ');
    expect(payload['type']).toBe('plain');
  });

  it('accumulates multiple recipients from an array', () => {
    const payload = buildSendPayload({
      to: ['393612345678', '880172145789'],
      from: 'YourName',
      message: 'Hello',
    });

    expect(payload['recipient']).toBe('393612345678,880172145789');
  });

  it('splits comma-separated recipients', () => {
    const payload = buildSendPayload({
      to: '393612345678, 880172145789',
      from: 'YourName',
      message: 'Hello',
    });

    expect(payload['recipient']).toBe('393612345678,880172145789');
  });

  it('strips a leading plus from recipients', () => {
    const payload = buildSendPayload({ to: '+393612345678', from: 'YourName', message: 'Hi' });

    expect(payload['recipient']).toBe('393612345678');
  });

  it('rejects a malformed recipient', () => {
    expect(() => buildSendPayload({ to: 'not-a-number', from: 'X', message: 'Hi' })).toThrow(
      ValidationError,
    );
  });

  it('requires at least one recipient', () => {
    expect(() => buildSendPayload({ to: [], from: 'YourName', message: 'Hi' })).toThrow(
      /at least one recipient/,
    );
  });

  it('includes the callback URL when set', () => {
    const payload = buildSendPayload({
      to: '393612345678',
      from: 'YourName',
      message: 'Hi',
      dlrCallbackUrl: 'https://example.com/dlr',
    });

    expect(payload['dlr_callback_url']).toBe('https://example.com/dlr');
  });

  it('rejects a malformed callback URL', () => {
    expect(() =>
      buildSendPayload({
        to: '393612345678',
        from: 'YourName',
        message: 'Hi',
        dlrCallbackUrl: 'not a url',
      }),
    ).toThrow(ValidationError);
  });

  it('requires a sender id on the HQ gateway', () => {
    expect(() => buildSendPayload({ to: '393612345678', message: 'Hi', gateway: 'HQ' })).toThrow(
      /sender_id is required/,
    );
  });

  it('does not require a sender id on the LQ gateway', () => {
    const payload = buildSendPayload({ to: '393612345678', message: 'Hi', gateway: 'LQ' });

    expect(payload['gateway']).toBe('LQ');
    expect(payload['sender_id']).toBe('');
  });

  it('enforces the alphanumeric sender id length', () => {
    expect(() =>
      buildSendPayload({ to: '393612345678', from: 'ThisNameIsWayTooLong', message: 'Hi' }),
    ).toThrow(/must not exceed 11 characters/);
  });

  it('allows a numeric sender id longer than 11 characters', () => {
    const payload = buildSendPayload({
      to: '393612345678',
      from: '391234567890123',
      message: 'Hi',
    });

    expect(payload['sender_id']).toBe('391234567890123');
  });

  it('rejects an empty message', () => {
    expect(() => buildSendPayload({ to: '393612345678', from: 'YourName', message: '' })).toThrow(
      /non-empty message/,
    );
  });

  it('rejects an unknown gateway', () => {
    expect(() =>
      buildSendPayload({
        to: '393612345678',
        from: 'YourName',
        message: 'Hi',
        gateway: 'XX' as 'HQ',
      }),
    ).toThrow(/Invalid gateway/);
  });

  it('picks the type from the content when type is "auto"', () => {
    const payload = buildSendPayload({
      to: '393612345678',
      from: 'YourName',
      message: 'emoji 🚀',
      type: 'auto',
    });

    expect(payload['type']).toBe('unicode');
  });

  it('keeps an explicit type', () => {
    const payload = buildSendPayload({
      to: '393612345678',
      from: 'YourName',
      message: 'Привет',
      type: 'plain',
    });

    expect(payload['type']).toBe('plain');
  });
});

describe('detectSmsType', () => {
  it('returns plain for GSM 03.38 characters', () => {
    expect(detectSmsType('Hello world! àèéù')).toBe('plain');
  });

  it('returns plain for the GSM extension characters', () => {
    expect(detectSmsType('Cost: 10€ [ok]')).toBe('plain');
  });

  it('returns unicode for non-GSM characters', () => {
    expect(detectSmsType('Привет 😀')).toBe('unicode');
  });

  it('treats an empty message as plain', () => {
    expect(detectSmsType('')).toBe('plain');
  });
});
