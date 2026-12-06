# Claude Code 專案指引

本專案以 `AGENTS.md` 作為唯一規範來源，請於開始任何修改前自動載入並嚴格遵守：

@AGENTS.md

## 補充提醒

- **按需驗證（省 Token）**：除非使用者在對話中明確說「要驗證／跑測試」，否則**不要主動執行全套 Node 測試、不要啟動 `preview-offline.py` 或無頭瀏覽器跑 7 主題回歸**；一般修改輪最多只跑 `node scripts/check.cjs`（或使用者點名的單支測試），改完直接簡潔回報與推送即可。
- 動手前同時閱讀 `README.md` 與 `cloud/schema.sql`，維持實際功能清單與資料庫五種 `kind`（`course`／`progress`／`mastery`／`timer`／`schedule`）的 `CHECK` 約束不變。
- 本檔僅作為 `AGENTS.md` 的入口引用，完整規則一律以 `AGENTS.md` 為準，避免規則分歧。
