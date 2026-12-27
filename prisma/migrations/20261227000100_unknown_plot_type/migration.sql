-- The old form did not collect zoning. Commit before using the new enum value.
ALTER TYPE public."PlotType" ADD VALUE IF NOT EXISTS 'UNSPECIFIED';
