# G-Dragon FURNITURE 協作規則

這個遊戲由 Hu 和 Sunny 一起玩，兩人各有一個 Claude 會修改這個 repo。

- **Claude**：所有程式修改都由 Claude 進行，以 GitHub 的 `main` 為準。
- **Muse**：只負責建置與測試，以及在 Hu 同意後把指定 commit 放上正式版。Muse 不修改程式；發現問題時寫進 `MUSE_HANDOFF.md`，由 Claude 修正。

兩個 Claude 看不到彼此的對話，所有共用資訊只以 GitHub 上的內容為準。
請用繁體中文回覆。

## 每次對話的第一步

不論使用者要問什麼，兩邊的 Claude 在每個新對話開始時、以及隔一段時間再回來時，都要先抓取 `main` 最新版，
重讀 `CLAUDE.md`、`WORK_STATUS.md` 和 `MUSE_HANDOFF.md`，不要依賴記憶或之前讀過的內容。
讀完後，用一兩句話告訴使用者：目前誰在改、最新版在哪、有沒有待處理的測試結果。
讀不到時直接說明，不要開始修改。

## 開工前

1. `git fetch`，讀 `main` 分支的 `WORK_STATUS.md`（誰在改、最新版在哪）和 `MUSE_HANDOFF.md`（驗證結果）。
2. `WORK_STATUS.md` 顯示對方「修改中」時，不要修改程式。告訴使用者對方在改什麼，請兩人先講好。
   登記看起來過期時也一樣，先問，不要自行清除。
3. 狀態是「空閒」時，先登記：把 `WORK_STATUS.md` 改成自己的名字、分支、工作內容與時間，提交並推上 `main`。
   推送被拒絕代表對方剛更新過。重新抓取、重讀後再決定，絕對不要強制推送。
4. 登記成功後，從 `WORK_STATUS.md` 寫的「最新版」開新分支：`hu/功能名` 或 `sunny/功能名`。

只閱讀或回答問題時，不需要登記。

## 修改時

- 一次只做一件事，不順手重排、改名或整理無關的程式。
- `client/src/App.tsx` 和 `client/src/game/scene.ts` 都是大檔案，最容易衝突。只改需要的幾行，不要整檔格式化或重寫。
- 新的規則與數值優先放在 `client/src/game/gameplay.ts`，並在 `gameplay.test.ts` 加測試。
- 遇到合併衝突，兩邊的修改都要保留。看不出對方用意時先問，不要直接選一邊覆蓋。
- 不使用 `git push --force`，不刪除或改寫對方的分支。

## 不可違反

- 不更動 Sunny 和 Hu 的存檔。需要改存檔欄位、欄位意義、資料表或載入流程時，先說明影響並取得同意。
- 不執行 `seedHuTestSave`、`restoreReportedProgress`、`resetGame`。測試只用測試資料或存檔副本。
- 合併 PR 和正式上線由 Hu 決定。
- 不把密碼、金鑰、個人資料或存檔內容提交到這個公開 repo。

## 已經決定的玩法（不要改回去）

- 店內客人是真實走動的個體，同時最多 100 人，不使用背景成交。
- 不比較兩人的成績，各玩各的。每週挑戰只存在自己的手機。
- 沒有跨城市管理費。
- 現場營業額每日打烊入帳；其他分店收入每週結算。
- 載入存檔時，分店員工照存檔人數保留，不免費補滿 26 人。
- 任務 004 的平衡數值（缺貨、募資、規模費用、重整、任務與三星）。

要推翻上面任何一項，或加入會降低收入、增加成本的規則，先問使用者。

## 收工

1. 測試：`cd client/src/game && bun test gameplay.test.ts`，並執行 `bun run typecheck`。
   Muse 以外的環境沒有 `@hatch/space-sdk`，先執行 `bun tools/dev/setup.ts` 安裝測試用替代版；要實際開啟遊戲再執行 `bun tools/dev/server.ts`（資料庫放記憶體，不碰真實存檔）。
2. 推上自己的分支並開 PR，寫明改了什麼、測了什麼、什麼還沒驗證、有沒有碰到存檔。
3. 在 `main` 的 `MUSE_HANDOFF.md` 最上方新增任務，附分支與完整 commit。
4. 把 `WORK_STATUS.md` 改回「空閒」；PR 還沒合併時，寫明最新版在哪個分支。
