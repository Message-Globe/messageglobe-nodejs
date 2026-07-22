<div align="center">

# MessageGlobe Node.js SDK

**A lightweight, framework-agnostic Node.js SDK for [MessageGlobe](https://messageglobe.com)** —
send SMS, manage contacts, lists and sender IDs, and send email over SMTP.

**English** · [Italiano](README.it.md)

[![CI](https://github.com/Message-Globe/messageglobe-nodejs/actions/workflows/ci.yml/badge.svg)](https://github.com/Message-Globe/messageglobe-nodejs/actions/workflows/ci.yml)

</div>

---

The SDK has no framework dependencies and drops cleanly into Express, Nest, Next.js, or a plain
script. It is written in TypeScript and ships both ESM and CommonJS builds with bundled type
definitions. A single API token (copied from the
[developers dashboard](https://dashboard.messageglobe.com/developers)) authorises every REST
feature — SMS, Contacts, Lists, and Sender IDs. Email is configured separately over SMTP.

## Table of contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [SMS](#sms)
- [Contacts](#contacts)
- [Lists (groups)](#lists-groups)
- [Sender IDs](#sender-ids)
- [Email](#email)
- [Error handling](#error-handling)
- [Custom HTTP client](#custom-http-client)
- [TypeScript](#typescript)
- [Testing](#testing)
- [License](#license)

## Features

| Feature | Transport | Operations |
|---|---|---|
| **SMS** | REST API v3 | send, delivery status |
| **Contacts** | REST API v3 | create, delete |
| **Lists (groups)** | REST API v3 | create, show, update, delete, list |
| **Sender IDs** | REST API v3 | list, show, create, delete |
| **Email** | SMTP | send (HTML + text, attachments) |

## Requirements

- Node.js **18+** (the REST client uses the built-in `fetch`)
- [`nodemailer`](https://nodemailer.com) (installed automatically, for email)

## Installation

```bash
npm install @messageglobe/sdk
```

> **Not yet published on npm?** Until then, install directly from GitHub:
>
> ```bash
> npm install github:Message-Globe/messageglobe-nodejs
> ```

## Quick start

Use the unified facade, or each client on its own.

```ts
import { MessageGlobe } from '@messageglobe/sdk';

const mg = new MessageGlobe({
  // Copy your token from https://dashboard.messageglobe.com/developers.
  // This one token powers all REST features (SMS, Contacts, Lists, Sender IDs).
  apiToken: 'XX|xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  smtp: {
    host: 'smtp.messageglobe.com',
    port: 587,
    fromAddress: 'no-reply@yourapp.com',
    fromName: 'YourApp',
    username: 'smtp-user',
    password: 'smtp-password',
    encryption: 'tls',
  },
});

// Send an SMS
const response = await mg.sms.send({
  to: '393612345678',
  from: 'YourName',
  message: 'This is a test message',
  gateway: 'HQ',
});
console.log(response.messageId);

// Create a contact
const contact = await mg.contacts.create('list_uid_example', { phone: '393310000000' });
console.log(contact.uid);

// Send an email
await mg.email.send({
  to: { email: 'jane@example.com', name: 'Jane Doe' },
  subject: 'Welcome',
  html: '<h1>Hi Jane</h1>',
  text: 'Hi Jane',
});
```

CommonJS works too:

```js
const { MessageGlobe } = require('@messageglobe/sdk');
```

## SMS

### Configuration

Get your API token from the [developers dashboard](https://dashboard.messageglobe.com/developers).
The same options are accepted by every REST client.

```ts
import { SmsClient } from '@messageglobe/sdk';

const client = new SmsClient({ apiToken: 'XX|your-api-token' });

// Optionally set the response language ("en" or "it"):
const italian = new SmsClient({ apiToken: 'XX|your-api-token', acceptLanguage: 'it' });
```

| Option | Default | Description |
|---|---|---|
| `apiToken` | — | Required. Bearer token from the dashboard. |
| `baseUrl` | `https://dashboard.messageglobe.com/api/v3` | API base URL. |
| `acceptLanguage` | API default | `"en"` or `"it"`. |
| `timeout` | `30000` | Request timeout in milliseconds. |
| `httpClient` | `fetch`-based | A [custom HTTP client](#custom-http-client). |
| `userAgent` | `messageglobe-node-sdk` | Pass `null` to omit the header. |

### Sending a message

There are two gateways:

- **HQ** (`gateway: 'HQ'`, the default) — custom sender ID and delivery reports. `from` is required.
- **LQ** (`gateway: 'LQ'`) — no custom sender, no delivery report.

```ts
const response = await client.send({
  to: '393612345678',        // a single number, "n1,n2", or an array
  from: 'YourName',          // sender id (max 11 chars if alphanumeric)
  message: 'Hello world',
  gateway: 'HQ',
  dlrCallbackUrl: 'https://yourapp.com/webhooks/dlr', // optional, HQ only
});

const [result] = response.results;
console.log(result.messageId);   // "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
console.log(result.status);      // "Sent"
console.log(result.cost);        // 0.06
```

The message type (`plain` vs `unicode`) defaults to `plain`. Pass `type: 'auto'` to let the SDK
pick it from the content — messages with non-GSM characters (emoji, Cyrillic, …) are sent as
`unicode`:

```ts
await client.send({
  to: '393612345678',
  from: 'YourName',
  message: 'Привет 😀',
  type: 'auto',   // -> unicode automatically
});
```

The same detection is exported on its own:

```ts
import { detectSmsType } from '@messageglobe/sdk';

detectSmsType('Hello world');  // 'plain'
detectSmsType('Привет 😀');    // 'unicode'
```

### Multiple recipients

```ts
const response = await client.send({
  to: ['393612345678', '880172145789'],   // or "393612345678,880172145789"
  from: 'YourName',
  message: 'Hello everyone',
});

for (const result of response.results) {
  console.log(result.recipient, '=>', result.messageId);
}
```

### Checking status

```ts
const result = await client.status('xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx');
console.log(result.status);      // e.g. "Delivered"
console.log(result.updatedAt);
```

### Delivery report (DLR) callbacks

When you pass `dlrCallbackUrl` with the HQ gateway, MessageGlobe POSTs a JSON payload to your URL
for each delivery update:

```json
{
    "message_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    "recipient": "393612345678",
    "sender_id": "YourName",
    "status_code": 1,
    "status": "Delivered",
    "updated_at": "2024-06-28T11:41:51.000000Z"
}
```

`status_code` values: `1` Delivered, `2` Failed, `8` Sent.

## Contacts

Contacts live inside a list identified by its **group id** (the list uid). Use the same API token
as SMS.

```ts
import { ContactsClient } from '@messageglobe/sdk';

const client = new ContactsClient({ apiToken: 'XX|your-api-token' });
```

### Creating a contact

At least one of `phone` or `email` is required; `firstName` and `lastName` are optional.

```ts
const contact = await client.create('list_uid_example', {
  phone: '393310000000',
  firstName: 'Jane',
  lastName: 'Doe',
});

console.log(contact.uid);       // "contact_uid_example"
console.log(contact.status);    // "subscribe"
console.log(contact.createdAt);
```

### Deleting a contact

Provide the list group id and the contact uid returned at creation.

```ts
await client.delete('list_uid_example', 'contact_uid_example');
```

A failed delete (e.g. the contact does not exist) throws an `ApiError` with `apiErrorCode` `1002`
("Risorsa non trovata").

## Lists (groups)

A list — or *group* — is the container that contacts belong to. Its uid is the `groupId` used by
the Contacts client.

```ts
import { GroupsClient } from '@messageglobe/sdk';

const client = new GroupsClient({ apiToken: 'XX|your-api-token' });

const group = await client.create('Newsletter subscribers');
const uid = group.uid;

await client.show(uid);
await client.update(uid, 'VIP subscribers');
await client.delete(uid);

// List all groups (raw, paginated API data)
const page = await client.list();
```

`Group` exposes `uid`, `name`, `createdAt`, `updatedAt`, and `raw` for the full payload. `list()`
returns the raw decoded `data` (including pagination metadata) because the API does not document a
fixed shape.

## Sender IDs

Manage the sender IDs (custom senders used with the HQ gateway) on your account.

```ts
import { SendersClient } from '@messageglobe/sdk';

const client = new SendersClient({ apiToken: 'XX|your-api-token' });

// List all sender IDs
for (const sender of await client.list()) {
  console.log(sender.senderId, '=>', sender.status); // "active" / "pending"
}

// Look one up by name
const sender = await client.show('YourName');

// Create a new one (submitted for approval — all fields are required, 3-11 chars)
await client.create({
  senderId: 'YourName',
  company: 'Your Company',
  taxCode: 'ABCDEF12G34H567I',
  vatCode: '01234567890',
  address: 'Via Roma 1',
  city: 'Rome',
  province: 'RM',
  country: 'IT',
  emailAddress: 'you@example.com',
  phone: '391234567890',
  pecAddress: 'you@pec.example.com',
});

// Delete by name
await client.delete('YourName');
```

A lookup or delete of an unknown sender ID throws an `ApiError` (HTTP 404, message
`locale.exceptions.not_found`).

## Email

```ts
import { EmailClient } from '@messageglobe/sdk';

const client = new EmailClient({
  host: 'smtp.messageglobe.com',
  port: 587,
  fromAddress: 'no-reply@yourapp.com',
  fromName: 'YourApp',
  username: 'smtp-user',
  password: 'smtp-password',
  encryption: 'tls',
});

await client.send({
  to: { email: 'jane@example.com', name: 'Jane Doe' },
  cc: 'team@example.com',
  replyTo: 'support@yourapp.com',
  subject: 'Your report',
  html: '<h1>Report ready</h1><p>See attachment.</p>',
  text: 'Report ready. See attachment.',
  attachments: [
    { filename: 'report.pdf', path: '/path/to/report.pdf' },
    { filename: 'data.csv', content: csvString, contentType: 'text/csv' },
  ],
});

// Release the connection pool when shutting down.
await client.close();
```

Encryption options: `'tls'` (STARTTLS), `'ssl'` (SMTPS), or `'none'`. Omit `username`/`password`
for an unauthenticated relay.

Each attachment takes exactly one of `path` (read from disk at send time) or `content`
(in-memory string or `Uint8Array`).

### Using MessageGlobe's SMTP server

MessageGlobe provides SMTP on `dashboard.messageglobe.com:465` (SSL). Your **username** is your
MessageGlobe login and your **password** is your API token. There's a preset for this:

```ts
import { EmailClient, messageGlobeSmtp } from '@messageglobe/sdk';

const client = new EmailClient(
  messageGlobeSmtp({
    username: 'you@yourlogin.com',   // MessageGlobe login username
    apiToken: 'XX|your-api-token',   // API token, used as the SMTP password
    fromAddress: 'no-reply@yourapp.com',
    fromName: 'YourApp',
  }),
);
```

## Error handling

Every error thrown by the SDK extends `MessageGlobeError`, so you can catch them all in one place:

```ts
import { ApiError, MessageGlobeError, ValidationError } from '@messageglobe/sdk';

try {
  await client.send(sms);
} catch (error) {
  if (error instanceof ValidationError) {
    // Client-side validation failed (bad number, missing sender id, ...)
  } else if (error instanceof ApiError) {
    // The API returned an error
    console.log(error.message);         // "Invalid params"
    console.log(error.apiErrorCode);    // 200
    console.log(error.httpStatusCode);  // 422
    console.log(error.errors);          // { recipient: '... non è un numero mobile valido' }
    console.log(error.raw);             // the full decoded response body
  } else if (error instanceof MessageGlobeError) {
    // Any other SDK error (transport, email, configuration, ...)
  } else {
    throw error;
  }
}
```

| Error | Thrown when |
|---|---|
| `ConfigurationError` | Invalid or missing configuration |
| `ValidationError` | A message, contact, or sender ID fails client-side validation |
| `ApiError` | A REST endpoint (SMS, Contacts, Lists, Senders) errors |
| `TransportError` | Network failure, timeout, or an undecodable response |
| `EmailError` | SMTP delivery fails |

## Custom HTTP client

Every REST client uses the built-in `fetch` by default. You can supply your own by implementing
`HttpClient` — handy for testing, for adding retries, or for reusing your application's HTTP
stack.

```ts
import { SmsClient, type HttpClient } from '@messageglobe/sdk';

const httpClient: HttpClient = {
  async request({ method, url, headers, body, signal }) {
    const response = await fetch(url, { method, headers, body, signal });

    return {
      statusCode: response.status,
      body: await response.text(),
      headers: Object.fromEntries(response.headers),
    };
  },
};

const client = new SmsClient({ apiToken: 'XX|your-api-token', httpClient });
```

## TypeScript

Types ship with the package — no `@types/*` install needed. Every option bag and response shape is
exported:

```ts
import type {
  Contact,
  Gateway,
  Group,
  SendEmailOptions,
  SendSmsOptions,
  SenderId,
  SmsResponse,
  SmsResult,
} from '@messageglobe/sdk';
```

## Testing

```bash
npm install
npm test
```

Other useful scripts:

```bash
npm run typecheck      # tsc --noEmit
npm run test:coverage  # tests with a coverage report
npm run build          # ESM + CJS + type declarations into dist/
```

## Examples

Runnable scripts live in [`examples/`](examples), including an ordered
[onboarding walkthrough](examples/onboarding). Build the package first, then:

```bash
npm run build
MG_API_TOKEN='XX|your-api-token' node examples/send-sms.mjs
```

## License

Released under the [MIT License](LICENSE).
