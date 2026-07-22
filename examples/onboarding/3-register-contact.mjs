/**
 * Step 3 - Register a contact in the list created in step 2.
 *
 * Environment:
 *   MG_API_TOKEN      (required)  API token from the developers dashboard
 *   MG_GROUP_ID       (optional)  list uid, if not passed as the first argument
 *   MG_CONTACT_PHONE  (optional)  phone number, if not passed as the second argument
 *   MG_CONTACT_FIRST_NAME, MG_CONTACT_LAST_NAME  (optional)
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' node 3-register-contact.mjs <group_id> <phone>
 */

import { ApiError, ContactsClient, MessageGlobeError } from '@messageglobe/sdk';

const token = process.env.MG_API_TOKEN ?? 'XX|your-api-token';
const groupId = process.argv[2] ?? process.env.MG_GROUP_ID ?? '';
const phone = process.argv[3] ?? process.env.MG_CONTACT_PHONE ?? '';

if (groupId === '' || phone === '') {
  console.error('Usage: node 3-register-contact.mjs <group_id> <phone>');
  console.error('  (group_id is the list uid printed by 2-create-list.mjs)');
  process.exit(1);
}

const client = new ContactsClient({ apiToken: token });

try {
  const contact = await client.create(groupId, {
    phone,
    firstName: process.env.MG_CONTACT_FIRST_NAME ?? 'Jane',
    lastName: process.env.MG_CONTACT_LAST_NAME ?? 'Doe',
  });

  console.log(`Contact added to list ${groupId}`);
  console.log(`  contact uid: ${contact.uid}`);
  console.log(`  phone: ${contact.phone}`);
  console.log(`  status: ${contact.status}`);
  console.log('');
  console.log(`Next step: node 4-send-sms.mjs ${contact.phone} "Hello there"`);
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
