-- ═══════════════════════════════════════════════════════════════════
-- FoodPin 資料表結構
-- 
-- 套用順序：
--   1. 20261210000100_schema.sql      資料表、限制、Index、Trigger
--   2. 20261210000200_security.sql    Helper Functions、RLS、權限、RPC
--   3. 20261210000300_storage.sql     Storage Bucket 與 Policy
--
-- 設計原則：
--   * 每筆資料都帶 workspace_id，並用「複合外鍵」確保關聯資料屬於同一個 Workspace
--   * 圖片欄位存 Storage 路徑（*_path），不存公開網址
--   * 餐廳資料共享；評分與心得存在 restaurant_visits，每人一筆、互不覆蓋
-- ═══════════════════════════════════════════════════════════════════

-- 不對外公開的 schema：放 Helper Functions，不會出現在 Supabase API
create schema if not exists private;

-- ───────────────────────────────────────────────────────────────────
-- 共用 Trigger：自動更新 updated_at
-- ───────────────────────────────────────────────────────────────────
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 空字串轉 null 並去除前後空白
create or replace function private.clean_text(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(value), '');
$$;

-- ───────────────────────────────────────────────────────────────────
-- profiles：使用者公開資料（與 auth.users 一對一）
-- ───────────────────────────────────────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_path  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint profiles_display_name_length
    check (char_length(btrim(display_name)) between 1 and 40),
  constraint profiles_avatar_path_length
    check (avatar_path is null or char_length(avatar_path) <= 500)
);

comment on table public.profiles is '使用者公開資料，註冊時由 trigger 自動建立';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- 註冊時自動建立 profile：顯示名稱取註冊表單的 display_name，沒有就用 Email 前綴
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := left(
    coalesce(
      private.clean_text(new.raw_user_meta_data ->> 'display_name'),
      private.clean_text(split_part(new.email, '@', 1)),
      '新朋友'
    ),
    40
  );

  insert into public.profiles (id, display_name)
  values (new.id, v_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ───────────────────────────────────────────────────────────────────
-- workspaces：美食收藏空間
-- ───────────────────────────────────────────────────────────────────
create table public.workspaces (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  description      text,
  cover_image_path text,
  max_members      integer not null default 50,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint workspaces_name_length
    check (char_length(btrim(name)) between 1 and 50),
  constraint workspaces_description_length
    check (description is null or char_length(description) <= 500),
  constraint workspaces_max_members_range
    check (max_members between 1 and 200),
  constraint workspaces_cover_path_length
    check (cover_image_path is null or char_length(cover_image_path) <= 500)
);

create index workspaces_created_by_idx on public.workspaces (created_by);

create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row execute function private.set_updated_at();

-- ───────────────────────────────────────────────────────────────────
-- workspace_members：成員與角色
-- ───────────────────────────────────────────────────────────────────
create table public.workspace_members (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role         text not null default 'member',
  joined_at    timestamptz not null default now(),
  constraint workspace_members_role_check
    check (role in ('owner', 'admin', 'member')),
  constraint workspace_members_unique_user
    unique (workspace_id, user_id)
);

-- (workspace_id, user_id) 的 unique index 已涵蓋依 workspace 查詢；
-- 另外建立 user_id 開頭的 index，加速「我加入了哪些空間」與權限判斷
create index workspace_members_user_idx
  on public.workspace_members (user_id, workspace_id, role);

-- 不允許移除或降級「最後一位擁有者」
create or replace function private.ensure_workspace_has_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role <> 'owner' then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.role = 'owner' then
    return new;
  end if;

  -- Workspace 本身正在被刪除（cascade）時，不需要檢查
  if not exists (select 1 from public.workspaces w where w.id = old.workspace_id) then
    return coalesce(new, old);
  end if;
  -- 帳號被刪除（cascade）時允許，避免卡住帳號刪除
  if not exists (select 1 from public.profiles p where p.id = old.user_id) then
    return coalesce(new, old);
  end if;

  -- 鎖住 Workspace，避免兩位擁有者同時互相降級而變成沒有擁有者
  perform 1 from public.workspaces w where w.id = old.workspace_id for update;

  if not exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = old.workspace_id
      and m.role = 'owner'
      and m.id <> old.id
  ) then
    raise exception 'last_owner_required'
      using errcode = 'P0001',
            hint = '請先將其他成員設為擁有者，再移除或降級自己。';
  end if;

  return coalesce(new, old);
end;
$$;

create trigger workspace_members_keep_owner
  before update of role or delete on public.workspace_members
  for each row execute function private.ensure_workspace_has_owner();

-- ───────────────────────────────────────────────────────────────────
-- workspace_invitations：邀請碼／邀請連結
-- ───────────────────────────────────────────────────────────────────

-- 產生 10 碼邀請碼（去除 0/O/1/I 等易混淆字元）。
-- 使用 gen_random_uuid() 的隨機位元組，不需要額外安裝 pgcrypto。
create or replace function private.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 個字元
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  result text := '';
  i int;
begin
  -- 每個 UUID 的第 0–5 與第 9–15 位元組完全隨機
  foreach i in array array[0,1,2,3,4,5,9,10,11,12] loop
    result := result || substr(alphabet, (get_byte(bytes, i) & 31) + 1, 1);
  end loop;
  return result;
end;
$$;

create table public.workspace_invitations (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  invite_code  text not null unique default private.generate_invite_code(),
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  expires_at   timestamptz not null default (now() + interval '7 days'),
  max_uses     integer,
  used_count   integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  constraint workspace_invitations_code_format
    check (invite_code ~ '^[A-Z2-9]{8,16}$'),
  constraint workspace_invitations_max_uses_range
    check (max_uses is null or max_uses between 1 and 500),
  constraint workspace_invitations_used_count_range
    check (used_count >= 0 and (max_uses is null or used_count <= max_uses)),
  constraint workspace_invitations_expiry_window
    check (expires_at > created_at and expires_at <= created_at + interval '30 days')
);

create index workspace_invitations_workspace_idx
  on public.workspace_invitations (workspace_id, created_at desc);
create index workspace_invitations_created_by_idx
  on public.workspace_invitations (created_by);

-- ───────────────────────────────────────────────────────────────────
-- restaurants：Workspace 共用的餐廳資料
-- ───────────────────────────────────────────────────────────────────
create table public.restaurants (
  id                  uuid primary key default gen_random_uuid(),
  workspace_id        uuid not null references public.workspaces (id) on delete cascade,
  name                text not null,
  instagram_url       text,
  -- 由網址自動擷取的 Reels 代碼，用來判斷同一空間內的重複收藏
  instagram_shortcode text generated always as (
    substring(instagram_url from '/(?:reels?|p)/([A-Za-z0-9_-]+)')
  ) stored,
  cover_image_path    text,
  city                text,
  district            text,
  address             text,
  latitude            double precision,
  longitude           double precision,
  google_maps_url     text,
  nearest_mrt_station text,
  mrt_line            text,
  walking_minutes     integer,
  cuisine_type        text,
  budget_min          integer,
  budget_max          integer,
  description         text,
  shared_notes        text,
  status              text not null default 'want_to_visit',
  created_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  -- 讓其他表可以用 (id, workspace_id) 建立複合外鍵
  constraint restaurants_id_workspace_unique unique (id, workspace_id),

  constraint restaurants_name_length
    check (char_length(btrim(name)) between 1 and 100),
  constraint restaurants_status_check
    check (status in ('want_to_visit', 'visited', 'revisit', 'rejected')),
  constraint restaurants_instagram_url_format
    check (
      instagram_url is null
      or instagram_url ~ '^https://(www\.|m\.)?instagram\.com/([A-Za-z0-9._]+/)?(reels?|p)/[A-Za-z0-9_-]+/?([?#].*)?$'
    ),
  constraint restaurants_google_maps_url_format
    check (google_maps_url is null or google_maps_url ~ '^https://'),
  constraint restaurants_coordinates_pair
    check ((latitude is null) = (longitude is null)),
  constraint restaurants_latitude_range
    check (latitude is null or latitude between -90 and 90),
  constraint restaurants_longitude_range
    check (longitude is null or longitude between -180 and 180),
  constraint restaurants_walking_minutes_range
    check (walking_minutes is null or walking_minutes between 0 and 180),
  constraint restaurants_budget_range
    check (
      (budget_min is null or budget_min between 0 and 1000000)
      and (budget_max is null or budget_max between 0 and 1000000)
      and (budget_min is null or budget_max is null or budget_max >= budget_min)
    ),
  constraint restaurants_text_lengths
    check (
      coalesce(char_length(city), 0) <= 20
      and coalesce(char_length(district), 0) <= 20
      and coalesce(char_length(address), 0) <= 200
      and coalesce(char_length(nearest_mrt_station), 0) <= 50
      and coalesce(char_length(mrt_line), 0) <= 50
      and coalesce(char_length(cuisine_type), 0) <= 50
      and coalesce(char_length(description), 0) <= 2000
      and coalesce(char_length(shared_notes), 0) <= 2000
      and coalesce(char_length(instagram_url), 0) <= 500
      and coalesce(char_length(google_maps_url), 0) <= 1000
      and coalesce(char_length(cover_image_path), 0) <= 500
    )
);

-- 同一個 Workspace 不可重複收藏同一則 Reels
create unique index restaurants_workspace_instagram_unique
  on public.restaurants (workspace_id, instagram_shortcode)
  where instagram_shortcode is not null;

create index restaurants_workspace_created_idx
  on public.restaurants (workspace_id, created_at desc);
create index restaurants_workspace_region_idx
  on public.restaurants (workspace_id, city, district);
create index restaurants_workspace_status_idx
  on public.restaurants (workspace_id, status);
-- 同名餐廳提示用（名稱不分大小寫）
create index restaurants_workspace_name_idx
  on public.restaurants (workspace_id, lower(name));
create index restaurants_created_by_idx
  on public.restaurants (created_by);

-- 統一文字欄位：去空白、空字串轉 null、「臺」統一為「台」
create or replace function private.normalize_restaurant()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name                := btrim(new.name);
  new.instagram_url       := private.clean_text(new.instagram_url);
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

create trigger restaurants_normalize
  before insert or update on public.restaurants
  for each row execute function private.normalize_restaurant();

create trigger restaurants_set_updated_at
  before update on public.restaurants
  for each row execute function private.set_updated_at();

-- ───────────────────────────────────────────────────────────────────
-- restaurant_visits：每位成員各自的用餐紀錄
-- ───────────────────────────────────────────────────────────────────
create table public.restaurant_visits (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  workspace_id  uuid not null,
  user_id       uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  visit_date    date not null default current_date,
  rating        numeric(2,1),
  review        text,
  -- 照片 Storage 路徑陣列：["<workspace_id>/visits/<user_id>/xxx.webp", ...]
  photos        jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- 確保紀錄與餐廳屬於同一個 Workspace
  constraint restaurant_visits_restaurant_fk
    foreign key (restaurant_id, workspace_id)
    references public.restaurants (id, workspace_id) on delete cascade,

  constraint restaurant_visits_rating_range
    check (rating is null or (rating between 0 and 5 and rating * 2 = floor(rating * 2))),
  constraint restaurant_visits_review_length
    check (review is null or char_length(review) <= 2000),
  constraint restaurant_visits_photos_array
    check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 10),
  -- 容許時區差一天
  constraint restaurant_visits_date_not_future
    check (visit_date <= current_date + 1)
);

create index restaurant_visits_restaurant_idx
  on public.restaurant_visits (restaurant_id, visit_date desc);
create index restaurant_visits_workspace_created_idx
  on public.restaurant_visits (workspace_id, created_at desc);
create index restaurant_visits_user_idx
  on public.restaurant_visits (user_id, visit_date desc);

create trigger restaurant_visits_set_updated_at
  before update on public.restaurant_visits
  for each row execute function private.set_updated_at();

-- ───────────────────────────────────────────────────────────────────
-- tags / restaurant_tags：Workspace 自訂標籤
-- ───────────────────────────────────────────────────────────────────
create table public.tags (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name         text not null,
  color        text not null default '#5b8a86',
  created_at   timestamptz not null default now(),
  constraint tags_id_workspace_unique unique (id, workspace_id),
  constraint tags_name_length check (char_length(btrim(name)) between 1 and 20),
  constraint tags_color_format check (color ~ '^#[0-9A-Fa-f]{6}$')
);

-- 同一個 Workspace 標籤名稱不重複（不分大小寫）
create unique index tags_workspace_name_unique
  on public.tags (workspace_id, lower(btrim(name)));

create table public.restaurant_tags (
  restaurant_id uuid not null,
  tag_id        uuid not null,
  workspace_id  uuid not null,
  created_at    timestamptz not null default now(),
  primary key (restaurant_id, tag_id),
  constraint restaurant_tags_restaurant_fk
    foreign key (restaurant_id, workspace_id)
    references public.restaurants (id, workspace_id) on delete cascade,
  constraint restaurant_tags_tag_fk
    foreign key (tag_id, workspace_id)
    references public.tags (id, workspace_id) on delete cascade
);

create index restaurant_tags_tag_idx on public.restaurant_tags (tag_id, workspace_id);
create index restaurant_tags_workspace_idx on public.restaurant_tags (workspace_id);
