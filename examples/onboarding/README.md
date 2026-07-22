# Onboarding example

An end-to-end walkthrough that runs the setup and send steps **in order**, each feeding the next:

1. **`1-register-sender.mjs`** — register a sender ID (submitted for approval).
2. **`2-create-list.mjs`** — create a contact list (group); prints the list uid.
3. **`3-register-contact.mjs`** — add a contact to that list, using the uid from step 2.
4. **`4-send-sms.mjs`** — send an SMS (HQ gateway) using the sender from step 1.
5. **`5-send-email.mjs`** — send an email over MessageGlobe SMTP.

## Prerequisites

```bash
npm install               # from the repository root
npm run build             # the examples import the package by name
export MG_API_TOKEN='XX|your-api-token'   # from https://dashboard.messageglobe.com/developers
```

## Run the steps in order

```bash
cd examples/onboarding

# 1) Register a sender ID (override the details via MG_* env vars — see the file header)
node 1-register-sender.mjs

# 2) Create a list — copy the "list uid" it prints
node 2-create-list.mjs "Newsletter subscribers"

# 3) Register a contact in that list (pass the uid from step 2)
node 3-register-contact.mjs <group_id> 393310000000

# 4) Send an SMS (needs an approved sender ID from step 1)
node 4-send-sms.mjs 393310000000 "Hello there"

# 5) Send an email over MessageGlobe SMTP (username is your login, password is the token)
MG_SMTP_USER='you@yourlogin.com' node 5-send-email.mjs jane@example.com
```

## Notes

- A **sender ID** must be approved by MessageGlobe before it can be used to send SMS, so step 1
  returns a `pending` status. Steps 2 and 3 do not depend on the sender being approved.
- The **list uid** printed by step 2 is the `groupId` that step 3 (and the Contacts API in
  general) expects.
- Each script reads `MG_API_TOKEN` from the environment and falls back to a placeholder token,
  so it will fail with an auth error until you export a real one.
- Step 4 (SMS) needs the sender ID from step 1 to be **approved**; until then, run it with
  `MG_GATEWAY=LQ` or use an already-approved sender.
- Step 5 (email) authenticates to SMTP with your MessageGlobe login (`MG_SMTP_USER`) as the
  username and your API token as the password.
