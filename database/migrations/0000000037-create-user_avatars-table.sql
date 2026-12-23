-- Uploaded profile photos. The bytes live in the database rather than on disk
-- because a deploy replaces the app directory: a file written next to the code
-- would vanish on the next push. The client crops and shrinks the image to
-- 256x256 before sending it, so a row is tens of kilobytes, and the server caps
-- it at 512 KiB regardless.
--
-- Base64 text and an ISO text stamp, not a blob and a timestamp: this app runs
-- SQLite and has run Postgres, and TEXT is the one spelling both accept for
-- both columns (app/Support/avatars.ts writes and reads them).
--
-- A table of its own rather than a users column: users is the framework's
-- model-derived table, and a hand-added column there is one the migration
-- generator would try to reconcile. One row per user; replacing a photo is an
-- upsert, removing it is a delete, and deleting the user takes the row with it.
CREATE TABLE IF NOT EXISTS "user_avatars" (
  "user_id"    integer     PRIMARY KEY REFERENCES "users" ("id") ON DELETE CASCADE,
  "mime"       varchar(32) NOT NULL,
  "data"       text        NOT NULL,
  "updated_at" varchar(40) NOT NULL
);
