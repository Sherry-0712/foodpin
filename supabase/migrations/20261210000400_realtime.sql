-- ═══════════════════════════════════════════════════════════════════
-- Realtime：其他成員新增或修改餐廳、紀錄時，畫面自動更新。
-- Supabase Realtime 的 postgres_changes 會依 RLS 過濾，
-- 使用者只會收到自己有權限讀取的資料列。
-- ═══════════════════════════════════════════════════════════════════
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['restaurants', 'restaurant_tags', 'restaurant_visits'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
