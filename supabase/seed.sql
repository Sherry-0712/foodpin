-- ═══════════════════════════════════════════════════════════════════
-- FoodPin 測試資料（僅供本機或開發用 Supabase 專案）
-- ⚠️ 請勿在正式環境執行：會建立固定密碼的測試帳號。
--
-- 測試帳號（密碼皆為 foodpin-test-123）：
--   alice@foodpin.test  「大學朋友美食團」擁有者
--   bob@foodpin.test    「大學朋友美食團」管理員
--   carol@foodpin.test  「大學朋友美食團」成員
--   dave@foodpin.test   「家庭聚餐收藏」擁有者（與上面三人無共同空間）
--
-- 餐廳皆為虛構，座標只是大致位置。
-- ═══════════════════════════════════════════════════════════════════

-- 測試帳號 ───────────────────────────────────────────────────────────
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
  u.email, extensions.crypt('foodpin-test-123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', u.display_name), now(), now(),
  '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'alice@foodpin.test', 'Alice'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'bob@foodpin.test',   'Bob'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'carol@foodpin.test', 'Carol'),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'dave@foodpin.test',  'Dave')
) as u (id, email, display_name)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@foodpin.test'
on conflict (provider_id, provider) do nothing;

-- Workspace ──────────────────────────────────────────────────────────
insert into public.workspaces (id, name, description, created_by) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '大學朋友美食團', '畢業後還是要一起吃', '11111111-1111-4111-8111-111111111111'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', '家庭聚餐收藏',   '爸媽也會喜歡的店',   '44444444-4444-4444-8444-444444444444')
on conflict (id) do nothing;

insert into public.workspace_members (workspace_id, user_id, role) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '11111111-1111-4111-8111-111111111111', 'owner'),
  ('aaaaaaaa-0000-4000-8000-00000000000a', '22222222-2222-4222-8222-222222222222', 'admin'),
  ('aaaaaaaa-0000-4000-8000-00000000000a', '33333333-3333-4333-8333-333333333333', 'member'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', '44444444-4444-4444-8444-444444444444', 'owner')
on conflict (workspace_id, user_id) do nothing;

-- 餐廳 ───────────────────────────────────────────────────────────────
insert into public.restaurants (
  id, workspace_id, name, source_url, city, district, address, latitude, longitude,
  nearest_mrt_station, mrt_line, walking_minutes, cuisine_type, budget_min, budget_max,
  description, status, created_by
) values
  ('c0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a',
   '巷口小館牛肉麵', 'https://www.instagram.com/reel/TESTabc001/',
   '台北市', '大安區', '台北市大安區（示範地址）', 25.0330, 121.5436,
   '大安', '文湖線', 5, '麵食', 200, 350, '湯頭清甜，牛腱很大塊', 'want_to_visit',
   '11111111-1111-4111-8111-111111111111'),
  ('c0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a',
   '晨光早午餐', 'https://www.instagram.com/reel/TESTabc002/',
   '臺北市', '中山區', '台北市中山區（示範地址）', 25.0526, 121.5203,
   '中山', '淡水信義線', 3, '早午餐', 250, 450, null, 'visited',
   '22222222-2222-4222-8222-222222222222'),
  ('c0000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-00000000000a',
   '河岸燒肉', null,
   '新北市', '板橋區', '新北市板橋區（示範地址）', 25.0143, 121.4627,
   '板橋', '板南線', 8, '燒肉', 600, 1000, null, 'revisit',
   '33333333-3333-4333-8333-333333333333'),
  ('c0000000-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-00000000000a',
   '港邊海鮮粥', 'https://youtube.com/shorts/TESTyt0004?si=share',
   '高雄市', '鹽埕區', null, null, null,
   null, null, null, '粥品', 100, 200, '還沒補上位置', 'want_to_visit',
   '33333333-3333-4333-8333-333333333333'),
  ('d0000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b',
   '老家合菜', null,
   '台中市', '西區', '台中市西區（示範地址）', 24.1439, 120.6623,
   null, null, null, '台菜', 300, 600, '適合家庭聚餐', 'want_to_visit',
   '44444444-4444-4444-8444-444444444444')
on conflict (id) do nothing;

-- 用餐紀錄：同一間餐廳，不同成員各自評分 ─────────────────────────────
insert into public.restaurant_visits (id, restaurant_id, workspace_id, user_id, visit_date, rating, review) values
  ('e0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a',
   '11111111-1111-4111-8111-111111111111', current_date - 10, 4.5, '班尼迪克蛋很好吃'),
  ('e0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a',
   '33333333-3333-4333-8333-333333333333', current_date - 10, 3.5, '有點排隊'),
  ('e0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-00000000000a',
   '33333333-3333-4333-8333-333333333333', current_date - 3, 5.0, '牛舌必點')
on conflict (id) do nothing;

-- 標籤 ───────────────────────────────────────────────────────────────
insert into public.tags (id, workspace_id, name, color) values
  ('f0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', '約會', '#c47d5e'),
  ('f0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a', '聚餐', '#5b8a86'),
  ('f0000000-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-00000000000b', '長輩友善', '#d4a35a')
on conflict (id) do nothing;

insert into public.restaurant_tags (restaurant_id, tag_id, workspace_id) values
  ('c0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a'),
  ('c0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a')
on conflict do nothing;

-- 邀請碼 ─────────────────────────────────────────────────────────────
insert into public.workspace_invitations (workspace_id, invite_code, created_by, expires_at, max_uses) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'TASTYCREW2', '11111111-1111-4111-8111-111111111111', now() + interval '7 days', 5)
on conflict (invite_code) do nothing;
