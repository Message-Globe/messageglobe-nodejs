/**
 * Step 1 - Register a sender ID.
 *
 * The sender ID is submitted for approval. Once MessageGlobe approves it, you
 * can use it as the sender of your SMS messages on the HQ gateway.
 *
 * Environment:
 *   MG_API_TOKEN  (required)  API token from https://dashboard.messageglobe.com/developers
 *   MG_SENDER_ID  (optional)  desired sender name, 3-11 chars (default "YourName")
 *   MG_COMPANY, MG_TAX_CODE, MG_VAT_CODE, MG_ADDRESS, MG_CITY, MG_PROVINCE,
 *   MG_COUNTRY, MG_EMAIL, MG_PHONE, MG_PEC  (optional)  registration details
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' node 1-register-sender.mjs
 */

import { ApiError, MessageGlobeError, SendersClient } from '@messageglobe/sdk';

const token = process.env.MG_API_TOKEN ?? 'XX|your-api-token';

const client = new SendersClient({ apiToken: token });

try {
  const sender = await client.create({
    senderId: process.env.MG_SENDER_ID ?? 'YourName',
    company: process.env.MG_COMPANY ?? 'Your Company Srl',
    taxCode: process.env.MG_TAX_CODE ?? 'ABCDEF12G34H567I',
    vatCode: process.env.MG_VAT_CODE ?? '01234567890',
    address: process.env.MG_ADDRESS ?? 'Via Roma 1',
    city: process.env.MG_CITY ?? 'Roma',
    province: process.env.MG_PROVINCE ?? 'RM',
    country: process.env.MG_COUNTRY ?? 'IT',
    emailAddress: process.env.MG_EMAIL ?? 'you@example.com',
    phone: process.env.MG_PHONE ?? '391234567890',
    pecAddress: process.env.MG_PEC ?? 'you@pec.example.com',
  });

  console.log(`Sender ID registered: ${sender.senderId}`);
  console.log(`  status: ${sender.status} (awaiting approval)`);
  console.log('');
  console.log('Next step: create a list with 2-create-list.mjs');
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
