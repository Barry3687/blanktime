# 留白日程 · Blanktime

線上網站：https://barry3687.github.io/blanktime/

> 老師您好：精簡版說明（是什麼、AI 怎麼用、5 分鐘試用）請見 [給老師的說明.md](給老師的說明.md)。

將學期課表、行事曆、互動式每週工作表、讀書計畫、逐觀念教材、主動回憶模擬考與原版窗邊番茄鐘整合在同一個滿版日常工作空間。預設採用「暮光紫藤（Muted Dusk Violet）」深色介面，提供 7 套非綠色深／淺佈景主題。全站 100% 免費，不綁定付款方式、不啟用付費模型 API，原始講義與個人資料不提交公開倉庫。

---

## 核心功能總覽

### 1. 帳號、跨裝置同步與設定
- **Google 登入與私有同步**：透過 Supabase（RLS 帳號隔離＋CAS 版本衝突防護，維持原有 5 種 `kind` 不變）同步整理後的課程教材、理解進度、個人筆記／錯題／收藏（`studyMeta`）、`A+／A／B／C／F` 熟悉度、30 天垃圾桶與防復活狀態、固定課表與手動空白課程、行事曆與各科期限、寒暑假節點、三層提醒偏好（`reminderPrefs`）、外觀與閱讀偏好（`uiPrefs`）及單一番茄鐘狀態與紀錄；分頁切回重播同帳號 `SIGNED_IN` 不重置學習視圖。原始 PDF／Word／PPT／圖片僅留於頁面記憶體，絕不上傳。
- **7 套非綠色佈景主題與零閃爍首屏**：`⚙ 設定` 支援深色（暮光紫藤、暮色藍窗、葡萄酒紅、深夜書房）與淺色（暖紙墨韻、晴空岩灰、淺紫丁香紙），主站、所有彈窗、自訂確認框、每週工作表與原生學習區同步套用並跨裝置同步。全站 `<dialog>` 統一 44px `✕` 與外部遮罩關閉，且保護框選拖曳出邊界不誤關，絕不使用原生 `confirm()`。
- **完整備份與還原（`blanktime.backup/v2`）**：一鍵匯出全部資料（含筆記、錯題、收藏與提醒設定）並向下相容 `v1` 合併還原（不覆蓋進行中倒數）；訪客與各登入帳號快取完全隔離，登入後須預覽確認才合併訪客資料。
- **全域鍵盤快捷鍵**：非輸入與無彈窗狀態下支援 `1–5` 切換分頁、`N` 新增事項、`T` 回今日、`?` 檢視快捷鍵說明。

### 2. 每日安排、月曆、提醒與單一互動式「每週工作表」
- **每日安排（今天）與今日 4 格摘要**：頂部摘要列一覽當日進度、最近考試／作業倒數、**過去完成的事項**（點開篩選檢視全部已完成考試／作業／一般事項／讀書紀錄）與唯讀番茄鐘今日／近 7 天專注次數；其下整合 **「今日待複習」**（到期複習／錯題直開模擬考）、**「今日待學習」**（依考前緩衝或平穩自學建議觀念並可預覽排入今日空格）與 **24 小時內緊急到期橫幅**。時間軸保留現在時間線、3px 語意色條、三小時課程逐小時分段與**同起訖時段合併大格子**；使用者事項改為**電腦點擊／手機 480ms 長按**開「事項詳細內容」完成、編輯、刪除或單筆加入日曆；讀書時段保留明確 `完成／未完成` 鈕與頂部平靜未完成提示條。
- **動態四象限與跨凌晨讀書計畫**：四象限僅放使用者事項，自動依截止時間（無另填時退回取日期）與基礎重要度動態拉開 X／Y 座標並避讓重疊。作息結束時間支援設定至**隔天凌晨（`00:00–06:00`）**，跨午夜排程自動合法映射至次日，嚴守每次讀書 30／60 分鐘、每段休息 ≥ 30 分鐘與每日獨立 30 分鐘彈性時間。「我的讀書計畫」頂部提供純 CSS／SVG **全學期學習統計總覽**（各科理解條、熟悉度分布與本週讀書時數）。
- **月曆、免費節日同步、三層免費提醒與 `.ics`／`VTODO` 匯出**：週日優先、今日獨立高亮、日期標題圓角膠囊呈現節日與寒暑假起訖（不誤觸停課）。支援免費背景同步台灣行政院辦公日曆表（`TaiwanCalendar`）並內建 **2000–2035 完整離線基本年表**（含精確農曆、清明與 2026–2027 核對補假）。內建可跨裝置同步之瀏覽器提醒設定（考試預設關閉、作業預設提前 2 天、已排時段預設提前 1.5 小時、番茄鐘完成桌面通知），並可匯出 RFC 5545 `blanktime-calendar.ics`（可切換全部／僅考試與作業，含 `RRULE`/`EXDATE`、補課與 `VALARM`）、作業待辦 `VTODO .ics`、一鍵加入 Google 日曆與單筆 `.ics`／文字清單。
- **單一互動式「每週工作表（週檢視）」**：整合週檢視與每週課表網格（週日～週六 08:00–22:00、`60px/小時`、響應欄位寬度 5 項純內容排版、課號自動去除尾端 `-*`），支援切換「**完整工作表／只看固定課表**」與上下週。**點擊空白小時格**即可直接帶入日期與起訖時間自訂事項或課程；點擊課表開「課程詳細內容」（含補課色塊）執行 `調課`、`停課（不補課）` 與撤銷。內建 **`自動安排本週空格`**（於空白格以虛線色塊即時預覽、保留既有行程並扣除已分配工時，確認才加入）與 **`複製本週空格給 AI`**，工具列可直接 `新增事項`（含全天與網格外期限）。

### 3. 先有課程、通用 AI 匯入、微觀念學習與主動回憶
- **三層原生學習架構**：
  - **我的課程**：自動帶入並合併固定課表多時段（保護正式課名不被教材包簡稱覆蓋）＋支援手動新增空白課＋搜尋與三種排序（最近課程僅於實際作答或確認理解後排前）。
  - **單一課程專屬頁（Course Hub）**：頂部緊湊「考試與作業」列＋全寬「章節與熟悉度」，標題列常駐「放入教材 JSON」與「複製教材整理指令」；未放教材即可管理該科考試／作業／範圍備註並雙向同步行事曆與四象限；內建**即時課內觀念搜尋**（搜尋正文、公式、表格、清單與重點框，同步不搶焦點）、**安全單章刪除**（同步清理先備與遠端殘留進度，最後一章轉 30 天垃圾桶並保留課表）、模擬考與重點速查表入口，以及本科最多 14 天自動排程預覽。
  - **逐觀念閱讀頁**：支援 `table`、`list`、`box`（重點／速解／避雷）與行內 `$...$` 公式、章內迷你進度條與側欄行內公式、「只看未理解」篩選、四選一驗證題即時正解與全選項解析、整合一句話推導與 4 種 AI 複製求助模式、選填數值題與無選項短題、**自動同步個人筆記**與 `★` 收藏。
- **通用三步驟 AI 教材匯入工作區**：依 4 大學習領域（理工計算／語言學習／樂器與實作技能／通識商管與程式）與目前章節數自動組裝專屬指令（無講義自學時免頁碼），支援拖放 `.json`/`.txt`、一鍵貼上並自動剝除 AI 對話前言與 Markdown 圍欄、白話錯誤修正指令；已存在課程預設為安全**合併模式（保留他章與進度）**，內部版本序號自動接續且對使用者隱藏，遇舊清除／垃圾桶 ID 自動配置安全替代 ID 並保留防復活標記。
- **錯題本、鄰近章模擬考與可列印重點速查表**：答錯自動收入錯題本（於模擬考連對 2 次移出）；模擬考支援鄰近 2–3 章盲考／錯題特訓／到期複習／收藏重點與僅重考本次錯題，並依覆蓋率與正確率動態評估章節 `A+／A／B／C／F` 熟悉度；重點速查表可依章節、弱項、錯題／收藏、筆記與圖表篩選並支援 `@media print` 列印。
- **安全黑底白線 SVG 教材圖解**：教材包支援 `diagram.kind = "svg"`（必填 `svg`／`alt`／`caption`、單圖 ≤40KB 與合法正數 `viewBox`），網站與 Skill 共用靜態白名單；渲染逐節點安全重建並隔離箭頭 ID，拒絕腳本、事件、樣式與外部連結。7 套主題維持黑底白線與手機等比縮放，沿用 `course` 同步與 v2 備份。[自編電路教材範例](skills/blanktime-study-coach/examples/chalkboard-package.json)。
- **純本地 MathJax 3.2.2（CommonHTML + `.woff2`）**：自託管 `tex-chtml.js` 與完整本地數學字型（Apache 2.0 授權），於首次顯示含公式內容時非阻塞單例載入，兼顧高解析與 Windows ClearType 清晰度，零外部 CDN 依賴，離線亦可完整排版。
- **30 天跨裝置垃圾桶**：刪除教材包移入 30 天垃圾桶（保留進度與熟悉度、不誤刪固定課表），可還原或經二次確認永久清除並寫入防復活標記。

### 4. 原版窗邊番茄鐘
- 完整保留原版 18 份風景素材、城市（東京／紐約／首爾）、日夜光影、雨滴、聲音、設定與統計；頂列與原頁共用 `window-seat-pomodoro-v1` 單一倒數狀態並跨頁持續，與課表維持各自獨立，並對齊 `center 85%` 背景與可見桌深。
- 天氣選單保留「晴天／雨天」，並提供選配免費 **「跟隨城市即時天氣（Open-Meteo）」**（免 API Key、30 分鐘本機快取、離線安靜退回晴天，不影響倒數與紀錄）；倒數結束透過同源 `postMessage` 觸發主頁桌面提醒。

---

## 解耦式免費 Skills 協作架構

為避免免費 LLM API 限流（429）、金鑰外洩或模型下架風險，並確保理工科含圖／公式 PDF 講義與各類自學主題的整理品質，本站將 AI 生成端解耦為三套開放標準化 Skills，搭配網站內嚴格 Schema 驗證與預覽確認：

| Skill | 路徑 | 產出格式與用途 |
|---|---|---|
| **教材教練** | `skills/blanktime-study-coach/` | 兩階段（總目錄 → 每批最多 8 觀念均分批次）產出 `blanktime.study-package/v1` 逐觀念教材包（支援四領域、無講義自學選填頁碼、LaTeX 公式、安全 SVG、四選一驗證題與 `A+／A／B／C／F` 規劃），附獨立驗證器 `scripts/validate-package.cjs`。 |
| **課表查核** | `skills/blanktime-ncu-schedule/` | 主動查核學校官方校曆與課程詳細頁（含中央大學查詢流程、`-*` 無分班正規化與寒暑假 `academicMarks`，嚴格排除姓名與學號），產出 `blanktime.schedule/v1`，附 `scripts/validate-schedule.cjs`。 |
| **每週空格排程** | `skills/blanktime-weekly-planner/` | 依據每週工作表匯出的可用空格（含跨凌晨）、課表、期限與未理解觀念，嚴守留白休息與彈性時間原則，產出可預覽追加的 `events`-only `blanktime.schedule/v1`。 |

免費公開資料來源（TaiwanCalendar、Nager.Date 支援檢查與 Open-Meteo）的查核日期、快取與離線降級細節詳見 [`references/calendar-sources.md`](references/calendar-sources.md)。

---

## 驗證狀態與已知限制

### 已完成驗證（誠實區分自動化、模擬與實機）
- **自動化檢查**：以下清單共 **31 項** Node 自動化測試與範例驗證，其中 **30 項零外部依賴測試**已於本環境全數執行通過（涵蓋行程與跨凌晨排程、每週工作表、三層學習與微觀念、安全單章刪除與章節合併、自動替代 ID 與安全預設合併匯入、課內觀念搜尋、三步驟通用 AI 匯入精靈、錯題本／模擬考／筆記／重點速查表、三層免費提醒與 `.ics`／`VTODO`、安全 SVG 白名單、純本地 MathJax CommonHTML、離線 2000–2035 節日、免費同步 mock、垃圾桶生命週期、衝突重試與雙客戶端協調模擬）；第 17 項 `scripts/cloud-sql.test.cjs` 需另安裝選配 `@electric-sql/pglite` 執行。
- **瀏覽器與離線 CSP 回歸頁**：倉庫共提供 **14 份**本機瀏覽器回歸測試頁（見下方清單），搭配本機 CSP 封鎖外部資源伺服器（`scripts/preview-offline.py`）驗證安全 SVG 匯入／DOM 重建／惡意內容拒絕、純本地 MathJax CommonHTML＋`.woff2` 零外部請求、節日與即時天氣離線靜默降級、番茄鐘背景遮罩與前景桌面對齊、三步驟匯入、模擬考／筆記／速查表／提醒、7 套深／淺主題於桌面與 390px 模擬視窗無整頁橫向溢出且 Console 零錯誤／404。
- **本機連線與登入驗收**：已完成單機真實 Google 登入與 Supabase 讀寫、同電腦雙獨立快取客戶端同步、本機實連 TaiwanCalendar 2026 同步與 Open-Meteo 東京天氣回應，以及 `.ics` 下載驗證。

### 目前限制與待補實測
- **尚未完成的實機驗收**：第二個 Google 帳號正式端到端測試、實體手機觸控長按／雙實體裝置跨網同步、長時間專注自動結算，以及匯入 `.ics`／`VTODO` 後之實體手機系統通知送達仍待實機補測（390px 檢查皆為桌面瀏覽器視窗與合成觸控模擬）。
- **功能邊界**：網站不提供關閉網頁後的系統推播或站內即時 AI 批改（瀏覽器通知僅於開啟網頁時觸發，離線提醒可透過匯出 `.ics`／`VTODO` 交由手機行事曆／提醒事項處理，批改可透過一鍵複製交給 ChatGPT／Gemini／Claude）。`Nager.Date` 官方清單目前未支援台灣（`TW`），未公告年度的離線基本節日僅供參考，不代表當年法定補假或各校停課公告。純本地 MathJax 支援已載入頁面或本機部署離線排版，未提供整站首次離線下載。未登入訪客清除瀏覽器資料會遺失訪客內容；永久清除課程會清除當前內容與進度並寫入防復活標記，既有 `blanktime_operations` 稽核表沿用原資料庫規則。

---

## 開發、預覽與自動化測試

- **一般本機預覽**：`python -m http.server 8765`，開啟 `http://127.0.0.1:8765/`
  - 本機瀏覽器回歸頁（14 份）：
    - `/scripts/math-render.test.html`
    - `/scripts/learning-browser.test.html`
    - `/scripts/campus-browser.test.html`
    - `/scripts/weekly-browser.test.html`
    - `/scripts/svg-browser.test.html`
    - `/scripts/micro-browser.test.html`
    - `/scripts/chapter-delete-browser.test.html`
    - `/scripts/safe-import-browser.test.html`
    - `/scripts/recent-browser.test.html`
    - `/scripts/quality-browser.test.html`
    - `/scripts/concept-search-browser.test.html`
    - `/scripts/pomodoro-layout.test.html`
    - `/scripts/import-wizard-browser.test.html`
    - `/scripts/study-reminders-browser.test.html`
- **嚴格離線 CSP 預覽**：`python scripts/preview-offline.py`，開啟 `http://127.0.0.1:8766/`（封鎖外部腳本、連線與字型，驗證純本地 MathJax 與離線降級零報錯）
- **真實 Google 登入本機驗收**：`python scripts/preview-auth.py`（僅綁 `127.0.0.1`；臨時 OAuth 回傳網址須先確認並於驗收後移除，正式 `cloud/config.json` 不改動）

### 自動化檢查清單（31 項）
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
21. `node scripts/micro.test.cjs`
22. `node scripts/chapter-delete.test.cjs`
23. `node scripts/safe-import.test.cjs`
24. `node scripts/chapter-merge.test.cjs`
25. `node scripts/recent-courses.test.cjs`
26. `node scripts/import-ux.test.cjs`
27. `node scripts/quality-polish.test.cjs`
28. `node scripts/concept-search.test.cjs`
29. `node scripts/import-wizard.test.cjs`
30. `node scripts/study-tools.test.cjs`
31. `node scripts/reminders.test.cjs`

---

## 發布與專案來源

由 `main` 根目錄發布 GitHub Pages。公開倉庫僅含程式碼、自託管靜態資源與自編範例；`cloud/config.json` 僅含公開 publishable key，不含 `service_role`、Google client secret 或個人教材。舊 `modules/learning/backend/` 僅保留參考，不在 GitHub Pages 執行。

- 原版窗邊番茄鐘：https://github.com/Barry3687/Pomodoro_Technique_Vibe_Coding
- 原版逐觀念學習：https://github.com/Barry3687/stepwise-learning
