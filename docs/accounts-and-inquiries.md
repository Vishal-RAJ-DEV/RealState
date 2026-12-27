# Accounts and inquiries

## Upgrade from Phase 4

1. Check out the branch and install locked dependencies with `npm ci`. Run `npx prisma generate`.
2. Confirm the target database with `npx prisma migrate status`. From a fully migrated Phase 4 database, only `20261227000300_accounts_and_inquiries` should be pending. If there are older pending migrations, follow [database safety](database-safety.md) first.
3. Back up populated databases and rehearse on an isolated copy. Run `npx prisma migrate deploy` before starting the new server. Check migration status again. Do not seed an existing database.
4. Deploy the matching application and restart any older application instances. Older code does not check the session version.

The migration adds a session version to users, status and read time to leads, and an authentication limit table. Existing inquiries start as new and unread. No historical alerts are sent. Existing password accounts can sign in before verifying their address.

## Email setup

Set these server environment variables locally in `.env.local` and separately in your hosting environment. Keep API keys out of source control.

| Variable | Value |
| --- | --- |
| NEXTAUTH_URL | The public HTTPS origin of this deployment, or http://localhost:3000 for local testing |
| RESEND_API_KEY | A Resend sending key |
| EMAIL_FROM | Sender address on your verified Resend domain |

Restart the server after changing settings. Disable email link tracking for account messages to preserve URL fragments. The server sends plain text via the [Resend email API](https://resend.com/docs/api-reference/emails/send-email). Without these settings, signup, login, in-app inquiries and authenticated password changes remain usable. Email recovery and resend report unavailable.

Verification links last 24 hours. Password reset links last 30 minutes. A successful reset consumes all outstanding reset links for that account. Resetting or changing a password invalidates existing sessions on the next server check. Google-only accounts use Google sign-in. Recovery returns the same response for eligible and unknown addresses, so check delivery logs if no email arrives.

## Seller workflow

- Open **Dashboard → Account security** to verify an address or change a password.
- The bell opens unread inquiries. Use **Received Leads** to filter by status and mark an inquiry read or unread. A status change marks it read.
- The dashboard refreshes every 60 seconds while visible and on return to the tab. Verified sellers also receive a best-effort email without buyer contact details. Email failures never roll back an inquiry.
- Each 15-minute window allows 10 credential login attempts per address, 5 registration attempts per address, 3 forgot-password requests per address, 3 verification resends per user, 5 password changes per user and 5 inquiry emails per seller. These counters persist in PostgreSQL. They do not provide a global traffic limit.

## Local checks

Run `npm run test:account`, `npm run test:properties`, `npm run test:search`, `npm run lint` and `npm run build`. Run `npm run test:database` with PostgreSQL tools on PATH or PG_BIN set. This starts a disposable cluster and captures email in memory. For delivery testing, use a staging account and an inbox you control.
