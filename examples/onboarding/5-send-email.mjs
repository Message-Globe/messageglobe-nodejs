/**
 * Step 5 - Send an email over MessageGlobe SMTP.
 *
 * SMTP authenticates with your MessageGlobe login as the username and your API
 * token as the password.
 *
 * Environment:
 *   MG_API_TOKEN  (required)  API token, used as the SMTP password
 *   MG_SMTP_USER  (required)  your MessageGlobe login
 *   MG_FROM       (optional)  from address (default no-reply@yourapp.com)
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' MG_SMTP_USER='you@yourlogin.com' \
 *     node 5-send-email.mjs jane@example.com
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
    to: recipient,
    subject: 'Welcome aboard',
    html: '<h1>Welcome</h1><p>Your MessageGlobe onboarding is complete.</p>',
    text: 'Welcome. Your MessageGlobe onboarding is complete.',
  });

  console.log(`Sent! Message id: ${result.messageId}`);
  console.log(`  accepted: ${result.accepted.join(', ')}`);
  console.log('');
  console.log('Onboarding complete.');
} catch (error) {
  if (error instanceof MessageGlobeError) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }

  throw error;
} finally {
  await client.close();
}
