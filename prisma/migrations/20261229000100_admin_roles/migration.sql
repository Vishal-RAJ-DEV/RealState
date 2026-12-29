BEGIN;
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');
ALTER TABLE "User" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'USER';

-- Invalidate existing credentials on either transition, even for operator SQL.
CREATE FUNCTION invalidate_role_sessions() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW."sessionVersion" := OLD."sessionVersion" + 1;
  RETURN NEW;
END;
$$;
CREATE TRIGGER user_role_changed
BEFORE UPDATE OF "role" ON "User"
FOR EACH ROW WHEN (OLD."role" IS DISTINCT FROM NEW."role")
EXECUTE FUNCTION invalidate_role_sessions();
COMMIT;
