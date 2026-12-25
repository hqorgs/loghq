-- qb:generated
-- A retention window a project sets for itself, in days; NULL keeps the plan's (hqorgs/loghq#48)
ALTER TABLE "projects" ADD COLUMN "retention_days" INTEGER;
