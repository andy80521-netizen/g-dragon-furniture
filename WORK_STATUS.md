# WORK_STATUS

開工前先讀這裡。規則見 `CLAUDE.md`。

- 狀態：修改中
- 修改者：Hu 的 Claude
- 分支：`hu/taipei-interior`
- 工作內容：任務 010 台北店黑金夜景內裝、黑金圓形按鈕（跑步、背包、隱藏介面）。不碰存檔、收入與擺設位置
- 開始時間：2026-12-25（雪梨）
- 備註：Hu 同意在獨立分支先開工；`main` 的程式不動，不影響正在進行的正式版更新

## 最新版

- 分支：`main`（任務 005～009 已全部合併，PR #5、#6 於 2026-12-25 由 Hu 同意合併；新修改請從 `main` 開新分支）
- **上線中**：Hu 已同意用 commit `5c35e0baa5e2a070d9f562a43ec072cf3a5ce7a0` 覆蓋正式版（程式與 `main` 相同），步驟見 `MUSE_HANDOFF.md` 最上方。執行結果寫回之前，請先不要改程式
- 正式版：上線完成前仍是任務 004，commit `f3685a7e450eb995b29e59f30a538d1de0bf5e5f`
- 舊分支 `claude/gameplay-overhaul`、`hu/staff-uniform`、`hu/real-service` 不再使用
- 新增會動或會換圖的賣場物件時，要加進 `scene.ts` 結尾 `batchStatic` 的「會動」清單，否則會被合併而不動

## 登記範例

- 狀態：修改中
- 修改者：Sunny 的 Claude
- 分支：`sunny/new-sofa`
- 工作內容：新增兩款沙發
- 開始時間：2026-12-24 14:00（雪梨）
