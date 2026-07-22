/**
 * Example: create a list, add a contact to it, then clean both up.
 *
 * Environment:
 *   MG_API_TOKEN  (required)  API token from the developers dashboard
 *
 * Usage:
 *   MG_API_TOKEN='XX|...' node examples/manage-contacts.mjs
 */

import { ApiError, MessageGlobe, MessageGlobeError } from '@messageglobe/sdk';

const token = process.env.MG_API_TOKEN ?? 'XX|your-api-token';

const mg = new MessageGlobe({ apiToken: token });

try {
  // 1) Create a list to hold the contacts.
  const group = await mg.groups.create('SDK example list');
  console.log(`Created list "${group.name}" (uid: ${group.uid})`);

  // 2) Add a contact to it.
  const contact = await mg.contacts.create(group.uid, {
    phone: '393310000000',
    firstName: 'Jane',
    lastName: 'Doe',
  });
  console.log(`Added contact ${contact.uid} (${contact.phone}) — ${contact.status}`);

  // 3) Rename the list.
  const renamed = await mg.groups.update(group.uid, 'SDK example list (renamed)');
  console.log(`Renamed list to "${renamed.name}"`);

  // 4) Clean up: remove the contact, then the list.
  await mg.contacts.delete(group.uid, contact.uid);
  console.log('Deleted the contact');

  await mg.groups.delete(group.uid);
  console.log('Deleted the list');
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
