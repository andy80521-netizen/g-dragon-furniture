# WORK_STATUS

開工前先讀這裡。規則見 `CLAUDE.md`。

- 狀態：修改中
- 修改者：Hu 的 Claude
- 分支：`hu/crash-fix`
- 工作內容：任務 011 修正從台北切到其他分店時閃退（記憶體）、網頁翻譯造成空白頁、出錯時顯示重新載入。不碰存檔、收入與外觀
- 開始時間：2026-12-25（雪梨）

## 最新版

- 分支：`main`（任務 005～010 已全部合併，PR #7 於 2026-12-25 由 Hu 同意合併；新修改請從 `main` 開新分支）
- **上線中**：Hu 已同意用 commit `462d68e2102d2549b61aee4d53d93138a5418ac2` 覆蓋正式版（遊戲程式與 `main` 相同），步驟見 `MUSE_HANDOFF.md` 的「上線任務：用任務 010 覆蓋正式版」。原本用任務 009 上線的安排已取消。執行結果寫回之前，請先不要改程式
- 正式版：上線完成前以 `MUSE_HANDOFF.md` 的執行結果為準（最後已知是任務 004，commit `f3685a7e450eb995b29e59f30a538d1de0bf5e5f`）
- 舊分支 `claude/gameplay-overhaul`、`hu/staff-uniform`、`hu/real-service`、`hu/taipei-interior` 不再使用
- 新增會動或會換圖的賣場物件時，要加進 `scene.ts` 結尾 `batchStatic` 的「會動」清單，否則會被合併而不動

## 登記範例

- 狀態：修改中
- 修改者：Sunny 的 Claude
- 分支：`sunny/new-sofa`
- 工作內容：新增兩款沙發
- 開始時間：2026-12-24 14:00（雪梨）
