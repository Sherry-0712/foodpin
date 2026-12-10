-- ═══════════════════════════════════════════════════════════════════
-- 清除 seed.sql 建立的測試帳號與示範資料（正式開放給朋友使用前執行）
--
-- 只會刪除：
--   * Email 結尾為 @foodpin.test 的 4 個測試帳號（alice、bob、carol、dave）
--   * 兩個示範空間「大學朋友美食團」「家庭聚餐收藏」與其中所有資料
-- 你自己註冊的帳號與建立的空間不受影響。可以重複執行。
-- ═══════════════════════════════════════════════════════════════════

-- 1. 示範空間（餐廳、用餐紀錄、標籤、邀請、成員會一併刪除）
delete from public.workspaces
where id in ('aaaaaaaa-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-00000000000b');

-- 2. 測試帳號（profiles 會一併刪除）
delete from auth.users where email like '%@foodpin.test';

-- 3. 檢查：兩個數字都應該是 0
select
  (select count(*) from auth.users where email like '%@foodpin.test') as remaining_test_users,
  (select count(*) from public.workspaces
     where id in ('aaaaaaaa-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-00000000000b')) as remaining_demo_workspaces;
