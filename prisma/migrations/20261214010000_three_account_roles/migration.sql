-- The original Owner keeps platform access. Job functions do not grant HR privilege.
BEGIN;
CREATE TYPE "Role_next" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'EMPLOYEE');
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_next" USING (
  CASE "role"::text
    WHEN 'OWNER' THEN 'SUPER_ADMIN'
    WHEN 'ADMIN' THEN 'ADMIN'
    ELSE 'EMPLOYEE'
  END::"Role_next"
);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "Organisation") AND NOT EXISTS (
    SELECT 1 FROM "User" WHERE "role" = 'SUPER_ADMIN' AND "active"
  ) THEN
    RAISE EXCEPTION 'Role migration requires an active Owner account';
  END IF;
END $$;
DROP TYPE "Role";
ALTER TYPE "Role_next" RENAME TO "Role";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'EMPLOYEE';
ALTER TABLE "User" ADD COLUMN "onboardingPending" BOOLEAN NOT NULL DEFAULT false,
                   ADD COLUMN "onboardingEmail" TEXT,
                   ADD COLUMN "onboardingApplicationId" TEXT;
CREATE UNIQUE INDEX "User_onboardingApplicationId_key" ON "User"("onboardingApplicationId");
COMMIT;
