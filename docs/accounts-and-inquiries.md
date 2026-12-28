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

## Adding a password to an existing Google account (Phase 5.1)

This uses the Phase 5 schema. No additional migration or manual change to a user row is required. Configure Google sign-in and the email settings above. After upgrading, sign out and sign back in with Google once so the session records the sign-in method.

1. Open **Dashboard → Account security** and confirm the displayed email address.
2. Select **Set password**. Open the email link in the browser signed into the same Google account within 15 minutes. If the email app opens a different browser, reopen the original link in the signed-in browser.
3. Enter and confirm a new password, then select **Save password**. Sign in again with either Google or the new password. Check that saved listings and seller data remain under the same account.

Setup requires a Google session, a linked Google identity and a verified address. The recipient cannot use this flow to replace an existing password. Completing setup invalidates old sessions and remaining setup links. Each account can request three setup emails and make five setup submissions per 15-minute window. If a request fails, check server logs for a provider rejection status or a network error. Never share the full link, API keys or session cookies.

**Forgot password** remains for accounts with an existing password. Its public confirmation is intentionally generic. An account created with Google can use it after setting a password.
