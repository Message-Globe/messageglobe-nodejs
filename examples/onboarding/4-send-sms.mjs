/**
 * Step 4 - Send an SMS using the sender ID from step 1.
 *
 * The HQ gateway requires an *approved* sender ID. Until yours is approved, set
 * MG_GATEWAY=LQ to send without a custom sender.
 *
 * Environment:
 *   MG_API_TOKEN  (required)  API token from the developers dashboard
 *   MG_SENDER_ID  (optional)  approved sender name (default "YourName")
 *   MG_GATEWAY    (optional)  "HQ" (default) or "LQ"
 *   MG_DLR_URL    (optional)  delivery-report callback URL (HQ only)
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' node 4-send-sms.mjs <phone> "Your message"
 */

import { ApiError, MessageGlobeError, SmsClient } from '@messageglobe/sdk';

const token = process.env.MG_API_TOKEN ?? 'XX|your-api-token';
const recipient = process.argv[2] ?? process.env.MG_CONTACT_PHONE ?? '';
const text = process.argv[3] ?? 'Hello there';

if (recipient === '') {
  console.error('Usage: node 4-send-sms.mjs <phone> "Your message"');
  process.exit(1);
}

const gateway = process.env.MG_GATEWAY === 'LQ' ? 'LQ' : 'HQ';

const client = new SmsClient({ apiToken: token });

try {
  const response = await client.send({
    to: recipient,
    from: process.env.MG_SENDER_ID ?? 'YourName',
    message: text,
    gateway,
    // Let the SDK pick plain vs unicode from the content.
    type: 'auto',
    ...(process.env.MG_DLR_URL !== undefined ? { dlrCallbackUrl: process.env.MG_DLR_URL } : {}),
  });

  console.log(`Sent via ${gateway}! Message id: ${response.messageId}`);

  for (const result of response.results) {
    console.log(`  ${result.recipient} -> ${result.status}, cost: ${result.cost}`);
  }

  console.log('');
  console.log(`Check delivery later: node ../check-sms-status.mjs ${response.messageId}`);
} catch (error) {
  if (error instanceof ApiError) {
    console.error(`API error: ${error.message}`);
    for (const [field, reason] of Object.entries(error.errors)) {
      console.error(`  ${field}: ${reason}`);
    }
    console.error('');
    console.error('If the sender ID is not approved yet, retry with MG_GATEWAY=LQ.');
    process.exit(1);
  }

  if (error instanceof MessageGlobeError) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }

  throw error;
}
