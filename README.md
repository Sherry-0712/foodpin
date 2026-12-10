# FoodPin

> 一起收藏，約好一起吃。

和朋友共同收藏 Instagram Reels 餐廳、依縣市整理、在地圖上查看並記錄用餐心得的多人協作網站。

## 技術架構

| 類別 | 使用 |
| --- | --- |
| 框架 | Next.js 16（App Router、Turbopack）、React 19、TypeScript（strict） |
| 樣式 | Tailwind CSS v4、shadcn/ui（Radix UI）、Lucide Icons、Noto Sans TC（自架字型） |
| 後端 | Supabase（PostgreSQL、Auth、Storage、RLS） |
| 地圖 | Leaflet + OpenStreetMap（站內地圖）、Google Maps URL（外部導航，不需 API Key） |
| 部署 | Vercel |
| 測試 | Vitest |

## 開發進度

- [x] Phase 1：專案初始化、Layout 與導覽
- [x] Phase 2：資料庫 Migration、RLS、Helper Functions
- [x] Phase 3：登入與 Workspace、邀請、成員與角色
- [x] Phase 4：餐廳管理、搜尋、篩選、詳細頁
- [x] Phase 5：地圖
- [x] Phase 6：用餐紀錄
- [x] Phase 7：測試與部署

## 本機開發

需要 Node.js 20 以上與 pnpm。

```bash
pnpm install
cp .env.example .env.local   # 填入 Supabase 設定（見下方）
pnpm dev                     # http://localhost:3000
```

尚未填入 Supabase 環境變數時，網站會進入**預覽模式**：可以瀏覽 `/w/preview` 下的版面，但不會讀寫任何資料。

### 常用指令

| 指令 | 說明 |
| --- | --- |
| `pnpm dev` | 開發伺服器 |
| `pnpm build` | 正式環境建置 |
| `pnpm typecheck` | TypeScript 型別檢查 |
| `pnpm lint` | ESLint |
| `pnpm test` | 單元測試 |
| `pnpm db:test` | 在本機暫時性 PostgreSQL 執行 RLS 與並發測試 |
| `pnpm db:types` | 由已連結的 Supabase 專案重新產生資料庫型別（需要 Supabase CLI） |

## 環境變數

| 名稱 | 必填 | 說明 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ✓ | Supabase 專案網址 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✓ | Publishable key（舊專案可改用 `NEXT_PUBLIC_SUPABASE_ANON_KEY`） |
| `NEXT_PUBLIC_SITE_URL` | ✓ | 網站網址，用於驗證信與邀請連結 |

> ⚠️ **Service Role Key 不可加上 `NEXT_PUBLIC_` 前綴，也不可設定到 Vercel。** 網站本身完全不使用 Service Role Key，所有權限都由資料庫 RLS 控制。

`NEXT_PUBLIC_*` 變數會在建置時寫入程式碼，修改後需要重新部署才會生效。

## 專案結構

```
app/
├─ (auth)/              登入、註冊、忘記密碼、重設密碼
├─ auth/callback/       Supabase Email 驗證回呼
├─ invite/[code]/       邀請連結落地頁
├─ (app)/               需要登入
│  ├─ workspaces/       我的收藏空間
│  ├─ account/          個人資料
│  └─ w/[workspaceId]/  空間內頁面（Dashboard、收藏、地區、地圖、吃過紀錄、成員、設定）
components/
├─ ui/                  shadcn/ui 元件
├─ layout/              Sidebar、底部導覽、Workspace 切換
├─ common/              共用元件（空狀態、頁首…）
└─ auth/                登入相關元件
lib/
├─ supabase/            Server / Browser / Proxy client
├─ maps/                地圖服務抽象層（圖磚來源、Google Maps 導航連結）
├─ constants/           導覽、縣市、餐廳狀態、角色
├─ workspace/           Workspace 外框資料
├─ env.ts               環境變數
└─ routes.ts            路由與安全導向
supabase/
├─ migrations/           資料表、RLS、Storage（依檔名順序套用）
├─ seed.sql              開發用測試資料
└─ tests/                RLS 與並發測試
types/database.ts       資料庫型別
proxy.ts                Session 刷新與登入檢查（Next.js 16 的 Middleware）
tests/unit/             單元測試
```

## 資料庫

資料表設計、權限總表與套用方式請見 [supabase/README.md](supabase/README.md)。

## 設計原則

- **權限在資料庫**：所有權限都由 Supabase RLS 驗證，前端隱藏按鈕只是體驗優化。
- **Workspace 放在網址**：`/w/[workspaceId]/...`，每次請求都在伺服器端確認成員身份。
- **餐廳共享、評分獨立**：餐廳資料由成員共同維護；評分與心得記在各自的用餐紀錄。
- **地圖與列表同一資料來源**：篩選條件放在網址參數，兩邊永遠同步。
- **地圖服務可替換**：`lib/maps/config.ts` 切換圖磚來源與導航服務。
- **不擷取影片內容**：IG Reels、IG 貼文、YouTube Shorts 只儲存並驗證連結。

## 部署

### 1. Supabase

1. 建立專案（Region 建議 Northeast Asia (Tokyo)）。
2. SQL Editor 依序執行 `supabase/migrations/` 下的所有檔案（依檔名順序）。
3. （選用）開發用專案可執行 `supabase/seed.sql` 建立測試帳號；正式開放前執行 `supabase/cleanup-test-data.sql` 清除。
4. **Authentication → URL Configuration**
   - Site URL：`https://<你的網域>`
   - Redirect URLs：`https://<你的網域>/**`（Vercel Preview 可另外加 `https://*-<帳號>.vercel.app/**`）

### 2. Vercel

1. **Add New → Project → Import Git Repository**，選擇此 repo，Framework 自動偵測為 Next.js。
2. **Environment Variables**：`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`、`NEXT_PUBLIC_SITE_URL`。
3. Deploy。`vercel.json` 已將伺服器函式設定在東京（`hnd1`），與 Supabase 同區，延遲最低。
4. 修改環境變數後需要 **Redeploy** 才會生效。

### 正式環境注意事項

- **Email 寄送量**：Supabase 內建的寄信服務每小時只能寄少量信件，只適合少數朋友使用。人數變多時，可在 Authentication → Emails 設定自訂 SMTP（例如 Resend 免費方案）。
- **地圖圖磚**：OpenStreetMap 官方圖磚適合小量使用；流量變大時可在 `lib/maps/config.ts` 改用其他圖磚服務。
- **免費方案限制**：Supabase 免費專案一週沒有使用會暫停，回到 Dashboard 按 Restore 即可恢復。Storage 免費額度 1 GB，圖片已在上傳前壓縮。
