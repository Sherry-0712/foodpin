-- ═══════════════════════════════════════════════════════════════════
-- 預設頭像與預設空間封面
--
--   profiles.avatar_preset     使用者選的預設頭像（例如 cat）；有上傳照片時以照片為主
--   workspaces.cover_preset    空間選的預設封面（例如 picnic）；有上傳封面時以上傳為主
--
-- 新註冊的使用者 avatar_preset、avatar_path 都是空的，網站會請他先選頭像；
-- 已經存在、還沒有頭像的帳號，這裡直接分配一個，不會再被要求選擇。
-- 這個檔案可以重複執行。
-- ═══════════════════════════════════════════════════════════════════

alter table public.profiles   add column if not exists avatar_preset text;
alter table public.workspaces add column if not exists cover_preset  text;

alter table public.profiles drop constraint if exists profiles_avatar_preset_check;
alter table public.profiles add constraint profiles_avatar_preset_check check (
  avatar_preset is null
  or avatar_preset in ('cat', 'shiba', 'rabbit', 'bear', 'mascot', 'panda', 'penguin', 'hamster', 'fox')
);

alter table public.workspaces drop constraint if exists workspaces_cover_preset_check;
alter table public.workspaces add constraint workspaces_cover_preset_check check (
  cover_preset is null
  or cover_preset in ('beach', 'night-market', 'picnic', 'old-street', 'night-view', 'cafe')
);

grant update (avatar_preset) on public.profiles   to authenticated;
grant update (cover_preset)  on public.workspaces to authenticated;

-- 既有帳號：沒有上傳頭像、也還沒選的，分配一個固定的預設頭像
update public.profiles
set avatar_preset = (array['cat', 'shiba', 'rabbit', 'bear', 'mascot', 'panda', 'penguin', 'hamster', 'fox'])
  [1 + (abs(hashtext(id::text)) % 9)]
where avatar_path is null and avatar_preset is null;

-- 讓 Supabase API 立即讀到新欄位
notify pgrst, 'reload schema';
