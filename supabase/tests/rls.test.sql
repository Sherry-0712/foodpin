-- ═══════════════════════════════════════════════════════════════════
-- FoodPin RLS 權限測試
-- 執行：pnpm db:test（會在本機暫時性資料庫跑完後自動清除）
--
-- 測試資料（supabase/seed.sql）：
--   空間 A「大學朋友美食團」 aaaaaaaa-…-00a：alice=owner、bob=admin、carol=member
--   空間 B「家庭聚餐收藏」   bbbbbbbb-…-00b：dave=owner
-- 全部測試在同一個交易內執行，最後 rollback。
-- ═══════════════════════════════════════════════════════════════════
\set QUIET on
\o /dev/null
set client_min_messages = notice;
begin;

\echo
\echo '── 結構與安全設定 ──'
select tests.is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, '所有 public 資料表都啟用 RLS');

select tests.is(
  (select count(*)::int
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  0, '所有 SECURITY DEFINER function 都固定 search_path');

select tests.is(
  (select count(*)::int
   from information_schema.role_table_grants
   where grantee = 'anon' and table_schema = 'public'),
  0, 'anon（未登入）沒有任何 public 資料表權限');

select tests.is(
  has_function_privilege('anon', 'public.accept_invitation(text)', 'execute')
  or has_function_privilege('anon', 'public.create_workspace(text,text)', 'execute')
  or has_function_privilege('anon', 'public.preview_invitation(text)', 'execute'),
  false, 'anon 不能呼叫任何 RPC');

select tests.is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute')),
  0, 'anon 不能執行任何 private helper');

select tests.is(
  (select bool_and(not public) from storage.buckets where id in ('workspace-media', 'avatars')),
  true, 'Storage bucket 皆為私有');

select tests.is(
  (select count(*)::int from pg_publication_tables where pubname = 'supabase_realtime'
     and tablename in ('restaurants', 'restaurant_tags', 'restaurant_visits')),
  3, 'Realtime 已啟用餐廳、標籤、用餐紀錄');

\echo
\echo '── 註冊自動建立 profile ──'
insert into auth.users (id, email, raw_user_meta_data)
values ('55555555-5555-4555-8555-555555555555', 'erin@foodpin.test', '{"display_name":"  Erin  "}'),
       ('66666666-6666-4666-8666-666666666666', 'frank.wang@foodpin.test', '{}');
select tests.is((select display_name from public.profiles where id = '55555555-5555-4555-8555-555555555555'),
  'Erin', '使用註冊時填寫的顯示名稱（去除空白）');
select tests.is((select display_name from public.profiles where id = '66666666-6666-4666-8666-666666666666'),
  'frank.wang', '沒有填顯示名稱時使用 Email 前綴');

\echo
\echo '── 未登入（anon）──'
select tests.login_anon();
select tests.throws('select * from public.restaurants', '未登入不能讀取餐廳', '42501');
select tests.throws('select * from public.workspaces', '未登入不能讀取空間', '42501');
select tests.throws('select * from public.profiles', '未登入不能讀取 profiles', '42501');
select tests.throws($$select * from public.accept_invitation('TASTYCREW2')$$, '未登入不能使用邀請碼', '42501');
select tests.is((select count(*)::int from storage.objects), 0, '未登入看不到任何 Storage 檔案');

\echo
\echo '── 外部使用者 dave（只在空間 B）──'
reset role; select tests.login_as('dave@foodpin.test');
select tests.is((select count(*)::int from public.workspaces), 1, 'dave 只看得到自己的空間');
select tests.is((select count(*)::int from public.workspaces where id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'dave 直接指定空間 A 的 ID 也查不到（修改網址無效）');
select tests.is((select count(*)::int from public.restaurants where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'dave 讀不到空間 A 的餐廳');
select tests.is((select count(*)::int from public.restaurants where id = 'c0000000-0000-4000-8000-000000000001'), 0,
  'dave 用餐廳 ID 也讀不到空間 A 的餐廳');
select tests.is((select count(*)::int from public.restaurant_visits where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'dave 讀不到空間 A 的用餐紀錄');
select tests.is((select count(*)::int from public.workspace_members where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'dave 讀不到空間 A 的成員');
select tests.is((select count(*)::int from public.tags where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'dave 讀不到空間 A 的標籤');
select tests.is((select count(*)::int from public.workspace_invitations where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'dave 讀不到空間 A 的邀請碼');
select tests.is((select count(*)::int from public.profiles), 1, 'dave 只看得到自己的 profile');
select tests.is(tests.affected($$update public.restaurants set name = 'hacked' where id = 'c0000000-0000-4000-8000-000000000001'$$), 0,
  'dave 不能修改空間 A 的餐廳');
select tests.is(tests.affected($$delete from public.restaurants where id = 'c0000000-0000-4000-8000-000000000001'$$), 0,
  'dave 不能刪除空間 A 的餐廳');
select tests.throws($$insert into public.restaurants (workspace_id, name) values ('aaaaaaaa-0000-4000-8000-00000000000a', '偷塞的餐廳')$$,
  'dave 不能新增餐廳到空間 A', '42501');
select tests.throws($$insert into public.workspace_members (workspace_id, user_id, role) values ('aaaaaaaa-0000-4000-8000-00000000000a', auth.uid(), 'owner')$$,
  'dave 不能直接把自己加進空間 A', '42501');
select tests.is(tests.affected($$update public.workspace_invitations set is_active = false where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$), 0,
  'dave 不能停用空間 A 的邀請');

\echo
\echo '── 擁有者 alice（空間 A）──'
reset role; select tests.login_as('alice@foodpin.test');
select tests.is((select count(*)::int from public.workspaces), 1, 'alice 只看得到空間 A');
select tests.is((select count(*)::int from public.restaurants), 4, 'alice 看得到空間 A 的 4 間餐廳');
select tests.is((select count(*)::int from public.workspace_members), 3, 'alice 看得到空間 A 的 3 位成員');
select tests.is((select count(*)::int from public.profiles), 3, 'alice 看得到同空間成員的 profile（不含 dave）');
select tests.is((select count(*)::int from public.restaurant_visits), 3, 'alice 看得到所有成員的用餐紀錄');
select tests.is((select count(*)::int from public.workspace_invitations), 1, 'alice 看得到空間 A 的邀請碼');
select tests.is((select city from public.restaurants where id = 'c0000000-0000-4000-8000-000000000002'), '台北市',
  '「臺北市」自動統一為「台北市」');
select tests.is(tests.affected($$update public.workspaces set name = '大學朋友美食團 ✨' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$), 1,
  '擁有者可以修改空間名稱');
select tests.is(tests.affected($$update public.workspaces set cover_preset = 'picnic' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$), 1,
  '擁有者可以選預設封面');
select tests.throws($$update public.workspaces set cover_preset = 'nope' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$,
  '不接受未定義的預設封面', '23514');
select tests.is(tests.affected($$update public.workspace_members set role = 'admin' where user_id = '33333333-3333-4333-8333-333333333333'$$), 1,
  '擁有者可以變更成員角色');
select tests.is(tests.affected($$update public.workspace_members set role = 'member' where user_id = '33333333-3333-4333-8333-333333333333'$$), 1,
  '擁有者可以把角色改回來');
select tests.throws($$update public.workspace_members set user_id = '44444444-4444-4444-8444-444444444444' where user_id = '33333333-3333-4333-8333-333333333333'$$,
  '成員資料只能改角色，不能改 user_id', '42501');
select tests.throws($$delete from public.workspace_members where user_id = auth.uid()$$,
  '唯一的擁有者不能離開空間', 'P0001', 'last_owner_required');
select tests.throws($$update public.workspace_members set role = 'admin' where user_id = auth.uid()$$,
  '唯一的擁有者不能把自己降級', 'P0001', 'last_owner_required');
select tests.throws($$insert into public.workspaces (name) values ('直接新增')$$,
  '不能直接 insert workspaces（必須用 create_workspace）', '42501');

\echo
\echo '── 管理員 bob（空間 A）──'
reset role; select tests.login_as('bob@foodpin.test');
select tests.lives($$insert into public.restaurants (workspace_id, name, city) values ('aaaaaaaa-0000-4000-8000-00000000000a', ' 拉麵研究所 ', '台北市')$$,
  '管理員可以新增餐廳');
select tests.is((select created_by from public.restaurants where name = '拉麵研究所'),
  '22222222-2222-4222-8222-222222222222'::uuid, '新增者自動帶入目前登入使用者');
select tests.is((select count(*)::int from public.restaurants where name = '拉麵研究所'), 1,
  '餐廳名稱自動去除前後空白');
select tests.throws($$insert into public.restaurants (workspace_id, name, created_by) values ('aaaaaaaa-0000-4000-8000-00000000000a', '冒名', '11111111-1111-4111-8111-111111111111')$$,
  '不能冒用他人身份新增餐廳（created_by 不可指定）', '42501');
select tests.is(tests.affected($$update public.workspaces set name = 'bob 改的' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$), 0,
  '管理員不能修改空間名稱（僅擁有者）');
select tests.is(tests.affected($$update public.workspaces set cover_preset = 'cafe' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$), 0,
  '管理員不能更換空間封面（僅擁有者）');
select tests.is(tests.affected($$update public.workspace_members set role = 'admin' where user_id = '33333333-3333-4333-8333-333333333333'$$), 0,
  '管理員不能變更角色');
select tests.is(tests.affected($$delete from public.workspace_members where user_id = '33333333-3333-4333-8333-333333333333'$$), 0,
  '管理員不能移除成員');
select tests.lives($$insert into public.workspace_invitations (workspace_id, max_uses) values ('aaaaaaaa-0000-4000-8000-00000000000a', 3)$$,
  '管理員可以建立邀請');
select tests.is((select count(*)::int from public.workspace_invitations
                 where created_by = auth.uid() and invite_code ~ '^[A-HJ-NP-Z2-9]{10}$'), 1,
  '邀請碼由資料庫自動產生（10 碼、無易混淆字元）');
select tests.throws($$insert into public.workspace_invitations (workspace_id, invite_code) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'MYCODE1234')$$,
  '不能自訂邀請碼', '42501');
select tests.throws($$insert into public.workspace_invitations (workspace_id, expires_at) values ('aaaaaaaa-0000-4000-8000-00000000000a', now() + interval '90 days')$$,
  '邀請有效期限不能超過 30 天', '23514');
select tests.lives($$insert into public.tags (workspace_id, name) values ('aaaaaaaa-0000-4000-8000-00000000000a', '宵夜')$$,
  '管理員可以新增標籤');
select tests.throws($$insert into public.tags (workspace_id, name) values ('aaaaaaaa-0000-4000-8000-00000000000a', ' 宵夜 ')$$,
  '同空間標籤名稱不可重複', '23505');
select tests.is(tests.affected($$delete from public.restaurants where name = '拉麵研究所'$$), 1,
  '管理員可以刪除餐廳');

\echo
\echo '── 同時編輯（樂觀鎖）──'
-- 模擬兩人同時打開編輯頁：都拿到同一個 updated_at
select set_config('test.v1', (select updated_at::text from public.restaurants where id = 'c0000000-0000-4000-8000-000000000003'), true);
select tests.is(tests.affected(format($$update public.restaurants set shared_notes = 'bob 先存' where id = 'c0000000-0000-4000-8000-000000000003' and updated_at = %L$$, current_setting('test.v1'))), 1,
  '第一個人儲存成功');
select tests.is(tests.affected(format($$update public.restaurants set shared_notes = '後存的人' where id = 'c0000000-0000-4000-8000-000000000003' and updated_at = %L$$, current_setting('test.v1'))), 0,
  '第二個人用舊版本儲存會失敗（不會覆蓋）');
select tests.is((select shared_notes from public.restaurants where id = 'c0000000-0000-4000-8000-000000000003'), 'bob 先存',
  '保留第一個人的內容');

\echo
\echo '── 一般成員 carol（空間 A）──'
reset role; select tests.login_as('carol@foodpin.test');
select tests.lives($$insert into public.restaurants (workspace_id, name, source_url) values ('aaaaaaaa-0000-4000-8000-00000000000a', '甜點小店', 'https://www.instagram.com/reel/NEWreel123/?igsh=abc')$$,
  '成員可以新增餐廳');
select tests.is((select source_platform || ':' || source_key from public.restaurants where name = '甜點小店'), 'instagram:NEWreel123',
  '自動辨識平台與 Reels 代碼');
select tests.is((select source_platform || ':' || source_key from public.restaurants where id = 'c0000000-0000-4000-8000-000000000004'), 'youtube:TESTyt0004',
  '自動辨識 YouTube Shorts 代碼');
select tests.lives($$insert into public.restaurants (workspace_id, name, source_url) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'YT 影片', 'https://youtu.be/AbCdEf12345?si=x')$$,
  '可以收藏 youtu.be 連結');
select tests.throws($$insert into public.restaurants (workspace_id, name, source_url) values ('aaaaaaaa-0000-4000-8000-00000000000a', '重複 Shorts', 'https://www.youtube.com/shorts/TESTyt0004')$$,
  '同空間重複收藏同一支 Shorts 會被擋下', '23505');
select tests.lives($$insert into public.restaurants (workspace_id, name, source_url) values ('aaaaaaaa-0000-4000-8000-00000000000a', '代碼相同但不同平台', 'https://www.instagram.com/reel/TESTyt0004/')$$,
  '不同平台的相同代碼不算重複');
select tests.lives($$insert into public.restaurants (workspace_id, name, kind, cuisine_type, budget_min, budget_max, visit_duration, opening_hours) values ('aaaaaaaa-0000-4000-8000-00000000000a', '  象山步道 ', 'attraction', '步道', 0, 0, ' 1–2 小時 ', '全天開放')$$,
  '成員可以新增景點');
select tests.is((select kind || '|' || name || '|' || visit_duration from public.restaurants where name = '象山步道'), 'attraction|象山步道|1–2 小時',
  '景點欄位會被正規化並保存');
select tests.is((select kind from public.restaurants where name = '甜點小店'), 'restaurant',
  '沒有指定種類時預設為餐廳');
select tests.throws($$insert into public.restaurants (workspace_id, name, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', '奇怪種類', 'hotel')$$,
  '不允許未定義的種類', '23514');
select tests.is(tests.affected($$update public.restaurants set kind = 'restaurant' where name = '象山步道'$$), 1,
  '成員可以修改種類');
select tests.throws($$insert into public.restaurants (workspace_id, name, kind) values ('bbbbbbbb-0000-4000-8000-00000000000b', '塞景點到 B', 'attraction')$$,
  '不能在沒加入的空間新增景點', '42501');
select tests.is(tests.affected($$update public.restaurants set shared_notes = '週一公休' where id = 'c0000000-0000-4000-8000-000000000001'$$), 1,
  '成員可以編輯其他人新增的餐廳（共享資料）');
select tests.is(tests.affected($$delete from public.restaurants where id = 'c0000000-0000-4000-8000-000000000001'$$), 0,
  '成員不能刪除餐廳');
select tests.throws($$update public.restaurants set workspace_id = 'bbbbbbbb-0000-4000-8000-00000000000b' where id = 'c0000000-0000-4000-8000-000000000001'$$,
  '不能把餐廳搬到其他空間', '42501');
select tests.throws($$insert into public.restaurants (workspace_id, name) values ('bbbbbbbb-0000-4000-8000-00000000000b', '塞到 B')$$,
  '成員不能新增餐廳到沒加入的空間', '42501');
select tests.throws($$insert into public.restaurants (workspace_id, name, source_url) values ('aaaaaaaa-0000-4000-8000-00000000000a', '重複', 'https://instagram.com/reels/TESTabc001')$$,
  '同空間重複收藏同一則 Reels 會被擋下', '23505');
select tests.throws($$insert into public.restaurants (workspace_id, name, source_url) values ('aaaaaaaa-0000-4000-8000-00000000000a', '假網址', 'https://evil.com/shorts/abcdefgh')$$,
  '連結格式驗證（只接受 Instagram／YouTube）', '23514');
select tests.throws($$insert into public.restaurants (workspace_id, name, latitude) values ('aaaaaaaa-0000-4000-8000-00000000000a', '半套座標', 25.0)$$,
  '經緯度必須成對', '23514');
select tests.throws($$insert into public.restaurants (workspace_id, name, budget_min, budget_max) values ('aaaaaaaa-0000-4000-8000-00000000000a', '預算顛倒', 500, 100)$$,
  '預算上限不能小於下限', '23514');
select tests.is((select count(*)::int from public.workspace_invitations), 0, '成員看不到邀請碼');
select tests.throws($$insert into public.workspace_invitations (workspace_id) values ('aaaaaaaa-0000-4000-8000-00000000000a')$$,
  '成員不能建立邀請', '42501');
select tests.throws($$insert into public.tags (workspace_id, name) values ('aaaaaaaa-0000-4000-8000-00000000000a', '成員標籤')$$,
  '成員不能新增標籤', '42501');
select tests.lives($$insert into public.restaurant_tags (restaurant_id, tag_id, workspace_id) values ('c0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a')$$,
  '成員可以替餐廳加上既有標籤');
select tests.throws($$insert into public.restaurant_tags (restaurant_id, tag_id, workspace_id) values ('c0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-00000000000a')$$,
  '不能套用其他空間的標籤', '23503');
select tests.lives($$insert into public.restaurant_visits (restaurant_id, workspace_id, rating, review) values ('c0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 4.0, 'carol-test')$$,
  '成員可以新增自己的用餐紀錄');
select tests.is((select user_id from public.restaurant_visits where review = 'carol-test'),
  '33333333-3333-4333-8333-333333333333'::uuid, '用餐紀錄自動帶入本人');
select tests.lives($$insert into public.restaurant_visits (restaurant_id, workspace_id, rating) values ('c0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 3.5)$$,
  '同一間餐廳可以有多筆紀錄（不同日期再訪）');
select tests.throws($$insert into public.restaurant_visits (restaurant_id, workspace_id, user_id, rating) values ('c0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', '11111111-1111-4111-8111-111111111111', 1)$$,
  '不能替其他成員新增紀錄', '42501');
select tests.throws($$insert into public.restaurant_visits (restaurant_id, workspace_id, rating) values ('d0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 5)$$,
  '紀錄的餐廳必須屬於同一個空間（複合外鍵）', '23503');
select tests.throws($$update public.restaurant_visits set rating = 5.5 where review like 'carol-test%'$$,
  '評分不能超過 5', '23514');
select tests.throws($$update public.restaurant_visits set rating = 4.3 where review like 'carol-test%'$$,
  '評分以 0.5 為單位', '23514');
select tests.is(tests.affected($$update public.restaurant_visits set review = 'carol-test 更新' where review like 'carol-test%'$$), 1,
  '可以修改自己的紀錄');
select tests.is(tests.affected($$update public.restaurant_visits set rating = 0 where id = 'e0000000-0000-4000-8000-000000000001'$$), 0,
  '不能修改其他成員的紀錄（評分不會被覆蓋）');
select tests.is(tests.affected($$delete from public.restaurant_visits where id = 'e0000000-0000-4000-8000-000000000001'$$), 0,
  '不能刪除其他成員的紀錄');
select tests.is(tests.affected($$update public.workspace_members set role = 'owner' where user_id = auth.uid()$$), 0,
  '成員不能自己升級角色');
select tests.is(tests.affected($$update public.profiles set display_name = 'hacked' where id = '11111111-1111-4111-8111-111111111111'$$), 0,
  '不能修改其他人的 profile');
select tests.is(tests.affected($$update public.profiles set display_name = 'Carol 🍰' where id = auth.uid()$$), 1,
  '可以修改自己的顯示名稱');
select tests.is(tests.affected($$update public.profiles set avatar_preset = 'panda' where id = auth.uid()$$), 1,
  '可以選自己的預設頭像');
select tests.is(tests.affected($$update public.profiles set avatar_preset = 'fox' where id = '11111111-1111-4111-8111-111111111111'$$), 0,
  '不能改別人的頭像');
select tests.throws($$update public.profiles set avatar_preset = 'dragon' where id = auth.uid()$$,
  '不接受未定義的預設頭像', '23514');
select tests.is(tests.affected($$delete from public.restaurant_visits where review like 'carol-test%'$$), 1,
  '可以刪除自己的紀錄');

\echo
\echo '── Storage ──'
select tests.lives($$insert into storage.objects (bucket_id, name) values ('workspace-media', 'aaaaaaaa-0000-4000-8000-00000000000a/restaurants/carol-1.webp')$$,
  '成員可以上傳餐廳照片');
select tests.lives($$insert into storage.objects (bucket_id, name) values ('workspace-media', 'aaaaaaaa-0000-4000-8000-00000000000a/visits/33333333-3333-4333-8333-333333333333/meal.webp')$$,
  '成員可以上傳自己的用餐照片');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('workspace-media', 'aaaaaaaa-0000-4000-8000-00000000000a/visits/11111111-1111-4111-8111-111111111111/fake.webp')$$,
  '不能上傳到其他成員的用餐照片資料夾', '42501');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('workspace-media', 'aaaaaaaa-0000-4000-8000-00000000000a/cover/cover.webp')$$,
  '成員不能更換空間封面', '42501');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('workspace-media', 'bbbbbbbb-0000-4000-8000-00000000000b/restaurants/x.webp')$$,
  '不能上傳到沒加入的空間', '42501');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('workspace-media', 'not-a-uuid/restaurants/x.webp')$$,
  '路徑格式錯誤會被擋下（不會報 UUID 錯誤）', '42501');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('workspace-media', 'aaaaaaaa-0000-4000-8000-00000000000a/other/x.webp')$$,
  '不允許的資料夾會被擋下', '42501');
select tests.lives($$insert into storage.objects (bucket_id, name) values ('avatars', '33333333-3333-4333-8333-333333333333/me.webp')$$,
  '可以上傳自己的頭像');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('avatars', '11111111-1111-4111-8111-111111111111/me.webp')$$,
  '不能上傳到其他人的頭像資料夾', '42501');

reset role; select tests.login_as('alice@foodpin.test');
select tests.is((select count(*)::int from storage.objects where bucket_id = 'workspace-media'), 2,
  '同空間成員看得到空間內的照片');
select tests.is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 1,
  '同空間成員看得到彼此的頭像');
select tests.is(tests.affected($$delete from storage.objects where name like '%/visits/33333333-3333-4333-8333-333333333333/%'$$), 0,
  '擁有者也不能刪除其他成員的用餐照片');
select tests.is(tests.affected($$delete from storage.objects where name like '%/restaurants/carol-1.webp'$$), 1,
  '擁有者可以清理餐廳照片');

reset role; select tests.login_as('dave@foodpin.test');
select tests.is((select count(*)::int from storage.objects), 0,
  '其他空間的人讀不到照片與頭像（猜到路徑也沒用）');

\echo
\echo '── 邀請碼 ──'
select tests.is((select status from public.preview_invitation('NOTEXIST99')), 'not_found', '不存在的邀請碼');
select tests.is((select status from public.preview_invitation(' tastycrew2 ')), 'valid', '邀請碼不分大小寫、自動去除空白');
select tests.is((select workspace_name from public.preview_invitation('TASTYCREW2')), '大學朋友美食團 ✨',
  '預覽只回傳空間名稱');
select tests.is((select count(*)::int from public.restaurants where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  '預覽邀請後仍讀不到空間資料');
select tests.is((select status from public.accept_invitation('TASTYCREW2')), 'joined', 'dave 使用邀請碼加入空間 A');
select tests.is((select role from public.workspace_members where user_id = auth.uid() and workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'),
  'member', '透過邀請加入的角色為 member');
select tests.is((select count(*)::int from public.restaurants where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 8,
  '加入後立即看得到空間 A 的餐廳與景點');
select tests.is((select status from public.accept_invitation('TASTYCREW2')), 'already_member', '已經是成員不能重複加入');

reset role;
select tests.is((select used_count from public.workspace_invitations where invite_code = 'TASTYCREW2'), 1,
  '重複使用不會增加使用次數');

-- 準備各種無效邀請（以 postgres 身份建立）
insert into public.workspace_invitations (workspace_id, invite_code, created_at, expires_at)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'EXPAST2222', now() - interval '8 days', now() - interval '1 day');
insert into public.workspace_invitations (workspace_id, invite_code, is_active)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'STPPED2222', false);
insert into public.workspace_invitations (workspace_id, invite_code, max_uses, used_count)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'USEDUP2222', 1, 1);
insert into public.workspace_invitations (workspace_id, invite_code)
  values ('bbbbbbbb-0000-4000-8000-00000000000b', 'FAMFULL222');
update public.workspaces set max_members = 1 where id = 'bbbbbbbb-0000-4000-8000-00000000000b';

select tests.login_as('erin@foodpin.test');
select tests.is((select status from public.accept_invitation('EXPAST2222')), 'expired', '過期的邀請不能使用');
select tests.is((select status from public.accept_invitation('STPPED2222')), 'inactive', '停用的邀請不能使用');
select tests.is((select status from public.accept_invitation('USEDUP2222')), 'exhausted', '超過使用次數的邀請不能使用');
select tests.is((select status from public.accept_invitation('FAMFULL222')), 'full', '空間人數已滿不能加入');
select tests.is((select workspace_id from public.preview_invitation('EXPAST2222')), null::uuid,
  '無效邀請的預覽不透露空間資訊');
select tests.is((select count(*)::int from public.workspace_members), 0, 'erin 沒有加入任何空間');

\echo
\echo '── 建立空間 ──'
select tests.lives($$select public.create_workspace('Erin 的美食收藏', '自己吃')$$, 'create_workspace 可以建立空間');
select tests.is((select role from public.workspace_members m join public.workspaces w on w.id = m.workspace_id
                 where w.name = 'Erin 的美食收藏' and m.user_id = auth.uid()), 'owner', '建立者自動成為擁有者');
select tests.throws($$select public.create_workspace('   ')$$, '空間名稱不能空白', '23514');

\echo
\echo '── 擁有者交接與刪除空間 ──'
reset role; select tests.login_as('alice@foodpin.test');
select tests.is(tests.affected($$update public.workspace_members set role = 'owner' where user_id = '22222222-2222-4222-8222-222222222222'$$), 1,
  '擁有者可以指定其他擁有者');
select tests.is(tests.affected($$update public.workspace_members set role = 'admin' where user_id = auth.uid()$$), 1,
  '有其他擁有者時，可以把自己降級');
select tests.is(tests.affected($$delete from public.workspaces where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$), 0,
  '降級後不能刪除空間');

reset role; select tests.login_as('carol@foodpin.test');
select tests.is(tests.affected($$delete from public.workspace_members where user_id = auth.uid()$$), 1,
  '成員可以離開空間');
select tests.is((select count(*)::int from public.restaurants), 0, '離開後讀不到空間的餐廳');

reset role; select tests.login_as('bob@foodpin.test');
select tests.is(tests.affected($$delete from public.workspaces where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$), 1,
  '擁有者可以刪除空間');
reset role;
select tests.is((select count(*)::int from public.restaurants where workspace_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  '刪除空間會一併刪除餐廳、紀錄與成員');

\o
\echo
\echo '── 結果 ──'
reset role;
select format('%s 項通過，%s 項失敗', count(*) filter (where ok), count(*) filter (where not ok)) as "測試結果"
from tests.results;
select description as "失敗項目" from tests.results where not ok order by id;

do $$
begin
  if exists (select 1 from tests.results where not ok) then
    raise exception 'RLS 測試有失敗項目';
  end if;
end $$;

rollback;
