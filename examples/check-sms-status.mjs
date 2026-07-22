/**
 * Example: check the delivery status of a previously sent SMS.
 *
 * Environment:
 *   MG_API_TOKEN  (required)  API token from the developers dashboard
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' node examples/check-sms-status.mjs <message_id>
 */

import { ApiError, MessageGlobeError, SmsClient } from '@messageglobe/sdk';

const token = process.env.MG_API_TOKEN ?? 'XX|your-api-token';
const messageId = process.argv[2] ?? process.env.MG_MESSAGE_ID ?? '';

if (messageId === '') {
  console.error('Usage: node examples/check-sms-status.mjs <message_id>');
  process.exit(1);
}

const client = new SmsClient({ apiToken: token });

try {
  const result = await client.status(messageId);

  console.log(`Message ${result.messageId}`);
  console.log(`  status:     ${result.status}`);
  console.log(`  recipient:  ${result.recipient}`);
  console.log(`  sender:     ${result.senderId}`);
  console.log(`  segments:   ${result.smsCount}`);
  console.log(`  cost:       ${result.cost}`);
  console.log(`  updated at: ${result.updatedAt}`);
} catch (error) {
  if (error instanceof ApiError) {
    console.error(`API error: ${error.message} (HTTP ${error.httpStatusCode})`);
    process.exit(1);
  }

  if (error instanceof MessageGlobeError) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }

  throw error;
}
