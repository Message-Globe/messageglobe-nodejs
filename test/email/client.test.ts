import { describe, expect, it } from 'vitest';

import { EmailClient, type EmailTransport, type MailPayload } from '../../src/email/client';
import { EmailError, ValidationError } from '../../src/errors';

/** Records the mail it is handed, and optionally fails. */
class FakeTransport implements EmailTransport {
  readonly sent: MailPayload[] = [];
  closed = false;

  constructor(private readonly failure?: Error) {}

  sendMail(mail: MailPayload): Promise<unknown> {
    this.sent.push(mail);

    if (this.failure !== undefined) {
      return Promise.reject(this.failure);
    }

    return Promise.resolve({
      messageId: '<abc@example.com>',
      accepted: ['jane@example.com'],
      rejected: [],
      response: '250 OK',
    });
  }

  close(): void {
    this.closed = true;
  }

  get lastMail(): MailPayload {
    const mail = this.sent.at(-1);

    if (mail === undefined) {
      throw new Error('No mail was sent.');
    }

    return mail;
  }
}

function client(transport: EmailTransport) {
  return new EmailClient({
    host: 'smtp.example.com',
    port: 587,
    fromAddress: 'no-reply@yourapp.com',
    fromName: 'YourApp',
    transport,
  });
}

describe('EmailClient.send', () => {
  it('maps every field onto the transport payload', async () => {
    const transport = new FakeTransport();

    const result = await client(transport).send({
      to: { email: 'jane@example.com', name: 'Jane' },
      cc: 'cc@example.com',
      bcc: ['bcc@example.com'],
      replyTo: 'reply@example.com',
      from: { email: 'sender@example.com', name: 'Sender' },
      subject: 'Hi',
      html: '<p>Hello</p>',
      text: 'Hello',
      headers: { 'X-Campaign': '42' },
    });

    const mail = transport.lastMail;

    expect(mail.to).toEqual([{ address: 'jane@example.com', name: 'Jane' }]);
    expect(mail.cc).toEqual([{ address: 'cc@example.com' }]);
    expect(mail.bcc).toEqual([{ address: 'bcc@example.com' }]);
    expect(mail.replyTo).toEqual({ address: 'reply@example.com' });
    expect(mail.from).toEqual({ address: 'sender@example.com', name: 'Sender' });
    expect(mail.subject).toBe('Hi');
    expect(mail.html).toBe('<p>Hello</p>');
    expect(mail.text).toBe('Hello');
    expect(mail.headers).toEqual({ 'X-Campaign': '42' });

    expect(result.messageId).toBe('<abc@example.com>');
    expect(result.accepted).toEqual(['jane@example.com']);
    expect(result.response).toBe('250 OK');
  });

  it('falls back to the configured from address', async () => {
    const transport = new FakeTransport();

    await client(transport).send({ to: 'jane@example.com', text: 'Body' });

    expect(transport.lastMail.from).toEqual({
      address: 'no-reply@yourapp.com',
      name: 'YourApp',
    });
  });

  it('rejects a malformed recipient', async () => {
    await expect(
      client(new FakeTransport()).send({ to: 'not-an-email', text: 'Body' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('requires at least one recipient', async () => {
    await expect(
      client(new FakeTransport()).send({ subject: 'Hi', text: 'Body' }),
    ).rejects.toThrow(/at least one recipient/);
  });

  it('accepts a bcc-only message', async () => {
    const transport = new FakeTransport();

    await client(transport).send({ bcc: 'bcc@example.com', text: 'Body' });

    expect(transport.lastMail.bcc).toHaveLength(1);
    expect(transport.lastMail.to).toBeUndefined();
  });

  it('requires a body', async () => {
    await expect(
      client(new FakeTransport()).send({ to: 'jane@example.com', subject: 'Hi' }),
    ).rejects.toThrow(/HTML or text body/);
  });

  it('attaches in-memory content', async () => {
    const transport = new FakeTransport();

    await client(transport).send({
      to: 'jane@example.com',
      text: 'Body',
      attachments: [{ filename: 'report.txt', content: 'data', contentType: 'text/plain' }],
    });

    expect(transport.lastMail.attachments).toEqual([
      { filename: 'report.txt', content: 'data', contentType: 'text/plain' },
    ]);
  });

  it('attaches a file that exists on disk', async () => {
    const transport = new FakeTransport();

    // This test file itself is a convenient guaranteed-readable path.
    const path = new URL(import.meta.url).pathname;

    await client(transport).send({
      to: 'jane@example.com',
      text: 'Body',
      attachments: [{ filename: 'client.test.ts', path }],
    });

    expect(transport.lastMail.attachments?.[0]?.path).toBe(path);
  });

  it('rejects a missing attachment file', async () => {
    await expect(
      client(new FakeTransport()).send({
        to: 'jane@example.com',
        text: 'Body',
        attachments: [{ filename: 'nope.txt', path: '/definitely/not/here.txt' }],
      }),
    ).rejects.toThrow(/does not exist or is not readable/);
  });

  it('rejects an attachment with neither path nor content', async () => {
    await expect(
      client(new FakeTransport()).send({
        to: 'jane@example.com',
        text: 'Body',
        attachments: [{ filename: 'nope.txt' }],
      }),
    ).rejects.toThrow(/exactly one of "path" or "content"/);
  });

  it('rejects an attachment with an empty filename', async () => {
    await expect(
      client(new FakeTransport()).send({
        to: 'jane@example.com',
        text: 'Body',
        attachments: [{ filename: '  ', content: 'x' }],
      }),
    ).rejects.toThrow(/filename must not be empty/);
  });

  it('wraps a transport failure in an EmailError', async () => {
    const transport = new FakeTransport(new Error('connection refused'));

    const error = await client(transport)
      .send({ to: 'jane@example.com', text: 'Body' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EmailError);
    expect((error as EmailError).message).toMatch(/connection refused/);
  });

  it('closes the underlying transport', async () => {
    const transport = new FakeTransport();
    const email = client(transport);

    await email.send({ to: 'jane@example.com', text: 'Body' });
    await email.close();

    expect(transport.closed).toBe(true);
  });
});
