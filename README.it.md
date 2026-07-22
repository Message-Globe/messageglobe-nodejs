<div align="center">

# MessageGlobe Node.js SDK

**Un SDK Node.js leggero e indipendente dal framework per [MessageGlobe](https://messageglobe.com)** —
invia SMS, gestisci contatti, liste e sender ID, e invia email tramite SMTP.

[English](README.md) · **Italiano**

[![CI](https://github.com/Message-Globe/messageglobe-nodejs/actions/workflows/ci.yml/badge.svg)](https://github.com/Message-Globe/messageglobe-nodejs/actions/workflows/ci.yml)

</div>

---

L'SDK non ha dipendenze da framework e si integra facilmente in Express, Nest, Next.js o in un
semplice script. È scritto in TypeScript e include sia il build ESM sia quello CommonJS, con le
definizioni dei tipi incluse. Un unico token API (copiato dalla
[dashboard sviluppatori](https://dashboard.messageglobe.com/developers)) autorizza tutte le
funzionalità REST — SMS, Contatti, Liste e Sender ID. L'email si configura separatamente tramite
SMTP.

## Indice

- [Funzionalità](#funzionalità)
- [Requisiti](#requisiti)
- [Installazione](#installazione)
- [Guida rapida](#guida-rapida)
- [SMS](#sms)
- [Contatti](#contatti)
- [Liste (gruppi)](#liste-gruppi)
- [Sender ID](#sender-id)
- [Email](#email)
- [Gestione degli errori](#gestione-degli-errori)
- [Client HTTP personalizzato](#client-http-personalizzato)
- [TypeScript](#typescript)
- [Test](#test)
- [Licenza](#licenza)

## Funzionalità

| Funzionalità | Trasporto | Operazioni |
|---|---|---|
| **SMS** | REST API v3 | invio, stato di consegna |
| **Contatti** | REST API v3 | crea, elimina |
| **Liste (gruppi)** | REST API v3 | crea, mostra, aggiorna, elimina, elenca |
| **Sender ID** | REST API v3 | elenca, mostra, crea, elimina |
| **Email** | SMTP | invio (HTML + testo, allegati) |

## Requisiti

- Node.js **18+** (il client REST usa il `fetch` integrato)
- [`nodemailer`](https://nodemailer.com) (incluso automaticamente, per le email)

## Installazione

```bash
npm install @messageglobe/sdk
```

> **Non ancora pubblicato su npm?** Nel frattempo, installa direttamente da GitHub:
>
> ```bash
> npm install github:Message-Globe/messageglobe-nodejs
> ```

## Guida rapida

Usa la facade unificata, oppure ogni client singolarmente.

```ts
import { MessageGlobe } from '@messageglobe/sdk';

const mg = new MessageGlobe({
  // Copia il tuo token da https://dashboard.messageglobe.com/developers.
  // Questo unico token abilita tutte le funzionalità REST (SMS, Contatti, Liste, Sender ID).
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

// Invia un SMS
const response = await mg.sms.send({
  to: '393612345678',
  from: 'YourName',
  message: 'Questo è un messaggio di prova',
  gateway: 'HQ',
});
console.log(response.messageId);

// Crea un contatto
const contact = await mg.contacts.create('list_uid_example', { phone: '393310000000' });
console.log(contact.uid);

// Invia un'email
await mg.email.send({
  to: { email: 'jane@example.com', name: 'Jane Doe' },
  subject: 'Benvenuta',
  html: '<h1>Ciao Jane</h1>',
  text: 'Ciao Jane',
});
```

Funziona anche con CommonJS:

```js
const { MessageGlobe } = require('@messageglobe/sdk');
```

## SMS

### Configurazione

Ottieni il tuo token API dalla [dashboard sviluppatori](https://dashboard.messageglobe.com/developers).
Le stesse opzioni sono accettate da ogni client REST.

```ts
import { SmsClient } from '@messageglobe/sdk';

const client = new SmsClient({ apiToken: 'XX|your-api-token' });

// Facoltativamente imposta la lingua delle risposte ("en" o "it"):
const italiano = new SmsClient({ apiToken: 'XX|your-api-token', acceptLanguage: 'it' });
```

| Opzione | Default | Descrizione |
|---|---|---|
| `apiToken` | — | Obbligatorio. Token Bearer dalla dashboard. |
| `baseUrl` | `https://dashboard.messageglobe.com/api/v3` | URL base dell'API. |
| `acceptLanguage` | default dell'API | `"en"` o `"it"`. |
| `timeout` | `30000` | Timeout della richiesta in millisecondi. |
| `httpClient` | basato su `fetch` | Un [client HTTP personalizzato](#client-http-personalizzato). |
| `userAgent` | `messageglobe-node-sdk` | Passa `null` per omettere l'header. |

### Invio di un messaggio

Ci sono due gateway:

- **HQ** (`gateway: 'HQ'`, il default) — sender ID personalizzato e rapporti di consegna. `from` è
  obbligatorio.
- **LQ** (`gateway: 'LQ'`) — nessun sender personalizzato, nessun rapporto di consegna.

```ts
const response = await client.send({
  to: '393612345678',        // un singolo numero, "n1,n2", oppure un array
  from: 'YourName',          // sender id (max 11 caratteri se alfanumerico)
  message: 'Ciao mondo',
  gateway: 'HQ',
  dlrCallbackUrl: 'https://yourapp.com/webhooks/dlr', // facoltativo, solo HQ
});

const [result] = response.results;
console.log(result.messageId);   // "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
console.log(result.status);      // "Sent"
console.log(result.cost);        // 0.06
```

Il tipo di messaggio (`plain` o `unicode`) è `plain` per default. Passa `type: 'auto'` per lasciare
che l'SDK lo deduca dal contenuto — i messaggi con caratteri non GSM (emoji, cirillico, …) vengono
inviati come `unicode`:

```ts
await client.send({
  to: '393612345678',
  from: 'YourName',
  message: 'Привет 😀',
  type: 'auto',   // -> unicode automaticamente
});
```

La stessa rilevazione è esportata separatamente:

```ts
import { detectSmsType } from '@messageglobe/sdk';

detectSmsType('Ciao mondo');   // 'plain'
detectSmsType('Привет 😀');    // 'unicode'
```

### Destinatari multipli

```ts
const response = await client.send({
  to: ['393612345678', '880172145789'],   // oppure "393612345678,880172145789"
  from: 'YourName',
  message: 'Ciao a tutti',
});

for (const result of response.results) {
  console.log(result.recipient, '=>', result.messageId);
}
```

### Verifica dello stato

```ts
const result = await client.status('xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx');
console.log(result.status);      // es. "Delivered"
console.log(result.updatedAt);
```

### Callback dei rapporti di consegna (DLR)

Quando passi `dlrCallbackUrl` con il gateway HQ, MessageGlobe invia in POST un payload JSON al tuo
URL per ogni aggiornamento di consegna:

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

Valori di `status_code`: `1` Consegnato, `2` Fallito, `8` Inviato.

## Contatti

I contatti risiedono in una lista identificata dal suo **group id** (l'uid della lista). Usa lo
stesso token API degli SMS.

```ts
import { ContactsClient } from '@messageglobe/sdk';

const client = new ContactsClient({ apiToken: 'XX|your-api-token' });
```

### Creare un contatto

È obbligatorio almeno uno tra `phone` ed `email`; `firstName` e `lastName` sono facoltativi.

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

### Eliminare un contatto

Fornisci il group id della lista e l'uid del contatto restituito alla creazione.

```ts
await client.delete('list_uid_example', 'contact_uid_example');
```

Un'eliminazione fallita (es. il contatto non esiste) lancia un `ApiError` con `apiErrorCode` `1002`
("Risorsa non trovata").

## Liste (gruppi)

Una lista — o *gruppo* — è il contenitore a cui appartengono i contatti. Il suo uid è il `groupId`
usato dal client Contatti.

```ts
import { GroupsClient } from '@messageglobe/sdk';

const client = new GroupsClient({ apiToken: 'XX|your-api-token' });

const group = await client.create('Iscritti alla newsletter');
const uid = group.uid;

await client.show(uid);
await client.update(uid, 'Iscritti VIP');
await client.delete(uid);

// Elenca tutti i gruppi (dati grezzi e paginati dell'API)
const page = await client.list();
```

`Group` espone `uid`, `name`, `createdAt`, `updatedAt` e `raw` per il payload completo. `list()`
restituisce il valore `data` decodificato così com'è (metadati di paginazione inclusi), perché
l'API non documenta una struttura fissa.

## Sender ID

Gestisci i sender ID (i mittenti personalizzati usati con il gateway HQ) del tuo account.

```ts
import { SendersClient } from '@messageglobe/sdk';

const client = new SendersClient({ apiToken: 'XX|your-api-token' });

// Elenca tutti i sender ID
for (const sender of await client.list()) {
  console.log(sender.senderId, '=>', sender.status); // "active" / "pending"
}

// Cercane uno per nome
const sender = await client.show('YourName');

// Creane uno nuovo (inviato per approvazione — tutti i campi sono obbligatori, 3-11 caratteri)
await client.create({
  senderId: 'YourName',
  company: 'La Tua Azienda',
  taxCode: 'ABCDEF12G34H567I',
  vatCode: '01234567890',
  address: 'Via Roma 1',
  city: 'Roma',
  province: 'RM',
  country: 'IT',
  emailAddress: 'you@example.com',
  phone: '391234567890',
  pecAddress: 'you@pec.example.com',
});

// Elimina per nome
await client.delete('YourName');
```

La ricerca o l'eliminazione di un sender ID inesistente lancia un `ApiError` (HTTP 404, messaggio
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
  subject: 'Il tuo report',
  html: '<h1>Report pronto</h1><p>Vedi allegato.</p>',
  text: 'Report pronto. Vedi allegato.',
  attachments: [
    { filename: 'report.pdf', path: '/percorso/del/report.pdf' },
    { filename: 'data.csv', content: csvString, contentType: 'text/csv' },
  ],
});

// Rilascia il pool di connessioni alla chiusura.
await client.close();
```

Opzioni di cifratura: `'tls'` (STARTTLS), `'ssl'` (SMTPS) o `'none'`. Ometti `username`/`password`
per un relay non autenticato.

Ogni allegato accetta esattamente uno tra `path` (letto dal disco al momento dell'invio) e
`content` (stringa o `Uint8Array` in memoria).

### Usare il server SMTP di MessageGlobe

MessageGlobe fornisce SMTP su `dashboard.messageglobe.com:465` (SSL). Il tuo **username** è il tuo
login MessageGlobe e la tua **password** è il tuo token API. Esiste un preset per questo:

```ts
import { EmailClient, messageGlobeSmtp } from '@messageglobe/sdk';

const client = new EmailClient(
  messageGlobeSmtp({
    username: 'you@yourlogin.com',   // username di login MessageGlobe
    apiToken: 'XX|your-api-token',   // token API, usato come password SMTP
    fromAddress: 'no-reply@yourapp.com',
    fromName: 'YourApp',
  }),
);
```

## Gestione degli errori

Ogni errore lanciato dall'SDK estende `MessageGlobeError`, così puoi gestirli tutti in un unico
punto:

```ts
import { ApiError, MessageGlobeError, ValidationError } from '@messageglobe/sdk';

try {
  await client.send(sms);
} catch (error) {
  if (error instanceof ValidationError) {
    // Validazione lato client fallita (numero errato, sender id mancante, ...)
  } else if (error instanceof ApiError) {
    // L'API ha restituito un errore
    console.log(error.message);         // "Invalid params"
    console.log(error.apiErrorCode);    // 200
    console.log(error.httpStatusCode);  // 422
    console.log(error.errors);          // { recipient: '... non è un numero mobile valido' }
    console.log(error.raw);             // il corpo completo della risposta decodificata
  } else if (error instanceof MessageGlobeError) {
    // Qualsiasi altro errore dell'SDK (trasporto, email, configurazione, ...)
  } else {
    throw error;
  }
}
```

| Errore | Lanciato quando |
|---|---|
| `ConfigurationError` | Configurazione non valida o mancante |
| `ValidationError` | Un messaggio, contatto o sender ID non supera la validazione lato client |
| `ApiError` | Un endpoint REST (SMS, Contatti, Liste, Sender ID) restituisce un errore |
| `TransportError` | Errore di rete, timeout o risposta non decodificabile |
| `EmailError` | La consegna SMTP fallisce |

## Client HTTP personalizzato

Ogni client REST usa per default il `fetch` integrato. Puoi fornire il tuo implementando
`HttpClient` — utile per i test, per aggiungere i retry o per riutilizzare lo stack HTTP della tua
applicazione.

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

I tipi sono inclusi nel pacchetto — non serve installare `@types/*`. Ogni oggetto di opzioni e ogni
struttura di risposta è esportata:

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

## Test

```bash
npm install
npm test
```

Altri script utili:

```bash
npm run typecheck      # tsc --noEmit
npm run test:coverage  # test con report di copertura
npm run build          # ESM + CJS + dichiarazioni dei tipi in dist/
```

## Esempi

Gli script eseguibili si trovano in [`examples/`](examples), inclusa una
[guida di onboarding](examples/onboarding) in sequenza. Compila prima il pacchetto, poi:

```bash
npm run build
MG_API_TOKEN='XX|your-api-token' node examples/send-sms.mjs
```

## Licenza

Rilasciato sotto [Licenza MIT](LICENSE).
