/**
 * Example: send an SMS via the MessageGlobe REST API.
 *
 * Environment:
 *   MG_API_TOKEN  (required)  API token from https://dashboard.messageglobe.com/developers
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' node examples/send-sms.mjs
 */

import { ApiError, MessageGlobeError, SmsClient } from '@messageglobe/sdk';

const token = process.env.MG_API_TOKEN ?? 'XX|your-api-token';

const client = new SmsClient({ apiToken: token });

try {
  const response = await client.send({
    to: '393612345678',
    from: 'YourName',
    message: 'This is a test message from the MessageGlobe Node.js SDK',
    gateway: 'HQ',
  });

  console.log(`Sent! Message id: ${response.messageId}`);

  for (const result of response.results) {
    console.log(
      `  ${result.recipient} -> ${result.status} (${result.messageId}), cost: ${result.cost}`,
    );
  }
} catch (error) {
  if (error instanceof ApiError) {
    console.error(`API error: ${error.message}`);
    for (const [field, reason] of Object.entries(error.errors)) {
      console.error(`  ${field}: ${reason}`);
    }
    process.exit(1);
  }

  if (error instanceof MessageGlobeError) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }

  throw error;
}
