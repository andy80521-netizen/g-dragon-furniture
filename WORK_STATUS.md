# WORK_STATUS

開工前先讀這裡。規則見 `CLAUDE.md`。

- 狀態：空閒

## 最新版

- **待測試**：任務 010 台北店黑金夜景內裝在分支 `hu/taipei-interior`，commit `462d68e2102d2549b61aee4d53d93138a5418ac2`，PR 未合併。要改賣場外觀的新修改請先跟 Hu 說，並從這個分支開始
- 分支：`main`（任務 005～009 已全部合併，PR #5、#6 於 2026-12-25 由 Hu 同意合併；新修改請從 `main` 開新分支）
- **上線中**：Hu 已同意用 commit `5c35e0baa5e2a070d9f562a43ec072cf3a5ce7a0` 覆蓋正式版（程式與 `main` 相同），步驟見 `MUSE_HANDOFF.md` 的「上線任務：用任務 009 覆蓋正式版」（不是任務 010）。執行結果寫回之前，請先不要改程式
- 正式版：上線完成前仍是任務 004，commit `f3685a7e450eb995b29e59f30a538d1de0bf5e5f`
- 舊分支 `claude/gameplay-overhaul`、`hu/staff-uniform`、`hu/real-service` 不再使用
- 新增會動或會換圖的賣場物件時，要加進 `scene.ts` 結尾 `batchStatic` 的「會動」清單，否則會被合併而不動

## 登記範例

- 狀態：修改中
- 修改者：Sunny 的 Claude
- 分支：`sunny/new-sofa`
- 工作內容：新增兩款沙發
- 開始時間：2026-12-24 14:00（雪梨）
