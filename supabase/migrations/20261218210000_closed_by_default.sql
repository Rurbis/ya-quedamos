-- Nothing in the API schemas is reachable until a migration grants it (ADR-0003).

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
-- Postgres lets everyone run new functions; that default can only be removed for all schemas at once.
-- https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html
alter default privileges for role postgres
  revoke execute on functions from public;

-- Triggers and helpers live here: the Data API does not expose this schema.
create schema private;
revoke all on schema private from public;
