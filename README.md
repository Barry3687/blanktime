# 留白日程 · Blanktime

線上網站：https://barry3687.github.io/blanktime/

將學期課表、行事曆、互動式每週工作表、讀書計畫、逐觀念教材與原版窗邊番茄鐘整合在同一個滿版日常工作空間。預設採用「暮光紫藤（Muted Dusk Violet）」深色介面，提供 7 套非綠色深／淺佈景主題。全站 100% 免費，不綁定付款方式、不啟用付費模型 API，原始講義與個人資料不提交公開倉庫。

---

## 核心功能總覽

### 1. 帳號、跨裝置同步與設定
- **Google 登入與私有同步**：透過 Supabase（RLS 帳號隔離＋CAS 版本衝突防護）同步整理後的課程教材、理解進度、`A+／A／B／C／F` 熟悉度、30 天垃圾桶與防復活狀態、固定課表與手動空白課程、行事曆與各科期限、寒暑假節點、外觀與閱讀偏好（`uiPrefs`）及單一番茄鐘狀態與紀錄；原始 PDF／Word／PPT／圖片僅留於頁面記憶體，絕不上傳。
- **7 套非綠色佈景主題與零閃爍首屏**：`⚙ 設定` 支援深色（暮光紫藤、暮色藍窗、葡萄酒紅、深夜書房）與淺色（暖紙墨韻、晴空岩灰、淺紫丁香紙），主站、所有彈窗、自訂確認框、每週工作表與原生學習區同步套用並跨裝置同步。全站 `<dialog>` 統一 44px `✕` 與外部遮罩關閉，絕不使用原生 `confirm()`。
- **完整備份與還原（`blanktime.backup/v2`）**：一鍵匯出全部資料並向下相容 `v1` 合併還原（不覆蓋進行中倒數）；訪客與各登入帳號快取完全隔離，登入後須預覽確認才合併訪客資料。
- **全域鍵盤快捷鍵**：非輸入與無彈窗狀態下支援 `1–5` 切換分頁、`N` 新增事項、`T` 回今日、`?` 檢視快捷鍵說明。

### 2. 每日安排、月曆與單一互動式「每週工作表」
- **每日安排（今天）與今日 4 格摘要**：頂部摘要列一覽當日進度、最近考試／作業倒數、全課程理解進度與唯讀番茄鐘今日／近 7 天專注次數。時間軸保留現在時間線、3px 語意色條、三小時課程逐小時分段與**同起訖時段合併大格子**；使用者事項移除外露按鈕，改為**電腦點擊／手機 480ms 長按**開「事項詳細內容」完成、編輯或自訂確認刪除；讀書時段保留明確 `完成／未完成` 鈕與頂部平靜未完成提示條。
- **動態四象限與跨凌晨讀書計畫**：四象限僅放使用者事項，自動依截止時間（無另填時退回取日期）與基礎重要度動態拉開 X／Y 座標並避讓重疊。作息結束時間支援設定至**隔天凌晨（`00:00–06:00`）**，跨午夜排程自動合法映射至次日，嚴守每次讀書 30／60 分鐘、每段休息 ≥ 30 分鐘與每日獨立 30 分鐘彈性時間。「我的讀書計畫」頂部提供純 CSS／SVG **全學期學習統計總覽**（各科理解條、熟悉度分布與本週讀書時數）。
- **月曆、免費節日同步與 `.ics` 匯出**：週日優先、今日獨立高亮、日期標題圓角膠囊呈現節日與寒暑假起訖（不誤觸停課）。支援免費背景同步台灣行政院辦公日曆表（`TaiwanCalendar`）並內建 **2000–2035 完整離線基本年表**（含精確農曆、清明與 2026–2027 核對補假）。可一鍵匯出標準 RFC 5545 `blanktime-calendar.ics`（含固定課表 `RRULE`/`EXDATE`、補課、事項與考前 `VALARM` 提醒）至 Google／Apple 行事曆。
- **單一互動式「每週工作表（週檢視）」**：整合週檢視與每週課表網格（週日～週六 08:00–22:00、`60px/小時`、響應欄位寬度 5 項純內容排版、課號自動去除尾端 `-*`），支援切換「**完整工作表／只看固定課表**」與上下週。**點擊空白小時格**即可直接帶入日期與起訖時間自訂事項或課程；點擊課表開「課程詳細內容」（含補課色塊）執行 `調課`、`停課（不補課）` 與撤銷。內建 **`自動安排本週空格`**（於空白格以虛線色塊即時預覽、保留既有行程並扣除已分配工時，確認才加入）與 **`複製本週空格給 AI`**，工具列可直接 `新增事項`（含全天與網格外期限）。

### 3. 先有課程、再放入教材（原生 SPA 三層與純本地 MathJax）
- **三層原生學習架構**：**我的課程**（自動帶入並合併固定課表多時段＋支援手動新增空白課＋搜尋與三種排序）→ **單一課程專屬頁**（未放教材即可管理該科考試／作業／範圍備註並雙向同步行事曆與四象限；放入教材自動綁定課表並無縫遷移既有考試與期限；含各章 `A+／A／B／C／F` 熟悉度與本科最多 14 天自動排程預覽）→ **逐觀念閱讀頁**（章內迷你進度條、「只看未理解」篩選、白話理解 → 公式應用 → 四選一驗證題即時正解與全選項解析、預設收合一鍵複製批改區）。
- **安全黑底白線 SVG 教材圖解**：教材包支援 `diagram.kind = "svg"`（必填 `svg`／`alt`／`caption`、單圖 ≤40KB 與合法正數 `viewBox`），網站與 Skill 共用靜態白名單；渲染逐節點安全重建並隔離箭頭 ID，拒絕腳本、事件、樣式與外部連結。7 套主題維持黑底白線與手機等比縮放，沿用 `course` 同步與 v2 備份。[自編電路教材範例](skills/blanktime-study-coach/examples/chalkboard-package.json)。
- **純本地 MathJax 3.2.2**：自託管 `tex-svg.js`（Apache 2.0 授權），於首次顯示含公式觀念時非阻塞單例載入，零外部 CDN 依賴，離線亦可完整排版。
- **30 天跨裝置垃圾桶**：刪除教材包移入 30 天垃圾桶（保留進度與熟悉度、不誤刪固定課表），可還原或經二次確認永久清除並寫入防復活標記。

### 4. 原版窗邊番茄鐘
- 完整保留原版 18 份風景素材、城市（東京／紐約／首爾）、日夜光影、雨滴、聲音、設定與統計；頂列與原頁共用 `window-seat-pomodoro-v1` 單一倒數狀態並跨頁持續，與課表維持各自獨立。
- 天氣選單保留「晴天／雨天」，並新增選配免費 **「跟隨城市即時天氣（Open-Meteo）」**（免 API Key、30 分鐘本機快取、離線安靜退回晴天，不影響倒數與紀錄）。

---

## 解耦式免費 Skills 協作架構

為避免免費 LLM API 限流（429）、金鑰外洩或模型下架風險，並確保理工科含圖／公式 PDF 講義的整理品質，本站將 AI 生成端解耦為三套開放標準化 Skills，搭配網站內嚴格 Schema 驗證與預覽確認：

| Skill | 路徑 | 產出格式與用途 |
|---|---|---|
| **教材教練** | `skills/blanktime-study-coach/` | 產出 `blanktime.study-package/v1` 逐觀念教材包（含來源頁碼、LaTeX 公式、四選一驗證題與 `A+／A／B／C／F` 規劃），附獨立驗證器 `scripts/validate-package.cjs`。 |
| **課表查核** | `skills/blanktime-ncu-schedule/` | 主動查核學校官方校曆與課程詳細頁（含中央大學查詢流程、`-*` 無分班正規化與寒暑假 `academicMarks`，嚴格排除姓名與學號），產出 `blanktime.schedule/v1`，附 `scripts/validate-schedule.cjs`。 |
| **每週空格排程** | `skills/blanktime-weekly-planner/` | 依據每週工作表匯出的可用空格（含跨凌晨）、課表、期限與未理解觀念，嚴守留白休息與彈性時間原則，產出可預覽追加的 `events`-only `blanktime.schedule/v1`。 |

免費公開資料來源（TaiwanCalendar、Nager.Date 支援檢查與 Open-Meteo）的查核日期、快取與離線降級細節詳見 [`references/calendar-sources.md`](references/calendar-sources.md)。

---

## 驗證狀態與已知限制

### 已完成驗證（誠實區分自動化、模擬與實機）
- **自動化檢查**：以下清單全部 **20 項** Node 自動化測試與範例驗證通過（含行程、跨凌晨排程、每週工作表防重複派工與先備順序、三層學習、課號正規化、`A+` 全鏈、離線 2000–2035 節日、免費同步 mock、`.ics` RFC 5545 規格、垃圾桶生命週期、衝突重試與雙客戶端協調模擬）。
- **瀏覽器與離線 CSP 回歸**：本機 CSP 封鎖外部資源伺服器（`scripts/preview-offline.py`）下，`/scripts/math-render.test.html`、`/scripts/learning-browser.test.html`、`/scripts/campus-browser.test.html` 與 `/scripts/weekly-browser.test.html`、`/scripts/svg-browser.test.html` 皆 PASS，驗證安全 SVG 匯入／DOM 重建／惡意內容拒絕／箭頭 ID 隔離與備份、補課撤銷入口與新增事項、純本地 MathJax SVG 零外部請求、節日與即時天氣離線靜默降級、7 套深／淺主題於桌面與 390px 模擬視窗無整頁橫向溢出且 Console 零錯誤／404。
- **本機連線與登入驗收**：已完成單機真實 Google 登入與 Supabase 讀寫、同電腦雙獨立快取客戶端同步、本機實連 TaiwanCalendar 2026 同步與 Open-Meteo 東京天氣回應，以及 `.ics` 下載驗證。

### 目前限制與待補實測
- **尚未完成的實機驗收**：第二個 Google 帳號正式端到端測試、實體手機觸控長按／雙實體裝置跨網同步、長時間專注自動結算，以及匯入 `.ics` 後之實體手機系統通知送達仍待實機補測（390px 檢查皆為桌面瀏覽器視窗與合成觸控模擬）。
- **功能邊界**：網站不提供關閉網頁後的系統推播或站內即時 AI 批改（提醒可透過匯出 `.ics` 交由手機行事曆處理，批改可透過一鍵複製交給 ChatGPT／Gemini）。`Nager.Date` 官方清單目前未支援台灣（`TW`），未公告年度的離線基本節日僅供參考，不代表當年法定補假或各校停課公告。純本地 MathJax 支援已載入頁面或本機部署離線排版，未提供整站首次離線下載。未登入訪客清除瀏覽器資料會遺失訪客內容；永久清除課程會清除當前內容與進度並寫入防復活標記，既有 `blanktime_operations` 稽核表沿用原資料庫規則。

---

## 開發、預覽與自動化測試

- **一般本機預覽**：`python -m http.server 8765`，開啟 `http://127.0.0.1:8765/`
  - 本地瀏覽器回歸頁：`/scripts/math-render.test.html`、`/scripts/learning-browser.test.html`、`/scripts/campus-browser.test.html`、`/scripts/weekly-browser.test.html`、`/scripts/svg-browser.test.html`
- **嚴格離線 CSP 預覽**：`python scripts/preview-offline.py`，開啟 `http://127.0.0.1:8766/`（封鎖外部腳本、連線與字型，驗證純本地 MathJax 與離線降級零報錯）
- **真實 Google 登入本機驗收**：`python scripts/preview-auth.py`（僅綁 `127.0.0.1`；臨時 OAuth 回傳網址須先確認並於驗收後移除，正式 `cloud/config.json` 不改動）

### 自動化檢查清單（20 項）
1. `node scripts/check.cjs`
2. `node scripts/integration.test.cjs`
3. `node scripts/planner.test.cjs`
4. `node scripts/storage.test.cjs`
5. `node scripts/dusk.test.cjs`
6. `node scripts/workspace.test.cjs`
7. `node scripts/theme-bootstrap.test.cjs`
8. `node scripts/learning-ui.test.cjs`
9. `node scripts/refinements.test.cjs`
10. `node scripts/semester.test.cjs`
11. `node scripts/campus.test.cjs`
12. `node scripts/completion.test.cjs`
13. `node scripts/weekly.test.cjs`
14. `node skills/blanktime-ncu-schedule/scripts/validate-schedule.cjs skills/blanktime-ncu-schedule/examples/ncu-sample-schedule.json`
15. `node scripts/cloud.test.cjs`
16. `node scripts/cloud-app.test.cjs`
17. `node scripts/cloud-sql.test.cjs`（需另安裝 `@electric-sql/pglite` 或傳入 `dist/index.cjs` 路徑）
18. `node modules/learning/tests/core.test.js`
19. `node modules/learning/tests/figures.test.js`
20. `node scripts/svg.test.cjs`

---

## 發布與專案來源

由 `main` 根目錄發布 GitHub Pages。公開倉庫僅含程式碼、自託管靜態資源與自編範例；`cloud/config.json` 僅含公開 publishable key，不含 `service_role`、Google client secret 或個人教材。舊 `modules/learning/backend/` 僅保留參考，不在 GitHub Pages 執行。

- 原版窗邊番茄鐘：https://github.com/Barry3687/Pomodoro_Technique_Vibe_Coding
- 原版逐觀念學習：https://github.com/Barry3687/stepwise-learning
