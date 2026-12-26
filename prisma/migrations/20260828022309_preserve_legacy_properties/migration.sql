-- Must sort before 20260828022310. Never change the shipped migration checksum.
-- On sites already past that migration the old columns no longer exist.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL row_security = off;

DO $capture$
BEGIN
  IF to_regclass('public."FlatDetails"') IS NOT NULL THEN
    IF EXISTS (SELECT FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'Property' AND column_name = 'bhk') THEN
      RAISE EXCEPTION 'Mixed property schema. Inspect migration history before continuing.';
    END IF;
    RETURN;
  END IF;

  LOCK TABLE public."Property", public."Lead", public."SavedProperty" IN ACCESS EXCLUSIVE MODE;

  -- Keep recovery data outside the application schema. JSON detaches it from the
  -- old PropertyType enum so the subsequent enum replacement can succeed.
  CREATE SCHEMA propfinder_legacy;
  REVOKE ALL ON SCHEMA propfinder_legacy FROM PUBLIC;
  CREATE TABLE propfinder_legacy.listings (
    id text PRIMARY KEY,
    original jsonb NOT NULL,
    reason text
  );
  INSERT INTO propfinder_legacy.listings
  SELECT p.id, to_jsonb(p),
    CASE
      WHEN p.type::text NOT IN ('FLAT', 'PLOT') THEN 'unsupported type'
      WHEN p.type = 'PLOT' AND (p."listingFor" <> 'SALE' OR coalesce(p.area, 0) <= 0)
        THEN 'plot needs review'
      WHEN p.type = 'FLAT' AND (coalesce(p.bhk, 0) <= 0 OR p.baths < 0)
        THEN 'flat needs review'
    END
  FROM public."Property" p;

  -- A quarantined property cannot remain in the narrower public enum. Copy
  -- both cascading relations under the same locks before moving the parent.
  CREATE TABLE propfinder_legacy.leads AS
    SELECT l.* FROM public."Lead" l JOIN propfinder_legacy.listings a
      ON a.id = l."propertyId" WHERE a.reason IS NOT NULL;
  CREATE TABLE propfinder_legacy.saves AS
    SELECT s.* FROM public."SavedProperty" s JOIN propfinder_legacy.listings a
      ON a.id = s."propertyId" WHERE a.reason IS NOT NULL;
  REVOKE ALL ON ALL TABLES IN SCHEMA propfinder_legacy FROM PUBLIC;

  IF EXISTS (
    SELECT FROM pg_constraint
    WHERE confrelid = 'public."Property"'::regclass AND contype = 'f'
      AND conrelid NOT IN ('public."Lead"'::regclass, 'public."SavedProperty"'::regclass)
  ) THEN
    RAISE EXCEPTION 'Unknown property dependencies. Review before quarantine.';
  END IF;

  -- Refuse to remove a parent unless every row is recoverable, including
  -- inquiries and saves that the existing foreign keys will cascade.
  IF EXISTS (
    SELECT to_jsonb(p) FROM public."Property" p
    EXCEPT SELECT original FROM propfinder_legacy.listings
  ) OR EXISTS (
    SELECT l.* FROM public."Lead" l JOIN propfinder_legacy.listings a
      ON a.id = l."propertyId" WHERE a.reason IS NOT NULL
    EXCEPT SELECT * FROM propfinder_legacy.leads
  ) OR EXISTS (
    SELECT s.* FROM public."SavedProperty" s JOIN propfinder_legacy.listings a
      ON a.id = s."propertyId" WHERE a.reason IS NOT NULL
    EXCEPT SELECT * FROM propfinder_legacy.saves
  ) THEN
    RAISE EXCEPTION 'Incomplete legacy archive. No listings were moved.';
  END IF;

  DELETE FROM public."Property" p USING propfinder_legacy.listings a
    WHERE p.id = a.id AND a.reason IS NOT NULL;

  -- The next migration commits independently. Reject writes during that gap.
  CREATE FUNCTION propfinder_legacy.pause_writes() RETURNS trigger
  LANGUAGE plpgsql AS $body$
  BEGIN
    RAISE EXCEPTION 'Property upgrade in progress';
  END
  $body$;
  CREATE TRIGGER pause_property_writes BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE
    ON public."Property" FOR EACH STATEMENT EXECUTE FUNCTION propfinder_legacy.pause_writes();
END
$capture$;
COMMIT;
