/**
 * Example: send an email over MessageGlobe SMTP.
 *
 * Your SMTP username is your MessageGlobe login and your SMTP password is your
 * API token.
 *
 * Environment:
 *   MG_API_TOKEN  (required)  API token, used as the SMTP password
 *   MG_SMTP_USER  (required)  your MessageGlobe login
 *   MG_FROM       (optional)  from address (default no-reply@yourapp.com)
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' MG_SMTP_USER='you@yourlogin.com' \
 *     node examples/send-email.mjs jane@example.com
 */

import { EmailClient, MessageGlobeError, messageGlobeSmtp } from '@messageglobe/sdk';

const token = process.env.MG_API_TOKEN ?? 'XX|your-api-token';
const username = process.env.MG_SMTP_USER ?? 'you@yourlogin.com';
const from = process.env.MG_FROM ?? 'no-reply@yourapp.com';
const recipient = process.argv[2] ?? 'jane@example.com';

const client = new EmailClient(
  messageGlobeSmtp({
    username,
    apiToken: token,
    fromAddress: from,
    fromName: 'YourApp',
  }),
);

try {
  const result = await client.send({
    to: { email: recipient, name: 'Jane Doe' },
    replyTo: 'support@yourapp.com',
    subject: 'Your report',
    html: '<h1>Report ready</h1><p>See the attachment.</p>',
    text: 'Report ready. See the attachment.',
    attachments: [{ filename: 'data.csv', content: 'a,b\n1,2\n', contentType: 'text/csv' }],
    headers: { 'X-Campaign-Id': 'sdk-example' },
  });

  console.log(`Sent! Message id: ${result.messageId}`);
  console.log(`  accepted: ${result.accepted.join(', ')}`);

  if (result.rejected.length > 0) {
    console.log(`  rejected: ${result.rejected.join(', ')}`);
  }
} catch (error) {
  if (error instanceof MessageGlobeError) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }

  throw error;
} finally {
  // Release the SMTP connection so the process can exit.
  await client.close();
}
