#!/usr/bin/env bash
# 在本機暫時性的 PostgreSQL 上套用 migration、測試資料，並執行 RLS 測試。
# 需要已安裝 PostgreSQL（initdb / pg_ctl / psql）。不會連線到任何 Supabase 專案。
set -euo pipefail
shopt -s nullglob

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(dirname "$(command -v pg_ctl 2>/dev/null || ls /usr/lib/postgresql/*/bin/pg_ctl | tail -1)")}"
PORT="${PGPORT_TEST:-54329}"
DATA="$(mktemp -d /tmp/foodpin-pg.XXXXXX)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then
  chown postgres "$DATA"
  RUN_AS=(runuser -u postgres --)
fi

cleanup() {
  "${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$DATA"
}
trap cleanup EXIT

"${RUN_AS[@]}" "$PGBIN/initdb" -D "$DATA" -U postgres -A trust --no-locale -E UTF8 >/dev/null
"${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=''" -w start >/dev/null

PSQL=(psql -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)

echo "▸ 模擬 Supabase 環境"
"${PSQL[@]}" -f "$ROOT/supabase/tests/00_supabase_stub.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/supabase/tests/01_test_helpers.sql" >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "▸ 套用 $(basename "$f")"
  "${PSQL[@]}" -f "$f" >/dev/null
done
echo "▸ 載入測試資料"
"${PSQL[@]}" -f "$ROOT/supabase/seed.sql" >/dev/null
echo "▸ 執行 RLS 測試"
"${PSQL[@]}" -f "$ROOT/supabase/tests/rls.test.sql" 2>&1 | sed -E 's/^psql:[^ ]+ NOTICE:  /  /'
echo
echo "▸ 執行並發測試"
bash "$ROOT/supabase/tests/concurrency.sh" "${PSQL[@]}"
echo
echo "✔ 全部資料庫測試通過"
