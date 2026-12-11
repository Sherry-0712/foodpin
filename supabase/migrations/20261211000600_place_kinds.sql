-- ═══════════════════════════════════════════════════════════════════
-- 景點：收藏從「只有餐廳」擴充為「餐廳＋景點」
--
--   kind            種類：restaurant（餐廳）／attraction（景點），既有資料都是餐廳
--   visit_duration  建議停留時間（景點用，例如「1–2 小時」）
--   opening_hours   營業／開放時間（自由填寫）
--
-- 沿用的欄位（依種類顯示不同名稱）：
--   cuisine_type          餐廳＝餐廳類型；景點＝景點類型
--   budget_min/budget_max 餐廳＝每人預算；景點＝門票／費用（0 代表免費）
--
-- 權限、RLS、去過紀錄、標籤都與餐廳共用，不需要另外設定。
-- 這個檔案可以重複執行（已套用過時不會報錯）。
-- ═══════════════════════════════════════════════════════════════════

alter table public.restaurants
  add column if not exists kind           text not null default 'restaurant',
  add column if not exists visit_duration text,
  add column if not exists opening_hours  text;

alter table public.restaurants drop constraint if exists restaurants_kind_check;
alter table public.restaurants
  add constraint restaurants_kind_check check (kind in ('restaurant', 'attraction'));

alter table public.restaurants drop constraint if exists restaurants_place_text_lengths;
alter table public.restaurants
  add constraint restaurants_place_text_lengths check (
    coalesce(char_length(visit_duration), 0) <= 50
    and coalesce(char_length(opening_hours), 0) <= 300
  );

create index if not exists restaurants_workspace_kind_idx
  on public.restaurants (workspace_id, kind);

-- 正規化 trigger 加入新欄位
create or replace function private.normalize_restaurant()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name                := btrim(new.name);
  new.source_url          := private.clean_text(new.source_url);
  new.city                := replace(private.clean_text(new.city), '臺', '台');
  new.district            := replace(private.clean_text(new.district), '臺', '台');
  new.address             := private.clean_text(new.address);
  new.google_maps_url     := private.clean_text(new.google_maps_url);
  new.nearest_mrt_station := private.clean_text(new.nearest_mrt_station);
  new.mrt_line            := private.clean_text(new.mrt_line);
  new.cuisine_type        := private.clean_text(new.cuisine_type);
  new.description         := private.clean_text(new.description);
  new.shared_notes        := private.clean_text(new.shared_notes);
  new.visit_duration      := private.clean_text(new.visit_duration);
  new.opening_hours       := private.clean_text(new.opening_hours);
  return new;
end;
$$;

-- 欄位層級權限：新增時可以選種類，之後可以修改（例如原本誤選成餐廳）
grant insert (kind, visit_duration, opening_hours) on public.restaurants to authenticated;
grant update (kind, visit_duration, opening_hours) on public.restaurants to authenticated;

-- 讓 Supabase API 立即讀到新欄位
notify pgrst, 'reload schema';
