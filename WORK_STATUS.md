# WORK_STATUS

開工前先讀這裡。規則見 `CLAUDE.md`。

- 狀態：空閒

## 最新版

- 分支：`main`（任務 005～011 已全部合併，PR #8 於 2026-12-25 由 Hu 同意合併；新修改請從 `main` 開新分支）
- **上線中**：Hu 已同意用 commit `ff97e465a59e0c4f6fbff94805307ed3ee928d56` 覆蓋正式版（遊戲程式與 `main` 相同），步驟見 `MUSE_HANDOFF.md` 的「上線任務：用任務 011 覆蓋正式版」。先前任務 009、010 的上線安排都已取消。執行結果寫回之前，請先不要改程式
- 正式版：以 `MUSE_HANDOFF.md` 的執行結果為準（寫回之前，不確定是任務 004 還是 010）
- 舊分支 `claude/gameplay-overhaul`、`hu/staff-uniform`、`hu/real-service`、`hu/taipei-interior`、`hu/crash-fix` 不再使用
- 新增會動或會換圖的賣場物件時，要加進 `scene.ts` 結尾 `batchStatic` 的「會動」清單，否則會被合併而不動

## 登記範例

- 狀態：修改中
- 修改者：Sunny 的 Claude
- 分支：`sunny/new-sofa`
- 工作內容：新增兩款沙發
- 開始時間：2026-12-24 14:00（雪梨）
