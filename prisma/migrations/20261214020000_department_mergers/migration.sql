ALTER TABLE "Department"
    ADD COLUMN "mergedIntoId" TEXT,
    ADD COLUMN "mergedAt" TIMESTAMP(3);

CREATE INDEX "Department_mergedIntoId_idx" ON "Department"("mergedIntoId");

ALTER TABLE "Department" ADD CONSTRAINT "Department_mergedIntoId_fkey"
    FOREIGN KEY ("mergedIntoId") REFERENCES "Department"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Guard malformed merge markers even if a caller bypasses the service.
ALTER TABLE "Department" ADD CONSTRAINT "Department_merge_state_check"
    CHECK (("mergedIntoId" IS NULL AND "mergedAt" IS NULL)
        OR ("mergedIntoId" IS NOT NULL AND "mergedAt" IS NOT NULL AND "mergedIntoId" <> "id"));

-- Departments are permanent records. A statement trigger rejects even DELETE
-- statements matching no rows; TRUNCATE remains available to disposable seeds.
CREATE FUNCTION "reject_department_delete"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Departments cannot be deleted; merge them instead.'
        USING ERRCODE = '23514';
    RETURN NULL;
END;
$$;

CREATE TRIGGER "Department_prevent_delete"
    BEFORE DELETE ON "Department"
    FOR EACH STATEMENT EXECUTE FUNCTION "reject_department_delete"();

-- SHARE (not KEY SHARE) conflicts with merge row locks, so a stale form cannot
-- attach an employee to the source after it is archived. Existing FK rules
-- still handle unknown ids; null assignments remain valid.
CREATE FUNCTION "require_active_employee_department"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    destination TEXT;
BEGIN
    IF NEW."departmentId" IS NOT NULL THEN
        SELECT "mergedIntoId" INTO destination FROM "Department"
            WHERE "id" = NEW."departmentId" FOR SHARE;
        IF destination IS NOT NULL THEN
            RAISE EXCEPTION 'Cannot assign an employee to a merged department.'
                USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "Employee_active_department"
    BEFORE INSERT OR UPDATE OF "departmentId" ON "Employee"
    FOR EACH ROW EXECUTE FUNCTION "require_active_employee_department"();

-- Job.department is historical free text, not a foreign key. Reject known
-- archived names, but retain compatibility with unknown legacy strings.
CREATE FUNCTION "require_active_job_department"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    destination TEXT;
BEGIN
    IF NEW."department" IS NOT NULL THEN
        SELECT "mergedIntoId" INTO destination FROM "Department"
            WHERE "name" = NEW."department" FOR SHARE;
        IF destination IS NOT NULL THEN
            RAISE EXCEPTION 'Cannot assign a job to a merged department.'
                USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "Job_active_department"
    BEFORE INSERT OR UPDATE OF "department" ON "Job"
    FOR EACH ROW EXECUTE FUNCTION "require_active_job_department"();

-- Jobs use department names rather than a foreign key. Keep those labels in
-- sync on rename so a later merger can still find every assigned job.
CREATE FUNCTION "sync_department_job_names"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE "Job" SET "department" = NEW."name"
        WHERE "department" = OLD."name";
    RETURN NEW;
END;
$$;

CREATE TRIGGER "Department_sync_job_names"
    AFTER UPDATE OF "name" ON "Department"
    FOR EACH ROW WHEN (OLD."name" IS DISTINCT FROM NEW."name")
    EXECUTE FUNCTION "sync_department_job_names"();
