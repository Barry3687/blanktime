# 留白日程 · Blanktime

線上網站：https://barry3687.github.io/blanktime/

將學期課表、行事曆、互動式每週工作表、讀書計畫、逐觀念教材、主動回憶模擬考（SM-2）、類 Obsidian 課程 Markdown 筆記與原版窗邊番茄鐘整合在同一個滿版日常工作空間。預設採用「暮光紫藤（Muted Dusk Violet）」深色介面，提供 7 套非綠色深／淺佈景主題。全站 100% 免費，不綁定付款方式、不啟用付費模型 API，原始講義與個人資料不提交公開倉庫。

---

## 核心功能總覽

### 1. 帳號、跨裝置同步與設定
- **Google 登入與私有同步**：透過 Supabase（RLS 帳號隔離＋CAS 版本衝突防護，維持原有 5 種 `kind` 不變）同步整理後的課程教材、理解進度、個人筆記／章節資料夾／課程 Markdown 筆記／錯題／收藏／SM-2 複習排程（`studyMeta`）、`A+／A／B／C／F` 熟悉度、30 天垃圾桶與防復活狀態、固定課表與手動空白課程、行事曆與各科期限、番茄鐘課程標籤（`timerTags`）、寒暑假節點、三層提醒偏好（`reminderPrefs`）、外觀與閱讀偏好（`uiPrefs`）及單一番茄鐘狀態與紀錄；分頁切回重播同帳號 `SIGNED_IN` 不重置學習視圖，並支援同帳號跨分頁即時更新。原始 PDF／Word／PPT／圖片僅留於頁面記憶體，絕不上傳。
- **7 套非綠色佈景主題與零閃爍首屏**：`⚙ 設定` 支援深色（暮光紫藤、暮色藍窗、葡萄酒紅、深夜書房）與淺色（暖紙墨韻、晴空岩灰、淺紫丁香紙），主站、所有彈窗、自訂確認框、每週工作表與原生學習／筆記區同步套用並跨裝置同步。行程左側 3px 語意色條固定代表類型、狀態統一以精簡徽章（`✓ 已完成`／`未完成`／`逾期`）區分；全站 `<dialog>` 統一 44px `✕` 與外部遮罩防框選誤關，絕不使用原生 `confirm()` 或 `prompt()`；右下角 Toast 支援標記完成／刪除／移空檔後 8 秒一鍵「復原」。
- **完整備份與還原（`blanktime.backup/v2`）**：一鍵匯出全部資料（含資料夾、Markdown 筆記、SM-2、番茄鐘課程標籤與提醒設定）並向下相容 `v1` 合併還原（不覆蓋進行中倒數）；訪客與各登入帳號快取完全隔離，登入後須預覽確認才合併訪客資料。
- **全域鍵盤快捷鍵**：非輸入與無彈窗狀態下支援 `1–5` 切換分頁、`N` 新增事項、`T` 回今日、`?` 檢視快捷鍵說明。

### 2. 每日安排、月曆、提醒與單一互動式「每週工作表」
- **每日安排（今天）、單筆改期、草稿暫存與手機首屏優化**：頂部 4 格摘要一覽當日進度、最近考試／作業倒數、**過去完成的事項**（點開分類篩選並左緣對齊檢視）與唯讀番茄鐘今日／近 7 天專注次數；**`≤ 760px` 手機預設收合成 1 行精簡摘要切換列**（點擊展開 2×2 卡片），讓今日時間表直接進首屏，空白日期直接提供 `＋ 新增事項` 與 `匯入課表` 行動鈕。切換主分頁自動回到頁面頂部。全站行程標題與未完成提示條全面支援本地 MathJax 公式渲染；下方整合 **「今日待複習」**（SM-2 到期複習／錯題直開模擬考與 3 分鐘 5 題快刷）、**「今日待學習」**與 **24 小時內緊急到期橫幅**。未完成自動讀書卡與事項詳情提供 **「移到下一個空檔」**（先以自訂確認框預覽原時間→新時間與原因，若與同科後續課次倒置會明示提醒，確認後僅移動該筆並遵守同科 2h/3h 與全天上限，保留課表、已完成紀錄與 ≥30 分鐘休息／彈性）。考試時間過後會**自動標記已完成**（嚴格尊重手動標回未完成）。新增／編輯事項彈窗（`#event-dialog`）依類別動態切換欄位（選 `作業`／`報告` 直接露所屬課程與截止時間並自動同步日期，選 `考試` 露課程、日期與起訖時間），空白新增模式並支援帳號隔離草稿暫存與一鍵清除。
- **動態四象限、逐章熟悉度與整數小時讀書計畫**：四象限依期限與重要度動態避讓排位並強化浮水印可讀性；作息結束支援至**隔天凌晨（`00:00–06:00`）**。「我的讀書計畫」頁最上方即為「**安排接下來一週的讀書時間**」（**每次讀書固定整數小時整點起排、同科每次連續 ≤ 2 小時、同科每日 ≤ 3 小時、全天依使用者設定上限、連讀後休息 ≥30 分鐘、嚴格遵守章節順序不跳章**，作業／報告可於截止日前提前排入並計入同科上限；支援「照章節順序／弱章優先」與章節勾選、MathJax 理由預覽卡、確認前攔截已開始時段、一鍵 **`↩ 撤銷剛加入的一週規劃`** 與 **`🗑 清除本週自動排程`**——僅移除尚未開始的自動排程並涵蓋跨凌晨時段，以及旁邊即時反映表單作息與勾選章節的 **`⋯ AI 排程與行程匯入匯出`** 選單：可一鍵複製 AI 考前排程指令、隨時匯出含空檔／總課數／考試時間的 `.json` 給 AI 評估進度、或直接開啟匯入精靈逐筆預覽追加）；其下無課程時隱藏 0 值統計大卡並提供「新增課程／加入教材」引導鈕，有課程時呈現「各科學習健康卡」（含各科番茄鐘專注次數與**逐章熟悉度清單**，可點擊章名直達並直接下拉調整 `A+～F／未評估` 同步課程頁）與最下方的全學期學習統計總覽。
- **月曆、精簡工具選單、免費節日同步與 `.ics` 雙向匯入／匯出**：月曆上方採對稱兩列（次要動作收進「**`⋯ 行程表匯入與匯出`**」選單，390px 手機第一屏即見月曆）；**`≤ 760px` 手機月曆格改顯示日期、類型色點與件數**，選日詳情附「`查看這一天 →`」直跳該日首頁安排（桌機維持顯示名稱）；**所有考試、作業與報告一律自動顯示於月曆**（已完成項標註 `✓`）。支援免費背景同步 `TaiwanCalendar` 並內建 2000–2035 離線基本年表；內建可跨裝置同步之瀏覽器提醒設定，支援匯出 RFC 5545 `blanktime-calendar.ics`（可切全部／僅考試與作業）、作業 `VTODO .ics`、Google 日曆連結，以及行事曆獨立 **「匯入 `.ics`」**（純前端 RFC 5545 解析、台北時區對齊與 UID 去重預覽）。
- **課表三步驟匯入精靈**：支援建立本學期新課表／更新現有課表（自動附帶現有課表 JSON 請 AI 只改異動處）／中央大學查詢，可填寫學校名稱並自選「整點排程／學校實際鐘點」，拖放 `.json`/`.txt` 自動剝除 AI 前言與 Markdown 圍欄，提供「追加／依 ID 合併更新／取代本學期固定課表」三模式且自動保留既有教材連結。
- **單一互動式「每週工作表（週檢視）」**：桌機頂部採對稱兩列，時間軸依作息動態延伸（預設週日～週六 `08:00–22:00`，可自動延伸如 `07:00–23:00` 或 `24:00`）、每小時 **`96px`** 大格子且徹底移除卡片與頂部列內部捲軸、支援本地 MathJax 公式標題與不重複顯示跨邊界事項；保留 5 項純內容課表色塊、點空白格新增、調／停課與撤銷、`自動安排本週空格`、一鍵撤銷／清除尚未開始之本週自動排程與 `複製本週空格給 AI`。**`≤ 760px` 手機預設「單日檢視」**（單排精簡工具列＋`⋯ 更多工具` 自動收合、附日～六日期膠囊與 `跳到現在`，時間表容器內部垂直捲動並固定欄首不捲走上方控制列，可隨時切回「整週 7 天」）；**「現在時間線」橫跨整個 7 天網格**不遮擋點擊。

### 3. 先有課程、章節資料夾、類 Obsidian 筆記、微觀念學習與 SM-2 主動回憶
- **三層原生學習架構**：
  - **我的課程**：自動整合固定課表多時段（保護正式課名）、手動空白課與已匯入教材包，支援搜尋與三種排序、站內重新命名課程（同步更新對應課表），側欄明確標示「＋ 加入教材」。
  - **單一課程專屬頁（Course Hub）**：採 **`章節與熟悉度` ｜ `筆記`** 雙分頁；右側按鈕列整合 `接續閱讀教材 →`、`今日有 N 題待複習 →`、`⚡ 模擬考`、`⚡ 3 分鐘 5 題快刷`、`📋 重點速查表` 與 `⋯`。
    - **章節資料夾與多選拖曳**：支援建立／改名／排序／刪除資料夾（刪資料夾僅退回未分類，不刪章節）、快速篩選膠囊、折疊展開、HTML5 手動拖曳與 **`Ctrl`（Mac `Cmd`）+ 左鍵多選批次拖曳**（含手機下拉兜底），並連動「⚡ 只考這資料夾」、「📋 速查表」與 **「🎯 整資料夾題目複習」**；每張章節卡皆支援「改名」、「刪除章節」與 **「🎯 整章題目複習（以題帶觀念）」**（一鍵複製丟任一 AI 對話，一次一題以題反推講解觀念）。
    - **課程單一整合搜尋框**（`#hub-concept-search`）：一次搜尋觀念、公式、章節、課程 Markdown 筆記（含 `#標籤`）與考試／作業，結果標示類型標籤點擊直達、同課返回保留查詢；另提供本科未來 14 天建議排程預覽。
  - **課程類 Obsidian Markdown 筆記區**：未放教材的課程也能先寫筆記（日後綁定教材自動遷移）。支援 `編輯 ｜ 預覽 ｜ 分欄`（自動長高無內層小捲軸、工具列橫跨全寬、`⛶ 專注寫作`、桌面左側清單 sticky、手機清單⇄編輯兩層切換）；純前端零 `innerHTML` 渲染標題、清單、`==高亮==`、可互動勾選待辦 `- [ ]`、Callout、表格、純本地 MathJax、`#tag` 篩選、`[[雙向連結]]` 與安全課程 SVG 嵌入 `![[diagram:...]]`。筆記頂部可「從章節／觀念匯入內容」（整章或逐課勾選，並可**逐課挑選是否附 SVG 圖解**），並支援多檔 `.md` 拖放匯入與單篇 `.md` 匯出。
  - **逐觀念閱讀頁**：上方依本課實際區塊動態產生 **「段落跳讀導覽（`觀念／公式／例題／驗證題／筆記`）」**，點擊直達並自動展開折疊區；支援 `table`、`list`、`box`、行內 `$...$` 公式與選配題目安全 SVG（`quiz.diagram`/`practice.diagram`）；選擇題提交後選項前垂直置中顯示高對比**綠色 `✓`／紅色 `✕`**與對應綠／紅外框；**須至少答對本課驗證題一次才解鎖「我已理解」**（帳號隔離本機快取保留已答對狀態，避免重整被迫重做），同時永遠提供「下一課 →／前往下一章 →」可跳過翻頁但不誤記理解，接續閱讀優先往後推進。側欄「只看未理解」為低干擾開關樣式；底部單課筆記可直達課程筆記區，AI 求助精簡為下拉＋單鍵複製。
- **通用雙分頁 AI 教材匯入工作區**：共用頂部目標課程選單，上方分為 **`我已有教材檔（直接匯入）`**（預設開啟）與 **`請 AI 幫我整理（產生指令）`**（附一鍵跳回直接匯入鈕）兩分頁；支援 4 大學習領域、每批最多 **10 課**均勻拆分、拖放 `.json`/`.txt`（單章檔預設直接以檔名為章節名，可取消勾選）、自動剝除 Markdown 圍欄與白話修正指令、已存在課程預設安全合併模式、自動替代舊清除／垃圾桶 ID 與隱藏自動遞增版本號。
- **錯題本、鄰近／資料夾／3 分鐘 5 題模擬考、SM-2 答錯回看閉環與重點速查表**：答錯自動收錄錯題本（連對 2 次移出）；支援鄰近 2–3 章、指定資料夾、錯題特訓、到期複習、收藏重點與手機單手拇指底部操作列的 **「⚡ 3 分鐘 5 題快刷」**；複習間隔採 **標準 SM-2 演算法**（`easeFactor` 1.3–3.0、`intervalDays` 1–60、弱章保守上限＋考期 ≤ 7 天動態壓縮），題目與結算透明顯示下次複習天數、EF 係數與 1 句提前複習原因；**複習答錯後先跳主題自訂視窗詢問是否回看對應觀念（可選「立即回看觀念」或「先不要」）**，回看時於閱讀頁上方顯示「`← 回到這輪複習`」保留題序與檢討進度一鍵返回；重點速查表支援依資料夾／章節／弱項／錯題收藏／筆記篩選與 `@media print` 列印。
- **安全黑底白線 SVG 與純本地 MathJax 3.2.2（CommonHTML + `.woff2`）**：正文與題目 SVG 共用靜態白名單逐節點重建，7 主題維持黑底白線；MathJax 自託管 `tex-chtml.js` 與本地數學字型，離線零外部請求。

### 4. 原版窗邊番茄鐘
- 完整保留原版 18 份風景素材、城市（東京／紐約／首爾）、日夜光影、雨滴、聲音、設定與統計；背景對齊 `center 85%`，並依實測像素分別校正寫字書本與筆電前景寬度，自然佔滿桌面且不切手、不遮計時器與日誌。
- 頂列與原頁共用 `window-seat-pomodoro-v1` 單一倒數狀態並新增**選配課程自動綁定**（進課自動綁定 → 專注結束記 `schedule.timerTags` 並切休息 → 離課時休息結束自動重設回自由專注），提供選配免費 `auto` 即時天氣（Open-Meteo，30 分鐘快取，離線安靜退回晴天）與階段完成桌面通知。

---

## 解耦式免費 Skills 協作架構

為避免免費 LLM API 限流（429）、金鑰外洩或模型下架風險，並確保理工科含圖／公式 PDF 講義與各類自學主題的整理品質，本站將 AI 生成端解耦為三套開放標準化 Skills，搭配網站內嚴格 Schema 驗證與預覽確認：

| Skill | 路徑 | 產出格式與用途 |
|---|---|---|
| **教材教練** | `skills/blanktime-study-coach/` | 兩階段（總目錄 → 每批最多 10 課均分、檔名與 `lesson.title` 採 `第N章、標題.json`）產出 `blanktime.study-package/v1` 逐觀念教材包（支援四領域、無講義自學選填頁碼、LaTeX 公式、正文與題目安全 SVG、四選一驗證題與 `A+／A／B／C／F` 規劃），附獨立驗證器 `scripts/validate-package.cjs`。 |
| **課表查核** | `skills/blanktime-ncu-schedule/` | 截圖優先、跨校通用＋中央大學 NCU 強化查核（主動查官方校曆起訖、`academicMarks`、整點排程／學校實際鐘點雙模式、查不到先留空交回網站補填、增量更新保留原 `id`/`linkedCourseId`/`exceptions`、無分班純課號與嚴格排除姓名學號），產出 `blanktime.schedule/v1`，附 `scripts/validate-schedule.cjs`。 |
| **每週空格排程** | `skills/blanktime-weekly-planner/` | 強制先核對本週／考前可用空檔、各科總課數與剩餘章節、所有考試時間，輸出「考前能否完成全部章節」可行性診斷，再依整數小時不排半小時、同科每次 ≤ 2 小時／每日 ≤ 3 小時、嚴格章節順序與留白休息原則，產出可預覽追加的 `events`-only `blanktime.schedule/v1`。 |

免費公開資料來源（TaiwanCalendar、Nager.Date 支援檢查與 Open-Meteo）的查核日期、快取與離線降級細節詳見 [`references/calendar-sources.md`](references/calendar-sources.md)。

---

## 驗證狀態與已知限制

### 已完成驗證（誠實區分自動化、模擬與實機）
- **自動化檢查**：以下清單共 **35 項** Node 自動化測試與範例驗證（含 `scripts/` 下 31 支 `.test.cjs`＋`check.cjs`＋學習模組 2 支單元測試＋課表範例驗證）。於最新 `main`（`6f28be3`），**全部 34 項零外部依賴檢查 100% 通過**，且 `scripts/cloud-app.test.cjs` 連續 10 次壓力測試 10 / 10 零抖動通過（涵蓋動態時間軸、96px 格高、不重複跨邊界卡片、作業提前排程、`clearPlanEvents`＋`retainPlan`、跨凌晨清除、AI 表單即時資料包、同毫秒 `updatedAt` 單調遞增與全部既有核心模組）；第 17 項 `scripts/cloud-sql.test.cjs` 需另安裝選配 `@electric-sql/pglite` 執行（已由開發環境臨時安裝 `pglite` 驗證通過）。
- **瀏覽器與離線 CSP 回歸頁**：倉庫共提供 **18 份**本機瀏覽器回歸測試頁（見下方清單）；於 `ca1b487`～`6f28be3` 在 `python scripts/preview-offline.py` CSP 封鎖離線環境下完成回歸驗證（涵蓋 96px 無捲軸工作表、動態時間軸、本地 MathJax 標題、`#event-form textarea` 實測高度、讀書計畫四欄對齊與 7 套深／淺主題 × 桌面 1200px 與手機模擬 390px 零橫向溢出、零 Console 錯誤／404、零外部請求）。
- **本機連線與登入驗收**：已完成單機真實 Google 登入與 Supabase 讀寫、同電腦雙獨立快取客戶端同步、本機實連 TaiwanCalendar 2026 同步與 Open-Meteo 東京天氣回應，以及 `.ics` 下載驗證。

### 目前限制與待補實測
- **尚未完成的實機驗收**：第二個 Google 帳號正式端到端測試、實體手機觸控長按／雙實體裝置跨網同步、長時間專注自動結算，以及匯入 `.ics`／`VTODO` 後之實體手機系統通知送達仍待實機補測（390px 檢查皆為桌面瀏覽器視窗與合成觸控模擬）。
- **功能邊界**：網站不提供關閉網頁後的系統推播或站內即時 AI 批改（瀏覽器通知僅於開啟網頁時觸發，離線提醒可透過匯出 `.ics`／`VTODO` 交由手機行事曆／提醒事項處理，批改與整章互動複習可透過一鍵複製交給 ChatGPT／Gemini／Claude）。`Nager.Date` 官方清單目前未支援台灣（`TW`），未公告年度的離線基本節日僅供參考，不代表當年法定補假或各校停課公告。純本地 MathJax 支援已載入頁面或本機部署離線排版，未提供整站首次離線下載。未登入訪客清除瀏覽器資料會遺失訪客內容；永久清除課程會清除當前內容與進度並寫入防復活標記，既有 `blanktime_operations` 稽核表沿用原資料庫規則。

---

## 開發、預覽與自動化測試

- **一般本機預覽**：`python -m http.server 8765`，開啟 `http://127.0.0.1:8765/`
  - 本機瀏覽器回歸頁（18 份）：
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
    - `/scripts/focus-workflow-browser.test.html`
    - `/scripts/schedule-import-browser.test.html`
    - `/scripts/course-notes-browser.test.html`
    - `/scripts/interface-review-browser.test.html`
- **嚴格離線 CSP 預覽**：`python scripts/preview-offline.py`，開啟 `http://127.0.0.1:8766/`（封鎖外部腳本、連線與字型，驗證純本地 MathJax 與離線降級零報錯）
- **真實 Google 登入本機驗收**：`python scripts/preview-auth.py`（僅綁 `127.0.0.1`；臨時 OAuth 回傳網址須先確認並於驗收後移除，正式 `cloud/config.json` 不改動）

### 自動化檢查清單（35 項）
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
32. `node scripts/focus-workflow.test.cjs`
33. `node scripts/schedule-import.test.cjs`
34. `node scripts/course-notes.test.cjs`
35. `node scripts/chapter-review.test.cjs`

---

## 發布與專案來源

由 `main` 根目錄發布 GitHub Pages。公開倉庫僅含程式碼、自託管靜態資源與自編範例；`cloud/config.json` 僅含公開 publishable key，不含 `service_role`、Google client secret 或個人教材。舊 `modules/learning/backend/` 僅保留參考，不在 GitHub Pages 執行。

- 原版窗邊番茄鐘：https://github.com/Barry3687/Pomodoro_Technique_Vibe_Coding
- 原版逐觀念學習：https://github.com/Barry3687/stepwise-learning
