BEGIN;
SET LOCAL lock_timeout = '10s';

DO $restore$
BEGIN
  IF to_regclass('propfinder_legacy.listings') IS NULL THEN
    -- An already upgraded site has no trustworthy source for missing values.
    IF EXISTS (
      SELECT FROM public."Property" p
      LEFT JOIN public."FlatDetails" f ON f."propertyId" = p.id
      LEFT JOIN public."PlotDetails" t ON t."propertyId" = p.id
      WHERE (p.type = 'FLAT' AND f.id IS NULL) OR (p.type = 'PLOT' AND t.id IS NULL)
    ) THEN
      RAISE WARNING 'Missing property details. Recover from a pre-upgrade backup.';
    END IF;
    RETURN;
  END IF;

  LOCK TABLE public."Property" IN ACCESS EXCLUSIVE MODE;
  -- The legacy form used sqft. Its mapper used zero for an unknown bath count.
  INSERT INTO public."FlatDetails"
    (id, "propertyId", bedrooms, bathrooms, "builtUpArea", "areaUnit",
     floor, "totalFloors", furnished, facing, age)
  SELECT 'legacy_' || id, id, (original->>'bhk')::int,
    coalesce((original->>'baths')::int, 0), (original->>'area')::int, 'SQ_FT',
    (original->>'floor')::int, (original->>'totalFloors')::int,
    (original->>'furnished')::public."Furnished", original->>'facing', (original->>'age')::int
  FROM propfinder_legacy.listings WHERE reason IS NULL AND original->>'type' = 'FLAT';

  INSERT INTO public."PlotDetails"
    (id, "propertyId", "plotType", area, "areaUnit", facing, "nearPlaces")
  SELECT 'legacy_' || id, id, 'UNSPECIFIED', (original->>'area')::int, 'SQ_FT',
    original->>'facing', ARRAY[]::text[]
  FROM propfinder_legacy.listings WHERE reason IS NULL AND original->>'type' = 'PLOT';

  IF EXISTS (
    SELECT FROM propfinder_legacy.listings a
    LEFT JOIN public."Property" p ON p.id = a.id
    LEFT JOIN public."FlatDetails" f ON f."propertyId" = p.id
    LEFT JOIN public."PlotDetails" t ON t."propertyId" = p.id
    WHERE a.reason IS NULL AND (p.id IS NULL OR
      (p.type = 'FLAT' AND f.id IS NULL) OR (p.type = 'PLOT' AND t.id IS NULL))
  ) THEN
    RAISE EXCEPTION 'Incomplete detail backfill. Keep writes paused and inspect the archive.';
  END IF;

  DROP TRIGGER pause_property_writes ON public."Property";
  DROP FUNCTION propfinder_legacy.pause_writes();
END
$restore$;
COMMIT;
