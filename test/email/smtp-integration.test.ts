import net from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { EmailClient } from '../../src/email/client';

/**
 * A minimal SMTP server — just enough of the protocol for nodemailer to
 * complete a send — so the real transport path is exercised end to end.
 *
 * The fake-transport tests cover message mapping; this covers everything below
 * it: the lazy `nodemailer` import, the transport options, and the actual
 * SMTP conversation.
 */
class FakeSmtpServer {
  readonly messages: string[] = [];

  readonly #server: net.Server;

  constructor() {
    this.#server = net.createServer((socket) => {
      let buffer = '';
      let inData = false;
      let message = '';

      socket.write('220 localhost ESMTP fake\r\n');

      socket.on('error', () => {
        // The client may drop the connection; nothing to clean up.
      });

      socket.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');

        for (;;) {
          const index = buffer.indexOf('\r\n');
          if (index === -1) {
            break;
          }

          const line = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);

          if (inData) {
            if (line === '.') {
              inData = false;
              this.messages.push(message);
              message = '';
              socket.write('250 2.0.0 Ok: queued as FAKE1\r\n');
            } else {
              message += `${line}\n`;
            }
            continue;
          }

          const command = (line.split(' ')[0] ?? '').toUpperCase();

          switch (command) {
            case 'EHLO':
            case 'HELO':
              socket.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
              break;
            case 'AUTH':
              socket.write('235 2.7.0 Authentication successful\r\n');
              break;
            case 'DATA':
              inData = true;
              socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
              break;
            case 'QUIT':
              socket.write('221 2.0.0 Bye\r\n');
              socket.end();
              break;
            default:
              socket.write('250 2.0.0 Ok\r\n');
              break;
          }
        }
      });
    });
  }

  async listen(): Promise<number> {
    await new Promise<void>((resolve) => {
      // Port 0 asks the OS for a free port, so parallel runs never collide.
      this.#server.listen(0, '127.0.0.1', resolve);
    });

    const address = this.#server.address();
    if (address === null || typeof address === 'string') {
      throw new Error('Failed to bind the fake SMTP server.');
    }

    return address.port;
  }

  async close(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.#server.close(() => {
        resolve();
      });
    });
  }
}

describe('EmailClient over a real SMTP connection', () => {
  let server: FakeSmtpServer;
  let port: number;

  beforeAll(async () => {
    server = new FakeSmtpServer();
    port = await server.listen();
  });

  afterAll(async () => {
    await server.close();
  });

  it('delivers a full multipart message', async () => {
    const email = new EmailClient({
      host: '127.0.0.1',
      port,
      fromAddress: 'no-reply@yourapp.com',
      fromName: 'YourApp',
      username: 'smtp-user',
      password: 'smtp-password',
      encryption: 'none',
    });

    const result = await email.send({
      to: { email: 'jane@example.com', name: 'Jane Doe' },
      cc: 'team@example.com',
      replyTo: 'support@yourapp.com',
      subject: 'Your report',
      html: '<h1>Report ready</h1>',
      text: 'Report ready.',
      attachments: [{ filename: 'data.csv', content: 'a,b\n1,2\n', contentType: 'text/csv' }],
      headers: { 'X-Campaign-Id': 'summer-2026' },
    });

    await email.close();

    expect(result.accepted).toEqual(['jane@example.com', 'team@example.com']);
    expect(result.rejected).toEqual([]);
    expect(result.messageId).toBeTruthy();
    expect(result.response).toMatch(/250/);

    const raw = server.messages[0] ?? '';

    expect(raw).toContain('From: YourApp <no-reply@yourapp.com>');
    expect(raw).toContain('To: Jane Doe <jane@example.com>');
    expect(raw).toContain('Cc: team@example.com');
    expect(raw).toContain('Reply-To: support@yourapp.com');
    expect(raw).toContain('Subject: Your report');
    // Header names are case-insensitive; nodemailer normalises the casing.
    expect(raw).toMatch(/X-Campaign-Id: summer-2026/i);
    expect(raw).toContain('multipart/alternative');
    expect(raw).toContain('Report ready.');
    expect(raw).toContain('<h1>Report ready</h1>');
    expect(raw).toContain('filename=data.csv');
    expect(raw).toContain('text/csv');
  });

  it('reports a refused connection as an EmailError', async () => {
    const email = new EmailClient({
      host: '127.0.0.1',
      // Port 1 is reserved and nothing listens on it.
      port: 1,
      fromAddress: 'no-reply@yourapp.com',
      encryption: 'none',
      timeout: 2_000,
    });

    await expect(email.send({ to: 'jane@example.com', text: 'Body' })).rejects.toThrow(
      /Failed to send email/,
    );

    await email.close();
  });
});
