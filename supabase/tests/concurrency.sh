#!/usr/bin/env bash
# 並發測試：兩個連線「同時」使用邀請碼，驗證不會超額。
# 由 scripts/db-test.sh 呼叫，需傳入 psql 連線參數。
set -euo pipefail
PSQL=("$@")
fail=0

check() { # $1=描述 $2=實際 $3=預期
  if [ "$2" = "$3" ]; then echo "  ✓ $1"; else echo "  ✗ $1（預期 $3，實際 $2）"; fail=1; fi
}

"${PSQL[@]}" <<'SQL' >/dev/null
insert into auth.users (id, email) values
  ('77777777-7777-4777-8777-777777777777', 'race1@foodpin.test'),
  ('88888888-8888-4888-8888-888888888888', 'race2@foodpin.test');
insert into public.workspace_invitations (workspace_id, invite_code, max_uses)
  values ('bbbbbbbb-0000-4000-8000-00000000000b', 'RACEXX2222', 1);
SQL

accept() { # $1=user_id $2=code $3=hold_seconds
  "${PSQL[@]}" -tA <<SQL
begin;
select set_config('request.jwt.claims', '{"sub":"$1","role":"authenticated"}', true);
set local role authenticated;
select status from public.accept_invitation('$2');
select pg_sleep($3);
commit;
SQL
}

echo "── 並發：同一張只能用一次的邀請碼 ──"
accept 77777777-7777-4777-8777-777777777777 RACEXX2222 2 > /tmp/race1.out &
p1=$!
sleep 0.5
accept 88888888-8888-4888-8888-888888888888 RACEXX2222 0 > /tmp/race2.out &
p2=$!
wait $p1 $p2
r1=$(grep -E '^[a-z_]+$' /tmp/race1.out | head -1)
r2=$(grep -E '^[a-z_]+$' /tmp/race2.out | head -1)
check "第一個人加入成功" "$r1" "joined"
check "第二個人等待鎖定後得到「已用完」" "$r2" "exhausted"
check "使用次數沒有超過上限" "$("${PSQL[@]}" -tA -c "select used_count from public.workspace_invitations where invite_code='RACEXX2222'")" "1"

echo "── 並發：不同邀請碼同時加入，人數上限 ──"
"${PSQL[@]}" >/dev/null <<'SQL'
delete from public.workspace_members where user_id in ('77777777-7777-4777-8777-777777777777','88888888-8888-4888-8888-888888888888');
update public.workspaces set max_members = 2 where id = 'bbbbbbbb-0000-4000-8000-00000000000b';
insert into public.workspace_invitations (workspace_id, invite_code) values
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'LIMITA2222'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'LIMITB2222');
SQL
accept 77777777-7777-4777-8777-777777777777 LIMITA2222 2 > /tmp/race1.out &
p1=$!
sleep 0.5
accept 88888888-8888-4888-8888-888888888888 LIMITB2222 0 > /tmp/race2.out &
p2=$!
wait $p1 $p2
r1=$(grep -E '^[a-z_]+$' /tmp/race1.out | head -1)
r2=$(grep -E '^[a-z_]+$' /tmp/race2.out | head -1)
check "第一個人加入成功" "$r1" "joined"
check "第二個人得到「人數已滿」" "$r2" "full"
check "成員數沒有超過上限" "$("${PSQL[@]}" -tA -c "select count(*) from public.workspace_members where workspace_id='bbbbbbbb-0000-4000-8000-00000000000b'")" "2"

exit $fail
