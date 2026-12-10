-- ═══════════════════════════════════════════════════════════════════
-- FoodPin 權限：Helper Functions、RLS Policy、欄位權限、RPC
--
-- 原則：
--   * 所有私人資料表啟用 RLS；anon（未登入）沒有任何資料表權限
--   * 跨表權限判斷一律透過 private.* 的 SECURITY DEFINER helper，
--     避免 policy 互相查詢造成遞迴
--   * SECURITY DEFINER function 一律 set search_path = ''，
--     所有物件寫完整 schema 名稱，並撤銷 PUBLIC 的執行權限
--   * 用「欄位層級權限」限制可以寫入的欄位，
--     例如不能修改 workspace_id、created_by、user_id
--   * 加入 Workspace 只能透過 accept_invitation RPC（伺服器端驗證）
-- ═══════════════════════════════════════════════════════════════════

-- ───────────────────────────────────────────────────────────────────
-- 1. Helper Functions（放在不對外公開的 private schema）
-- ───────────────────────────────────────────────────────────────────

-- 目前使用者在指定 Workspace 的角色；不是成員回傳 null
create or replace function private.workspace_role(p_workspace_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.workspace_members m
  where m.workspace_id = p_workspace_id
    and m.user_id = (select auth.uid());
$$;

create or replace function private.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_workspace_role(p_workspace_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
      and m.role = any (p_roles)
  );
$$;

-- 目前使用者是否與指定使用者在同一個 Workspace（用於讀取對方的 profile 與頭像）
create or replace function private.shares_workspace_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members mine
    join public.workspace_members theirs
      on theirs.workspace_id = mine.workspace_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = p_user_id
  );
$$;

-- 安全地把文字轉成 UUID；格式不正確回傳 null（用於 Storage 路徑）
create or replace function private.try_uuid(p_value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_value::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

-- private schema：policy 執行時需要 usage 與 execute，
-- 但 private 不在 Supabase API 的公開 schema 清單中，外部無法直接呼叫
revoke all on schema private from public;
grant usage on schema private to authenticated;

revoke execute on all functions in schema private from public;
grant execute on function
  private.workspace_role(uuid),
  private.is_workspace_member(uuid),
  private.has_workspace_role(uuid, text[]),
  private.shares_workspace_with(uuid),
  private.try_uuid(text),
  private.clean_text(text),
  private.generate_invite_code()
to authenticated;

-- ───────────────────────────────────────────────────────────────────
-- 2. 資料表權限（先全部撤銷，再逐一開放）
-- ───────────────────────────────────────────────────────────────────
revoke all on
  public.profiles,
  public.workspaces,
  public.workspace_members,
  public.workspace_invitations,
  public.restaurants,
  public.restaurant_visits,
  public.tags,
  public.restaurant_tags
from anon, authenticated;

-- profiles：只能改自己的顯示名稱與頭像；新增由註冊 trigger 處理
grant select on public.profiles to authenticated;
grant update (display_name, avatar_path) on public.profiles to authenticated;

-- workspaces：新增透過 create_workspace RPC
grant select, delete on public.workspaces to authenticated;
grant update (name, description, cover_image_path, max_members) on public.workspaces to authenticated;

-- workspace_members：加入透過 RPC；只能修改 role
grant select, delete on public.workspace_members to authenticated;
grant update (role) on public.workspace_members to authenticated;

-- workspace_invitations：邀請碼由資料庫產生，只能停用（is_active）
grant select, delete on public.workspace_invitations to authenticated;
grant insert (workspace_id, expires_at, max_uses) on public.workspace_invitations to authenticated;
grant update (is_active) on public.workspace_invitations to authenticated;

-- restaurants：created_by 自動帶入目前使用者，不可修改 workspace_id
grant select, delete on public.restaurants to authenticated;
grant insert (
  workspace_id, name, instagram_url, cover_image_path, city, district, address,
  latitude, longitude, google_maps_url, nearest_mrt_station, mrt_line,
  walking_minutes, cuisine_type, budget_min, budget_max, description,
  shared_notes, status
) on public.restaurants to authenticated;
grant update (
  name, instagram_url, cover_image_path, city, district, address,
  latitude, longitude, google_maps_url, nearest_mrt_station, mrt_line,
  walking_minutes, cuisine_type, budget_min, budget_max, description,
  shared_notes, status
) on public.restaurants to authenticated;

-- restaurant_visits：user_id 自動帶入目前使用者
grant select, delete on public.restaurant_visits to authenticated;
grant insert (restaurant_id, workspace_id, visit_date, rating, review, photos)
  on public.restaurant_visits to authenticated;
grant update (visit_date, rating, review, photos)
  on public.restaurant_visits to authenticated;

-- tags
grant select, delete on public.tags to authenticated;
grant insert (workspace_id, name, color) on public.tags to authenticated;
grant update (name, color) on public.tags to authenticated;

-- restaurant_tags
grant select, delete on public.restaurant_tags to authenticated;
grant insert (restaurant_id, tag_id, workspace_id) on public.restaurant_tags to authenticated;

-- ───────────────────────────────────────────────────────────────────
-- 3. 啟用 RLS
-- ───────────────────────────────────────────────────────────────────
alter table public.profiles              enable row level security;
alter table public.workspaces            enable row level security;
alter table public.workspace_members     enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.restaurants           enable row level security;
alter table public.restaurant_visits     enable row level security;
alter table public.tags                  enable row level security;
alter table public.restaurant_tags       enable row level security;

-- ───────────────────────────────────────────────────────────────────
-- 4. RLS Policies
-- ───────────────────────────────────────────────────────────────────

-- profiles ──────────────────────────────────────────────────────────
create policy "profiles: 讀取自己與同空間成員"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_workspace_with(id));

create policy "profiles: 只能修改自己"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- workspaces ────────────────────────────────────────────────────────
create policy "workspaces: 成員可讀取"
  on public.workspaces for select to authenticated
  using (private.is_workspace_member(id));

create policy "workspaces: 擁有者可修改"
  on public.workspaces for update to authenticated
  using (private.has_workspace_role(id, array['owner']))
  with check (private.has_workspace_role(id, array['owner']));

create policy "workspaces: 擁有者可刪除"
  on public.workspaces for delete to authenticated
  using (private.has_workspace_role(id, array['owner']));

-- workspace_members ─────────────────────────────────────────────────
create policy "members: 同空間成員可讀取"
  on public.workspace_members for select to authenticated
  using (private.is_workspace_member(workspace_id));

-- 只有擁有者可以變更角色（包含指定新的擁有者）
create policy "members: 擁有者可變更角色"
  on public.workspace_members for update to authenticated
  using (private.has_workspace_role(workspace_id, array['owner']))
  with check (private.has_workspace_role(workspace_id, array['owner']));

-- 擁有者可以移除成員；任何人都可以離開（刪除自己的成員資格）
-- 「最後一位擁有者」由 trigger 擋下
create policy "members: 擁有者移除成員或自己離開"
  on public.workspace_members for delete to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_workspace_role(workspace_id, array['owner'])
  );

-- workspace_invitations ─────────────────────────────────────────────
-- 只有擁有者與管理員看得到邀請碼；其他人只能透過 RPC 使用邀請碼
create policy "invitations: 擁有者與管理員可讀取"
  on public.workspace_invitations for select to authenticated
  using (private.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "invitations: 擁有者與管理員可建立"
  on public.workspace_invitations for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and private.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

create policy "invitations: 擁有者與管理員可停用"
  on public.workspace_invitations for update to authenticated
  using (private.has_workspace_role(workspace_id, array['owner', 'admin']))
  with check (private.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "invitations: 擁有者與管理員可刪除"
  on public.workspace_invitations for delete to authenticated
  using (private.has_workspace_role(workspace_id, array['owner', 'admin']));

-- restaurants ───────────────────────────────────────────────────────
create policy "restaurants: 成員可讀取"
  on public.restaurants for select to authenticated
  using (private.is_workspace_member(workspace_id));

create policy "restaurants: 成員可新增"
  on public.restaurants for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and private.is_workspace_member(workspace_id)
  );

create policy "restaurants: 成員可編輯"
  on public.restaurants for update to authenticated
  using (private.is_workspace_member(workspace_id))
  with check (private.is_workspace_member(workspace_id));

create policy "restaurants: 擁有者與管理員可刪除"
  on public.restaurants for delete to authenticated
  using (private.has_workspace_role(workspace_id, array['owner', 'admin']));

-- restaurant_visits ─────────────────────────────────────────────────
-- 同空間成員都看得到所有人的紀錄（用於顯示心得與平均評分），
-- 但只有建立者能修改與刪除
create policy "visits: 成員可讀取"
  on public.restaurant_visits for select to authenticated
  using (private.is_workspace_member(workspace_id));

create policy "visits: 成員可新增自己的紀錄"
  on public.restaurant_visits for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.is_workspace_member(workspace_id)
  );

create policy "visits: 只有建立者可修改"
  on public.restaurant_visits for update to authenticated
  using (user_id = (select auth.uid()) and private.is_workspace_member(workspace_id))
  with check (user_id = (select auth.uid()) and private.is_workspace_member(workspace_id));

create policy "visits: 只有建立者可刪除"
  on public.restaurant_visits for delete to authenticated
  using (user_id = (select auth.uid()));

-- tags ──────────────────────────────────────────────────────────────
create policy "tags: 成員可讀取"
  on public.tags for select to authenticated
  using (private.is_workspace_member(workspace_id));

create policy "tags: 擁有者與管理員可新增"
  on public.tags for insert to authenticated
  with check (private.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "tags: 擁有者與管理員可修改"
  on public.tags for update to authenticated
  using (private.has_workspace_role(workspace_id, array['owner', 'admin']))
  with check (private.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "tags: 擁有者與管理員可刪除"
  on public.tags for delete to authenticated
  using (private.has_workspace_role(workspace_id, array['owner', 'admin']));

-- restaurant_tags：成員可為餐廳加上／移除既有標籤 ──────────────────
create policy "restaurant_tags: 成員可讀取"
  on public.restaurant_tags for select to authenticated
  using (private.is_workspace_member(workspace_id));

create policy "restaurant_tags: 成員可新增"
  on public.restaurant_tags for insert to authenticated
  with check (private.is_workspace_member(workspace_id));

create policy "restaurant_tags: 成員可移除"
  on public.restaurant_tags for delete to authenticated
  using (private.is_workspace_member(workspace_id));

-- ───────────────────────────────────────────────────────────────────
-- 5. RPC（public schema，供前端／Server Action 呼叫）
-- ───────────────────────────────────────────────────────────────────

-- 建立 Workspace，建立者自動成為擁有者（同一個交易內完成）
create or replace function public.create_workspace(
  p_name text,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  -- 避免濫用：每人最多建立 20 個空間
  if (select count(*) from public.workspaces w where w.created_by = v_user_id) >= 20 then
    raise exception 'workspace_limit_reached' using errcode = 'P0001';
  end if;

  insert into public.workspaces (name, description, created_by)
  values (btrim(p_name), private.clean_text(p_description), v_user_id)
  returning id into v_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, v_user_id, 'owner');

  return v_workspace_id;
end;
$$;

-- 邀請碼狀態（共用於預覽與加入）
--   valid / not_found / inactive / expired / exhausted / full / already_member

-- 預覽邀請：只在邀請有效時回傳空間名稱與成員數，不回傳其他任何空間資料
create or replace function public.preview_invitation(p_code text)
returns table (status text, workspace_id uuid, workspace_name text, member_count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_inv public.workspace_invitations%rowtype;
  v_ws public.workspaces%rowtype;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_inv
  from public.workspace_invitations i
  where i.invite_code = upper(btrim(p_code));

  if not found then
    return query select 'not_found'::text, null::uuid, null::text, null::integer;
    return;
  end if;

  select * into v_ws from public.workspaces w where w.id = v_inv.workspace_id;
  select count(*)::integer into v_count
  from public.workspace_members m where m.workspace_id = v_inv.workspace_id;

  if exists (
    select 1 from public.workspace_members m
    where m.workspace_id = v_inv.workspace_id and m.user_id = v_user_id
  ) then
    return query select 'already_member'::text, v_ws.id, v_ws.name, v_count;
  elsif not v_inv.is_active then
    return query select 'inactive'::text, null::uuid, null::text, null::integer;
  elsif v_inv.expires_at <= now() then
    return query select 'expired'::text, null::uuid, null::text, null::integer;
  elsif v_inv.max_uses is not null and v_inv.used_count >= v_inv.max_uses then
    return query select 'exhausted'::text, null::uuid, null::text, null::integer;
  elsif v_count >= v_ws.max_members then
    return query select 'full'::text, null::uuid, null::text, null::integer;
  else
    return query select 'valid'::text, v_ws.id, v_ws.name, v_count;
  end if;
end;
$$;

-- 使用邀請碼加入 Workspace
-- 以 FOR UPDATE 鎖住邀請與空間，避免多人同時使用造成超額
create or replace function public.accept_invitation(p_code text)
returns table (status text, workspace_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_inv public.workspace_invitations%rowtype;
  v_max_members integer;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_inv
  from public.workspace_invitations i
  where i.invite_code = upper(btrim(p_code))
  for update;

  if not found then
    return query select 'not_found'::text, null::uuid;
    return;
  end if;

  -- 已經是成員：不重複加入、不消耗使用次數
  if exists (
    select 1 from public.workspace_members m
    where m.workspace_id = v_inv.workspace_id and m.user_id = v_user_id
  ) then
    return query select 'already_member'::text, v_inv.workspace_id;
    return;
  end if;

  if not v_inv.is_active then
    return query select 'inactive'::text, null::uuid;
    return;
  end if;
  if v_inv.expires_at <= now() then
    return query select 'expired'::text, null::uuid;
    return;
  end if;
  if v_inv.max_uses is not null and v_inv.used_count >= v_inv.max_uses then
    return query select 'exhausted'::text, null::uuid;
    return;
  end if;

  -- 鎖住 Workspace，避免不同邀請碼同時加入而超過人數上限
  select w.max_members into v_max_members
  from public.workspaces w where w.id = v_inv.workspace_id
  for update;

  select count(*)::integer into v_count
  from public.workspace_members m where m.workspace_id = v_inv.workspace_id;

  if v_count >= v_max_members then
    return query select 'full'::text, null::uuid;
    return;
  end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_inv.workspace_id, v_user_id, 'member');

  update public.workspace_invitations i
  set used_count = i.used_count + 1
  where i.id = v_inv.id;

  return query select 'joined'::text, v_inv.workspace_id;
end;
$$;

revoke execute on function
  public.create_workspace(text, text),
  public.preview_invitation(text),
  public.accept_invitation(text)
from public, anon;

grant execute on function
  public.create_workspace(text, text),
  public.preview_invitation(text),
  public.accept_invitation(text)
to authenticated;
