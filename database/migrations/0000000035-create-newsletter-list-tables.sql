-- SQLITE DIALECT, WRITTEN BY HAND, for the same reason as 0000000025.
--
-- The newsletter list tables behind POST /api/email/subscribe on stacks
-- 0.75.755. The framework's SubscriberEmailAction now signs every address up
-- through @stacksjs/newsletter's subscribe(), which puts it on a list: the
-- `default` list unless the form names a public one. That writes
-- `email_lists` and `email_list_subscribers` as well as `subscribers`, and
-- this app only had `subscribers` and `subscriber_emails`, so every signup on
-- the homepage answered 500 once 0.75.755 went live.
--
-- Shapes follow storage/framework/defaults/app/Models/{EmailList,
-- EmailListSubscriber}.ts, the same tables statushq generates.

CREATE TABLE IF NOT EXISTS "email_lists" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT not null,
  "slug" TEXT,
  "description" TEXT,
  "subscriber_count" INTEGER default 0,
  "active_count" INTEGER default 0,
  "unsubscribed_count" INTEGER default 0,
  "bounced_count" INTEGER default 0,
  "status" TEXT CHECK ("status" IN ('active', 'inactive', 'archived')) not null default 'active',
  "is_public" INTEGER default 1,
  "double_opt_in" INTEGER default 1,
  "created_at" TEXT not null default CURRENT_TIMESTAMP,
  "updated_at" TEXT,
  "uuid" TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS "email_lists_slug_unique" ON "email_lists" ("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "email_lists_uuid_unique" ON "email_lists" ("uuid");

CREATE TABLE IF NOT EXISTS "email_list_subscribers" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "email_list_id" INTEGER not null REFERENCES "email_lists"("id"),
  "subscriber_id" INTEGER not null REFERENCES "subscribers"("id"),
  "status" TEXT CHECK ("status" IN ('subscribed', 'unsubscribed', 'pending', 'bounced')) not null default 'subscribed',
  "source" TEXT default 'api',
  "subscribed_at" TEXT,
  "unsubscribed_at" TEXT,
  "created_at" TEXT not null default CURRENT_TIMESTAMP,
  "updated_at" TEXT,
  "uuid" TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS "email_list_subscribers_uuid_unique" ON "email_list_subscribers" ("uuid");

-- The list subscribe() would create on the first signup, made here so the
-- people who signed up before it existed can be put on it. Single opt-in, as
-- subscribe() makes it when config/email.ts does not turn double opt-in on.
INSERT INTO "email_lists" ("name", "slug", "double_opt_in", "uuid")
VALUES ('Default', 'default', 0, lower(hex(randomblob(16))))
ON CONFLICT ("slug") DO NOTHING;

-- Everyone already in `subscribers` joins it in the state they are in, so a
-- campaign reaches who it reached before and nobody who had unsubscribed. Each
-- membership gets its own unsubscribe token; the old link in earlier emails
-- carries the subscriber's uuid, which the framework still honours.
INSERT INTO "email_list_subscribers" (
  "email_list_id", "subscriber_id", "status", "source", "subscribed_at", "unsubscribed_at", "uuid"
)
SELECT
  list."id",
  subscriber."id",
  CASE WHEN subscriber."status" IN ('subscribed', 'unsubscribed', 'pending', 'bounced') THEN subscriber."status" ELSE 'pending' END,
  subscriber."source",
  CASE WHEN subscriber."status" = 'subscribed' THEN subscriber."created_at" END,
  subscriber."unsubscribed_at",
  lower(hex(randomblob(16)))
FROM "subscribers" AS subscriber
JOIN "email_lists" AS list ON list."slug" = 'default'
WHERE subscriber."email" IS NOT NULL AND trim(subscriber."email") <> ''
  AND NOT EXISTS (
    SELECT 1
    FROM "email_list_subscribers" AS membership
    WHERE membership."email_list_id" = list."id"
      AND membership."subscriber_id" = subscriber."id"
  );
