#!/usr/bin/env bash
# Disposable PostgreSQL only (NBA-T11): two sessions race for the last stake of one virtual account.
# Session A records an entry and holds its transaction open; session B must wait on the account row lock,
# then be refused for funds. Exactly one entry may exist afterwards; the stake is never double-committed.
set -Eeuo pipefail
db=${1:?database name required}
psqlq(){ su postgres -c "psql -qAt -v ON_ERROR_STOP=1 -d $db $*"; }
ids=$(psqlq -c "\"SELECT (SELECT id FROM public.props_accounts WHERE slug='props-racefunds-v1')||' '||(SELECT id FROM public.props_runs WHERE slot_key='race-2026-11-07T20')||' '||string_agg(pick::text,' ' ORDER BY n) FROM props_test.race_picks WHERE n>=5\"")
read -r acct run k5 k6 k7 k8 <<<"$ids"
setup="SET ROLE service_role; SELECT props_test.at('2026-11-07T20:05:00Z');"
work=$(mktemp -d /var/tmp/props-race.XXXXXX); chmod 755 "$work"
cat >"$work/a.sql" <<SQL
$setup
BEGIN;
SELECT public.props_record_entry($acct,$run,ARRAY[$k5,$k6]::bigint[],'power','pp-standard-v1')->>'outcome';
SELECT pg_sleep(3);
COMMIT;
SQL
cat >"$work/b.sql" <<SQL
$setup
SELECT public.props_record_entry($acct,$run,ARRAY[$k7,$k8]::bigint[],'power','pp-standard-v1')->>'outcome';
SQL
chmod 644 "$work"/*.sql
su postgres -c "psql -qAt -v ON_ERROR_STOP=1 -d $db -f $work/a.sql" >"$work/a.out" 2>&1 &
apid=$!
sleep 1
start=$(date +%s%N)
set +e
su postgres -c "psql -qAt -v ON_ERROR_STOP=1 -d $db -f $work/b.sql" >"$work/b.out" 2>&1; bcode=$?
set -e
waited=$(( ($(date +%s%N)-start)/1000000 ))
wait $apid
grep -qx RECORDED "$work/a.out" || { cat "$work/a.out"; echo "RACE_FAIL session A did not record"; exit 1; }
[[ $bcode -ne 0 ]] && grep -q PROPS_ENTRY_BANKROLL "$work/b.out" || { cat "$work/b.out"; echo "RACE_FAIL session B was not refused for funds"; exit 1; }
(( waited >= 1500 )) || { echo "RACE_FAIL session B did not wait for A's lock (${waited} ms)"; exit 1; }
n=$(psqlq -c "\"SELECT count(*) FROM public.props_entries WHERE account_id=$acct\"")
[[ $n == 1 ]] || { echo "RACE_FAIL entries=$n"; exit 1; }
rm -rf "$work"
echo "PROPS_ENTRY_FUNDS_RACE_PASS (B waited ${waited} ms, refused PROPS_ENTRY_BANKROLL, 1 entry)"
