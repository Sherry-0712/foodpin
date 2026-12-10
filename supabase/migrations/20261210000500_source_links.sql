-- ═══════════════════════════════════════════════════════════════════
-- 影片／貼文連結：從「只支援 Instagram」改為「一個欄位、自動辨識平台」
--
--   instagram_url        → source_url        使用者貼上的連結（標準化後）
--   instagram_shortcode  → source_platform   平台：instagram / youtube
--                          source_key        平台上的內容代碼（判斷重複收藏）
--
-- 支援：Instagram Reels、Instagram 貼文、YouTube Shorts（也接受 youtu.be 與一般 YouTube 影片連結）
-- 之後要加入 TikTok 等平台：在下方三個地方各加一個分支即可。
-- 既有資料會保留：欄位改名不影響內容，代碼由新的 generated column 自動重新計算。
-- 這個檔案可以重複執行（已套用過時不會報錯）。
-- ═══════════════════════════════════════════════════════════════════

drop index if exists public.restaurants_workspace_instagram_unique;
alter table public.restaurants drop constraint if exists restaurants_instagram_url_format;
alter table public.restaurants drop column if exists instagram_shortcode;
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'restaurants' and column_name = 'instagram_url'
  ) then
    alter table public.restaurants rename column instagram_url to source_url;
  end if;
end $$;

alter table public.restaurants
  add column if not exists source_platform text generated always as (
    case
      when source_url ~ '^https://(www\.|m\.)?instagram\.com/' then 'instagram'
      when source_url ~ '^https://((www|m)\.)?youtube\.com/' or source_url ~ '^https://youtu\.be/' then 'youtube'
    end
  ) stored,
  add column if not exists source_key text generated always as (
    case
      when source_url ~ '^https://(www\.|m\.)?instagram\.com/'
        then substring(source_url from '/(?:reels?|p)/([A-Za-z0-9_-]+)')
      when source_url ~ '^https://((www|m)\.)?youtube\.com/' or source_url ~ '^https://youtu\.be/'
        then coalesce(
          substring(source_url from '/shorts/([A-Za-z0-9_-]{6,20})'),
          substring(source_url from '^https://youtu\.be/([A-Za-z0-9_-]{6,20})'),
          substring(source_url from '[?&]v=([A-Za-z0-9_-]{6,20})')
        )
    end
  ) stored;

alter table public.restaurants drop constraint if exists restaurants_source_url_format;
alter table public.restaurants
  add constraint restaurants_source_url_format check (
    source_url is null
    or source_url ~ '^https://(www\.|m\.)?instagram\.com/([A-Za-z0-9._]+/)?(reels?|p)/[A-Za-z0-9_-]+/?([?#].*)?$'
    or source_url ~ '^https://((www|m)\.)?youtube\.com/(shorts/[A-Za-z0-9_-]{6,20}|watch\?(.*&)?v=[A-Za-z0-9_-]{6,20})([/?&#].*)?$'
    or source_url ~ '^https://youtu\.be/[A-Za-z0-9_-]{6,20}([?#].*)?$'
  );

-- 同一個空間不可重複收藏同一則影片／貼文
create unique index if not exists restaurants_workspace_source_unique
  on public.restaurants (workspace_id, source_platform, source_key)
  where source_key is not null;

-- 正規化 trigger 引用了舊欄位名稱，重新建立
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
  return new;
end;
$$;

-- 欄位層級權限會跟著欄位改名，這裡明確重新授權一次以免遺漏
grant insert (source_url) on public.restaurants to authenticated;
grant update (source_url) on public.restaurants to authenticated;
