# Property upgrade and demo data

## Choose the correct path

Use a PostgreSQL database with the application in the public schema. Prisma uses
DIRECT_URL for migrations and the application uses DATABASE_URL. Verify both
point to the intended database without printing credentials. Use the migration
owner, with permission to create a private schema. Never use db push, migrate
reset or demo seeding to repair a populated database.

1. On an existing deployment inspect `npx prisma migrate status` and the ledger
   below. Stop if any migration failed without resolution, if schema and ledger
   disagree, or if the archive schema exists without a matching migration.
2. Before upgrading a populated database, pause application and background
   writers, make a full backup, restore it into an isolated database and rehearse
   the complete procedure there. Compare listing, lead and save counts and
   sample fields. Confirm local disk capacity and lock time on that copy.
3. Use `npx prisma migrate deploy` with **all** directories in this branch.
   Keep the application offline through verification. Rebuild the Prisma
   client with `npx prisma generate` and deploy the matching application.
4. On failure, keep writes paused. The steps are independently committed.
   Inspect the failed migration before retrying. Restore the verified snapshot
   into a separate database and switch back with the matching app if necessary.
   Never mark a failed migration applied just to unblock deployment.

### Read-only inventory for an existing installation

```sql
SELECT migration_name, finished_at, rolled_back_at
FROM public._prisma_migrations ORDER BY started_at;

SELECT type, "listingFor", count(*) FROM public."Property" GROUP BY 1, 2;
SELECT (SELECT count(*) FROM public."Lead") AS leads,
       (SELECT count(*) FROM public."SavedProperty") AS saves;
SELECT to_regclass('propfinder_legacy.listings') AS archive,
       to_regclass('public."FlatDetails"') AS details;
```

On a pre-August database, also check the following counts. Confirm the business
owner accepts moving these records out of the public catalog before proceeding.

```sql
SELECT type, count(*) AS to_review FROM public."Property"
WHERE type IN ('VILLA','COMMERCIAL')
   OR (type = 'PLOT' AND ("listingFor" <> 'SALE' OR coalesce(area, 0) <= 0))
   OR (type = 'FLAT' AND (coalesce(bhk, 0) <= 0 OR baths < 0))
GROUP BY type;
```

### Fresh installation or pending August migration

The capture step intentionally sorts just before 20260828022310. It snapshots
all original property rows and copies dependent leads and saves for listings
requiring review. After verifying the copies, it removes only those listings
from the active tables in the same transaction. Foreign keys cascade for
those rows. The seller accounts remain in place. A temporary trigger rejects
property writes until the final backfill completes. The shipped August SQL
and checksum are unchanged.

- Old area came from the square-foot form. Flats use builtUpArea. A null bath
  count uses the old mapper's 0 sentinel. The original null remains in the
  archive. Confirm the count before updating such a listing.
- Sale plots with valid area use SQ_FT and UNSPECIFIED zoning. New submissions
  still require an explicit zoning choice. Verify legacy details before editing.
- Villas, commercial properties, plots without a usable sale area or intent,
  and flats without usable bedroom counts or with negative baths require manual
  review. No conversion to a different product category is inferred.

The archive includes contact information. Restrict schema access to recovery
operators, keep it out of exposed API schemas, include it in protected backups
and define a retention period. Review each held row with its seller. Restore
only after a category and required fields are confirmed. In one transaction
restore the original property ID, add a matching detail row, then reattach its
leads and saves by original ID. Check user references and collisions first.

### Already upgraded in August

The capture step skips the modern schema. Existing details are never replaced.
The new enum is additive. No script can reconstruct fields that have already
been dropped. If the missing-details query below returns rows, restore an older
backup into a **separate** database, rehearse this upgrade there and compare
records by ID, seller and type. Review subsequent edits before importing only
missing details in a separately reviewed repair. Do not overwrite live rows.

### Checks before reopening

```sql
SELECT p.type, count(*) AS missing
FROM public."Property" p
LEFT JOIN public."FlatDetails" f ON f."propertyId" = p.id
LEFT JOIN public."PlotDetails" t ON t."propertyId" = p.id
LEFT JOIN public."PGDetails" g ON g."propertyId" = p.id
WHERE (p.type = 'FLAT' AND f.id IS NULL)
   OR (p.type = 'PLOT' AND t.id IS NULL)
   OR (p.type = 'PG_ROOM' AND g.id IS NULL)
GROUP BY p.type;

SELECT tgname FROM pg_trigger WHERE tgrelid = 'public."Property"'::regclass
AND tgname = 'pause_property_writes';
```

Both queries should be empty. When the archive exists, verify that each total
matches the original inventory with writers still paused.

```sql
SELECT reason, count(*) FROM propfinder_legacy.listings GROUP BY reason;
SELECT (SELECT count(*) FROM public."Property") +
       (SELECT count(*) FROM propfinder_legacy.listings WHERE reason IS NOT NULL) AS listings,
       (SELECT count(*) FROM public."Lead") +
       (SELECT count(*) FROM propfinder_legacy.leads) AS leads,
       (SELECT count(*) FROM public."SavedProperty") +
       (SELECT count(*) FROM propfinder_legacy.saves) AS saves;
```

## Local development

For demo data use an empty, migrated database named propfinder_test on localhost,
127.0.0.1 or ::1. Use a plain PostgreSQL DIRECT_URL without query options.
Set ALLOW_DEMO_SEED=yes for that command only. Run `npm run db:seed` or
`npx prisma db seed`. Production mode and existing users block the seed.
All fixture inserts run in a single transaction. There is no reset command.

Run `npm run test:database` after dependency installation and Prisma generation.
Run as a non-root user on an isolated development or CI host with initdb and
pg_ctl on PATH or PG_BIN pointing at the PostgreSQL bin directory. The test
creates a temporary loopback-only PostgreSQL cluster with local trust on a
random port, uses synthetic fixtures, then stops and removes its own cluster.
It does not use the application's database URLs.
