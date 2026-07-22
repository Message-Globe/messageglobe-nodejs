/**
 * Step 2 - Create a contact list (group).
 *
 * The uid it prints is the `groupId` that step 3 — and the Contacts API in
 * general — expects.
 *
 * Environment:
 *   MG_API_TOKEN  (required)  API token from the developers dashboard
 *   MG_LIST_NAME  (optional)  list name, if not passed as the first argument
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' node 2-create-list.mjs "Newsletter subscribers"
 */

import { ApiError, GroupsClient, MessageGlobeError } from '@messageglobe/sdk';

const token = process.env.MG_API_TOKEN ?? 'XX|your-api-token';
const name = process.argv[2] ?? process.env.MG_LIST_NAME ?? 'Newsletter subscribers';

const client = new GroupsClient({ apiToken: token });

try {
  const group = await client.create(name);

  console.log(`List created: ${group.name}`);
  console.log(`  list uid: ${group.uid}`);
  console.log('');
  console.log(`Next step: node 3-register-contact.mjs ${group.uid} 393310000000`);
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
