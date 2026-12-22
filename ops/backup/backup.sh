#!/usr/bin/env bash
# Makes an encrypted copy of the data of the app (SPEC-launch §3): the accounts, the Plans and
# everything in them. Not the pictures, nor what only serves an open session (sessions, tokens and the
# record of sign-ins, which keeps IP addresses): people sign in again.
#
#   BACKUP_PASSPHRASE=… backup.sh <project reference | local> <file.tar.gz.gpg>
#
# A project also needs SUPABASE_ACCESS_TOKEN. restore.sh puts the copy back.
set -euo pipefail

target=${1:?which project, or local}
file=${2:?where to leave the copy}
: "${BACKUP_PASSPHRASE:?the passphrase that encrypts the copy}"
if [ ${#BACKUP_PASSPHRASE} -lt 20 ]; then
  echo "BACKUP_PASSPHRASE needs 20 characters or more" >&2
  exit 1
fi

remote=()
if [ "$target" != local ]; then remote=(--remote="$target"); fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/copy"

npx supabase db dump "${remote[@]}" --data-only --use-copy --schema auth,public,private \
  --exclude auth.audit_log_entries,auth.flow_state,auth.mfa_amr_claims,auth.one_time_tokens,auth.refresh_tokens,auth.sessions \
  --file "$work/all.sql"

# Leaves out the empty tables, so one that only exists in some version of Supabase does not get in the
# way, and counts the rows of the rest. In the format of COPY every row is one line.
awk -v counts="$work/copy/counts" '
  copying && /^\\\.$/ { if (rows) { print; print table, rows >counts }; copying = 0; next }
  copying { if (!rows++) print header; print; next }
  /^COPY / { header = $0; table = $2; rows = 0; copying = 1; next }
  { print }
' "$work/all.sql" >"$work/copy/data.sql"
for table in '"auth"."users"' '"public"."profiles"'; do
  grep -q "^$table " "$work/copy/counts" || { echo "the copy has no $table" >&2; exit 1; }
done

# The copy only fits in a database with the same migrations: restore.sh asks for this one.
npx supabase migration list "${remote[@]}" --output-format json 2>/dev/null |
  node -e '
    const { migrations } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    const applied = migrations.map(({ remote }) => remote).filter(Boolean).sort();
    if (applied.length === 0) throw new Error("the database has no migrations");
    console.log(applied.at(-1));
  ' >"$work/copy/version"

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "version=$(cat "$work/copy/version")" >>"$GITHUB_OUTPUT"
fi

tar -C "$work/copy" -czf "$work/copy.tar.gz" data.sql counts version
export GNUPGHOME="$work"
gpg --batch --yes --quiet --pinentry-mode loopback --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 \
  --s2k-count 65011712 --passphrase-fd 3 --output "$file" "$work/copy.tar.gz" 3<<<"$BACKUP_PASSPHRASE"

# Only the totals: the log of the job is not encrypted.
awk '{ rows += $2 } END { printf "%d tables and %d rows", NR, rows }' "$work/copy/counts"
echo " up to migration $(cat "$work/copy/version"), $(wc -c <"$file") bytes encrypted"
