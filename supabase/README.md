# FoodPin 資料庫

## 檔案

| 檔案 | 說明 |
| --- | --- |
| `migrations/20261210000100_schema.sql` | 資料表、外鍵、Index、Unique、Check、Trigger |
| `migrations/20261210000200_security.sql` | Helper Functions、RLS Policy、欄位權限、RPC |
| `migrations/20261210000300_storage.sql` | Storage Bucket 與 Policy |
| `seed.sql` | 測試帳號與示範資料（**只能用在開發環境**） |
| `tests/` | 本機 RLS 測試（模擬 Supabase 環境，不會連線到 Supabase） |

## 套用到 Supabase 專案

### 方法一：SQL Editor（最簡單）

1. 在 Supabase Dashboard 建立專案（Region 建議選 Tokyo 或 Singapore）。
2. 左側選單 **SQL Editor → New query**。
3. 依序貼上三個 migration 檔案的全部內容，各按一次 **Run**：
   1. `20261210000100_schema.sql`
   2. `20261210000200_security.sql`
   3. `20261210000300_storage.sql`
4. （選用）開發用專案可以再執行 `seed.sql`，建立四個測試帳號。**正式專案不要執行。**

### 方法二：Supabase CLI

```bash
pnpm dlx supabase login
pnpm dlx supabase init            # 只需第一次
pnpm dlx supabase link --project-ref <你的 project ref>
pnpm dlx supabase db push         # 套用 migrations
pnpm db:types                     # 由實際資料庫重新產生 types/database.ts
```

## 資料表

```
auth.users ──1:1── profiles
                      │
workspaces ──< workspace_members >── profiles
    │
    ├──< workspace_invitations
    ├──< tags ──┐
    └──< restaurants ──< restaurant_tags
              │
              └──< restaurant_visits >── profiles
```

- **餐廳共享、評分獨立**：`restaurants` 是空間共用的資料；每個人的評分、心得、照片存在 `restaurant_visits`，同一間餐廳可以有多筆、不同人互不覆蓋。
- **複合外鍵**：`restaurant_visits`、`restaurant_tags` 以 `(restaurant_id, workspace_id)` 參照餐廳，資料庫層級保證不會關聯到其他空間的餐廳或標籤。
- **重複收藏**：同一空間內，同一支影片／貼文（IG Reels、IG 貼文、YouTube Shorts，以平台與內容代碼判斷，忽略 `?igsh=`、`?si=` 等參數）只能收藏一次。
- **文字正規化**：儲存時自動去除空白、空字串轉為 null、「臺」統一為「台」。
- **圖片**：欄位存 Storage 路徑（`*_path`），前端以 signed URL 顯示。

## 權限總表

| 動作 | Owner | Admin | Member | 非成員 / 未登入 |
| --- | :-: | :-: | :-: | :-: |
| 查看空間、餐廳、成員、標籤 | ✓ | ✓ | ✓ | ✗ |
| 修改空間名稱、封面、刪除空間 | ✓ | ✗ | ✗ | ✗ |
| 變更角色、移除成員 | ✓ | ✗ | ✗ | ✗ |
| 建立、停用邀請 | ✓ | ✓ | ✗ | ✗ |
| 新增、編輯餐廳 | ✓ | ✓ | ✓ | ✗ |
| 刪除餐廳 | ✓ | ✓ | ✗ | ✗ |
| 新增、修改、刪除標籤 | ✓ | ✓ | ✗ | ✗ |
| 替餐廳加上／移除標籤 | ✓ | ✓ | ✓ | ✗ |
| 查看所有成員的用餐紀錄 | ✓ | ✓ | ✓ | ✗ |
| 新增用餐紀錄 | 自己 | 自己 | 自己 | ✗ |
| 修改、刪除用餐紀錄 | 只有建立者 | 只有建立者 | 只有建立者 | ✗ |
| 離開空間 | ✓（需另有擁有者） | ✓ | ✓ | — |

其他規則：

- 空間至少要有一位擁有者；最後一位擁有者不能離開或降級自己。
- 加入空間只能透過 `accept_invitation`，不能直接寫入 `workspace_members`。
- 邀請碼由資料庫產生（10 碼，不含 0/O/1/I），有效期限最多 30 天，可限制使用次數。
- 非成員或未登入者，修改網址或直接呼叫 API 都讀不到私人資料。

## RPC

| 函式 | 說明 |
| --- | --- |
| `create_workspace(p_name, p_description)` | 建立空間，建立者自動成為擁有者；回傳空間 ID |
| `preview_invitation(p_code)` | 預覽邀請，只在有效時回傳空間名稱與成員數 |
| `accept_invitation(p_code)` | 使用邀請碼加入，回傳 `joined / already_member / not_found / inactive / expired / exhausted / full` |

`accept_invitation` 以 `SELECT … FOR UPDATE` 鎖定邀請與空間，多人同時使用也不會超過次數或人數上限。

## 安全設計

- 所有 public 資料表啟用 RLS；`anon` 角色沒有任何資料表權限。
- 跨表權限判斷透過 `private` schema 的 `SECURITY DEFINER` helper（例如 `private.is_workspace_member`），避免 policy 互相查詢造成遞迴。`private` 不在 Supabase API 的公開 schema 中，外部無法直接呼叫。
- 所有 `SECURITY DEFINER` function 都固定 `search_path = ''`，物件一律寫完整 schema 名稱，並撤銷 `PUBLIC` 的執行權限。
- 以**欄位層級權限**限制可寫入的欄位：例如不能修改餐廳的 `workspace_id`、不能指定 `created_by` 或用餐紀錄的 `user_id`、成員資料只能修改 `role`。
- Storage bucket 為私有；路徑第一層必須是使用者所屬的空間 ID，猜到路徑也無法讀取。

## 本機測試

需要本機安裝 PostgreSQL（`initdb`、`pg_ctl`、`psql`）：

```bash
pnpm db:test
```

測試會建立暫時性資料庫、模擬 Supabase 的 `auth` 與 `storage`、套用 migration 與測試資料，執行完自動刪除。內容包含：

- **123 項 RLS 測試**：各角色權限、跨空間隔離、修改網址、欄位權限、資料驗證、Storage、邀請碼各種狀態、擁有者交接與刪除空間。
- **並發測試**：兩個連線同時使用只能用一次的邀請碼、不同邀請碼同時加入已接近人數上限的空間。

## 測試帳號（seed.sql）

密碼皆為 `foodpin-test-123`。

| Email | 角色 |
| --- | --- |
| alice@foodpin.test | 「大學朋友美食團」擁有者 |
| bob@foodpin.test | 「大學朋友美食團」管理員 |
| carol@foodpin.test | 「大學朋友美食團」成員 |
| dave@foodpin.test | 「家庭聚餐收藏」擁有者 |

示範邀請碼：`TASTYCREW2`（加入「大學朋友美食團」，可用 5 次）。
