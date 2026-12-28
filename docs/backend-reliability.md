# Phase 7B rollout

Use Node 24 and the existing environment variables. Verify that DIRECT_URL
and DATABASE_URL point to the same intended database. Test on staging first
and back up production. Stop the local server before installing packages.

```sh
npm ci
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
npm run build
```

With Phase 7A already installed, expect just
`20261228000100_backend_reliability` pending on the first status check.
Investigate any other pending or failed migrations first. The second check
should show ten migrations and an up-to-date database. Deploy the schema
before switching traffic to the new app. Normal index creation can block
writes, so choose a low-traffic window. Do not reset or seed existing data.
The migration adds indexes and the PhotoUpload table. It leaves existing
listings and image URLs intact. For an app rollback, pause cleanup and
leave the additive migration installed.

## Operations

- A saved-property toggle locks the account until the transaction finishes.
  Each request still toggles once. After a timeout, refresh saved state
  before retrying. Inquiry creation checks availability under a shared
  listing lock. Email delivery runs after commit.
- Fixed 15-minute windows allow 40 upload attempts and 30 listing creates
  per account, 12 inquiries per account or guest email, and 30 guest
  inquiries across all senders per listing. HTTP 429 includes a conservative
  900-second Retry-After. Guest addresses are self-reported. Monitor busy
  listings for legitimate users hitting the shared cap.
- Match X-Request-Id on unexpected API errors with the requestId in the
  server's JSON error log. Avoid logging submitted data or provider secrets.

## Optional photo maintenance

Run from a trusted machine with development dependencies installed.
Confirm the database and NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME belong together.
Keep separate environments isolated. Never reuse generated public IDs.

```sh
npm run photos:cleanup
```

This preview reports counts for up to 50 eligible records without deleting
anything. Only uploads registered by this version are tracked. Unattached
uploads and removed listing photos have a 24-hour grace period. Images
still referenced by another listing and untracked legacy images are excluded.

After checking the preview, an operator can run
`npm run photos:cleanup -- --apply` with CLOUDINARY_API_KEY and
CLOUDINARY_API_SECRET to permanently remove eligible assets. This scans
again and rechecks references before claiming each asset. A failed removal
blocks reattachment and can be retried after an hour. Check the failed
count and exit code. No automated deletion job is installed.

## Verification

The GitHub Actions workflow uses disposable PostgreSQL, a generated test
secret and a local Next.js server. It checks dependencies, lint, Node tests,
the production build, migrations, cleanup preview and Chromium flows.
For local runs, see [database tests](database-safety.md) and
[browser tests](site-completion.md). Only run the browser suite on an
isolated seeded test database. It creates and modifies records.
