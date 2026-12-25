# WORK_STATUS

開工前先讀這裡。規則見 `CLAUDE.md`。

- 狀態：空閒

## 最新版

- 分支：`main`（任務 005＋006＋007 已由 PR #4 合併；新修改請從 `main` 開新分支）
- 正式版：任務 004，commit `f3685a7e450eb995b29e59f30a538d1de0bf5e5f`（Hu 告知已上線）。`main` 比正式版新，任務 005～007 尚未上線
- 舊分支 `claude/gameplay-overhaul` 不再使用
- 待 Muse 驗證、待 Hu 決定合併：`hu/staff-uniform`（任務 008 店員模型、走路與工作動作、賣場零件合併，https://github.com/andy80521-netizen/g-dragon-furniture/pull/5）。會改到 `scene.ts` 的店員、客人被服務的段落與畫質調整，請先不要改這幾處。新增會動或會換圖的賣場物件時，要加進 `scene.ts` 結尾 `batchStatic` 的「會動」清單，否則會被合併而不動

- **上線中**：Hu 已同意用 commit `5c35e0baa5e2a070d9f562a43ec072cf3a5ce7a0` 覆蓋正式版，步驟見 `MUSE_HANDOFF.md` 最上方。執行結果寫回之前，請先不要改程式。
- 待 Hu 決定合併：`hu/real-service`（任務 009 客人由店員實際處理、其他分店同一套標準，PR #6，接在任務 008 之後，目前最新的程式在這裡）。會改到 `scene.ts` 客人與店員流程、`gameplay.ts` 結帳與接待能力、`App.tsx` 瓶頸提示與輪休規則

## 登記範例

- 狀態：修改中
- 修改者：Sunny 的 Claude
- 分支：`sunny/new-sofa`
- 工作內容：新增兩款沙發
- 開始時間：2026-12-24 14:00（雪梨）
