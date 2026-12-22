#!/usr/bin/env bash
# Puts a copy of backup.sh into an empty database, and checks that every row arrived.
#
#   BACKUP_PASSPHRASE=… PSQL='psql postgresql://…' restore.sh <file.tar.gz.gpg>
#
# The database needs the migrations of the copy and no others, and no accounts: it never writes over
# anybody. Either everything goes in or nothing does.
set -euo pipefail

file=${1:?which copy}
: "${BACKUP_PASSPHRASE:?the passphrase of the copy}"
: "${PSQL:?how to reach the empty database, e.g. psql postgresql://…}"
sql() { $PSQL -v ON_ERROR_STOP=1 -qAt "$@"; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export GNUPGHOME="$work"
gpg --batch --quiet --pinentry-mode loopback --decrypt --passphrase-fd 3 --output "$work/copy.tar.gz" "$file" \
  3<<<"$BACKUP_PASSPHRASE"
tar -C "$work" -xzf "$work/copy.tar.gz"

version=$(cat "$work/version")
found=$(sql <<<'select max(version) from supabase_migrations.schema_migrations')
if [ "$found" != "$version" ]; then
  echo "the copy is from migration $version and the database is at ${found:-none}" >&2
  exit 1
fi
if [ "$(sql <<<'select count(*) from auth.users')" != 0 ]; then
  echo "the database already has accounts: nothing was changed" >&2
  exit 1
fi

{
  echo 'begin;'
  echo 'set session_replication_role = replica;'
  # What the migrations themselves wrote, such as the switch to read tickets, comes in the copy too.
  awk '{ print "delete from " $1 ";" }' "$work/counts"
  cat "$work/data.sql"
  echo 'commit;'
} | sql >/dev/null

awk '{ gsub(/"/, "", $1); print $1, $2 }' "$work/counts" | sort >"$work/expected"
awk '{ name = $1; gsub(/"/, "", name); print "select \047" name " \047 || count(*) from " $1 ";" }' \
  "$work/counts" | sql | tr -d '\r' | sort >"$work/restored"
if ! diff "$work/expected" "$work/restored" >&2; then
  echo "some rows did not arrive" >&2
  exit 1
fi
echo "restored: $(wc -l <"$work/restored") tables, every row in its place"
