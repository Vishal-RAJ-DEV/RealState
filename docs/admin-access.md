# Phase 8A admin access

The only administrative permission in this release is `overview:read`.
It lets a verified ADMIN view account, active listing and inquiry totals
at /admin and GET /api/admin/overview. Seller ownership checks still apply.
Role changes are available only to trusted database operators. No role
management endpoint, public role picker or default administrator exists.

## Upgrade

Back up the database. Confirm DATABASE_URL and DIRECT_URL refer to the
same intended database. Do this on staging before production. Stop any
running development server before installing packages.

```sh
npm ci
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
```

For an up-to-date Phase 7D database, only
`20261229000100_admin_roles` should be pending initially. Investigate
unexpected differences before deploying. Expect eleven migrations after
the upgrade. Deploy the migration before the new code. Both sign-in and
the readiness probe use the new column.

The migration defaults existing and new accounts to USER. A PostgreSQL
trigger increments sessionVersion on actual role changes. Keep that trigger
when maintaining the database. Use migrations to recreate it because the
Prisma schema alone does not describe triggers. To roll back the application,
retain the additive migration.

## Grant or revoke access

On a trusted operator machine, set DIRECT_URL in the process environment or
.env.local. Confirm the intended database, the person's identity and their
verified email. Never promote a demo or shared account. Look up the exact
account ID in the database using a read-only query with the intended email.

```sql
SELECT id, email, role, "emailVerified" IS NOT NULL AS verified
FROM "User"
WHERE email = 'replace-with-the-account-email@example.org';
```

Replace USER_ID below with that ID. Run the preview first. Only the command
ending in --apply writes a change.

```sh
npm run admin:role -- grant USER_ID
npm run admin:role -- grant USER_ID --apply
```

The operator must use an existing verified USER. The account owner signs
in again, opens the account menu and chooses Administration. On mobile,
use the main menu. To remove access, use the same ID.

```sh
npm run admin:role -- revoke USER_ID
npm run admin:role -- revoke USER_ID --apply
```

Revocation works even if verification was withdrawn. Both transitions
invalidate prior sessions on the next server check. Previously rendered
screens can still show old totals until refreshed. An ineligible, unknown
or already changed account returns a nonzero exit code. Keep an operator
record of approvals and changes. This phase does not add an audit history.

## Authorization checks

The Auth.js JWT callback re-reads the role, verification state and session
version on every authenticated request. The server-side overview function
checks permission before querying counts. Both page and API call it.
The navigation link is only a convenience.

| Caller | /admin | GET /api/admin/overview |
| --- | --- | --- |
| Signed out | Redirect to login | 401 |
| USER or unverified ADMIN | 404 | 403 |
| Verified ADMIN | Overview | 200 with aggregate counts |

Run npm test with PostgreSQL tools available. The CI workflow additionally
runs tests/admin_browser.py after the site suite. Its temporary account
requires a disposable local propfinder_test database at 127.0.0.1 port
55439 with matching connection URLs and AUDIT_DISPOSABLE=yes.
