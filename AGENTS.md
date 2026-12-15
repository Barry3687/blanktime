# 留白日程專案規則

本檔只放**必須遵守的規則與約束**；功能說明見 `README.md`，實作細節以程式碼為準。修改前閱讀本檔、`README.md` 與 `cloud/schema.sql`。

## 工作方式

- 目標：可長期使用的日常工作空間（課表、行事曆、每週工作表、讀書計畫、逐觀念教材、SM-2 模擬考、課程 Markdown 筆記、原版番茄鐘）。
- 問題直接在對話中提出，不使用小視窗或問卷工具；尊重使用者圖片與已確認偏好，不自行推定重大產品方向。
- 維持 `README.md` 功能清單與實際一致；示範資料須明確標示。
- 由 `main` 根目錄發布至 GitHub Pages。

## 免費、隱私與資安（硬性）

- **純免費**：不啟用付費方案、不綁信用卡、不用會轉付費的試用或付費模型 API。外部免費服務失效時以停用／本機快取／離線兜底處理。
- **解耦式 Skills**：AI 生成（教材整理、課表查核、每週排程、批改、整章複習）由使用者在外部 AI 對話中完成；網站只負責驗證、預覽確認、規則排程與本地渲染，不假裝即時呼叫模型。
- **隱私**：公開資料請求（TaiwanCalendar、Open-Meteo）不附憑證或私人資料；原始 PDF／Word／PPT／圖片只留在頁面記憶體，絕不上傳。私人教材、備份、學生姓名／學號與憑證不得提交。`cloud/config.json` 僅含公開 publishable key，不得索取或公開 Google client secret 或 `service_role` key。
- **MathJax 3.2.2 完全自託管**（`tex-chtml.js` + 本地 `.woff2`），零外部 CDN；Supabase SDK 同樣自託管於 `cloud/vendor/`（含授權檔）。
- **版本號與離線快取**：`?v=` 一律由 `node scripts/stamp.cjs` 依檔案內容產生（不手動改），改到頁面載入的檔案後必須執行（同時更新 `sw.js` 清單，`check.cjs` 與 `.githooks/pre-commit` 會擋）；完整測試用 `node scripts/test-all.cjs`；`sw.js` 不得快取或攔截外部請求、Range 請求與 `scripts/` 測試頁。
- **SVG 圖解**一律經 `skills/blanktime-study-coach/scripts/diagram-validation.js` 與 `svg-safety.js` 白名單驗證並逐節點重建（≤ 40960 bytes、無腳本／事件／style／外連），4 主題維持黑底白線。

## 視覺與互動

- **佈景主題**：預設「暮光紫藤」，共 4 套非綠色主題（深：暮光紫藤、墨黑；淺：文具白、淺灰）。墨黑、文具白、淺灰取材自文具：原子筆藍 accent、紅筆 warn、螢光筆 task、牛皮紙 class；文字對比 ≥ 4.5:1、類型色條 ≥ 3:1。舊主題 id 由 `assets/themes.js` 的 `aliases` 對應（blue／wine／study→ink，paper／lilac→white，sky→mist），驗證白名單保留舊 id 以相容舊設定、備份與雲端資料。色票**唯一來源為 `assets/themes.js`**（已確認的色值不得自行更動；淺灰 2026-12-14 依 design-handoff 改深一階，文字對比已重新驗算）；改色票後執行 `node scripts/sync-theme-bootstrap.cjs` 同步 `assets/themes.css` 與各頁 `<head>` inline bootstrap（只讀 `blanktime:appearance:v1`／父頁類別，絕不讀認證 token）。主站、所有彈窗、學習頁、筆記與 `modules/learning/assets/css/integration.css` 皆須跟隨主題與 `color-scheme`。外觀偏好經 `schedule.uiPrefs` 同步。圖示：頂列品牌圖示跟隨網站主題深淺（`brand-light.svg`／`icon-dark.svg`）；分頁 favicon 標 `data-icon-follow="system"`，跟隨系統／Chrome 的 `prefers-color-scheme`；手機主畫面圖示（apple-touch-icon、manifest PNG）不隨之改動。
- **類型與狀態分離**：行程左側 3px 色條只代表類型（課表 `--class-bar`、考試與重要事項（`meeting`）`--warn-bar`、作業／報告 `--task-bar`、讀書／待辦 `--accent`、休息／彈性 `--subtle`），狀態只用徽章（`✓ 已完成`／`未完成`／`逾期`）。數字用 `tabular-nums`。
- **頂列順序固定**：品牌區（App 圖示 `assets/icons/icon-dark.svg`／`icon-light.svg` 依深淺主題切換＋「留白日程」）→ `今天`、`行事曆`、`教材與學習`、`讀書計畫`、`帳號` → 同步狀態鈕（`role="status"`；訪客按下開帳號視窗，已登入按下直接重新同步）→ 番茄鐘方塊 → 44px `⚙`。
- **彈窗**：所有 `<dialog>` 右上角 44px `✕`（`aria-label="關閉"`），支援遮罩與 `Esc` 關閉且框選拖出不誤關（`assets/dialogs.js`、`modules/pomodoro/timer.js`）。**禁用原生 `confirm()`／`prompt()`**，改用主題化自訂視窗。
- **版面**：頂列滿版，內容區最寬 1152px 置中、左右 28px；資訊密集但層次清楚。
- **設計語言（去 AI 感）**：不用卡片套件分組，改用留白、細線與小標題（例外：課程頁章節清單每章以 `--line-strong` 細線框、6px 圓角、無底色框起，資料夾本身不加框以免框中框）；不用膠囊標籤、`·` 串接、`→` 裝飾、全大寫標籤與長段說明；按鈕分三級（主要實心／次要有框／文字無框），一個區塊最多一個主要按鈕；圓角僅控制項 6px、彈窗 12px；陰影只給彈窗等浮層、可點的課程卡片／課程清單「指過去」時的回饋，以及頂列分頁 Worm 選取框的同色光暈（使用者 2026-12-15 同意）；課名不加底線。目前分頁／課程以圓角選取框（Worm 動畫）標示。「今天」頁（design-handoff）：頁首為日期標題＋三組小數字（完成事項、專注次數、留白）；其下兩欄（桌機 7:5，手機上下堆疊），左為四象限散布圖（高 340px，取代獨立的「即將到期」清單），右為「下一個」與「今天要學的」；最下方為今日時間表（一天時間尺＋清單，空檔列「留白」，未完成事項在列上直接標為完成／改期，取代頂列下方的「尚未完成」提醒列）。考試、重要事項、逾期與四象限「立即處理」一律用 warn 色。
- **版面細則**：≤ 900px 與 390px 不得整頁橫向溢出；手機斷點 `≤ 760px`。相鄰按鈕間距 ≥ 8px。
- **快捷鍵**：`1–5` 分頁、`N` 新增、`T` 今天、`?` 說明；輸入框／彈窗／修飾鍵／組字時停用。
- 標題與提示一律經 `BlanktimeMathText` 本地 MathJax 排版；Markdown 筆記純 DOM 渲染，不用 `innerHTML`。

## 時間與排程規則

- 手動時間最小單位 5 分鐘；每週以**星期日**開始，`weekday` 0–6 資料不變。
- **自動讀書時段**：整數小時、優先整點起；同科每次 ≤ 120 分鐘、每日 ≤ 180 分鐘；全天上限依 `maxStudyMinutes`。`rescheduleStudySlot` 同樣受限。
- 1 小時可合排 2 個連貫的 30 分鐘單元（`conceptIds`）；依章節連貫度排 1–2 小時區塊並分散早午晚。
- 不產生「讀書後休息」或「彈性時間」卡片（番茄鐘每小時已內建休息）；同科連讀滿 2 小時後若無他科可接則留空；每天保留 ≥ 30 分鐘連續空白彈性時間並於預覽列出。固定課表優先。
- 排序模式：照章節順序（預設，前章未排完不跳後章）／弱章 F、C 優先（同章內仍照順序）。
- 排不下要明列待安排，不得壓縮用餐、彈性空白或默默漏掉期限。未排程作業／報告與有期限待辦可於期限前排入並計入同科上限。
- **跨凌晨**：`dayEnd` 最高 `1800`（隔日 06:00），作息總長 ≤ 24 小時；跨午夜映射至次日合法時段，不輸出 `24:00`，不以次日時段抵前日額度。
- 清除／撤銷自動排程只動**尚未開始**的時段（`clearPlanEvents` + `retainPlan`，含跨凌晨 `endAt`），保留已開始／已完成紀錄。
- 考試過後 `autoCompletePastExams` 自動完成，但尊重 `manualIncomplete: true`。
- 考試／作業／報告 `isCalendarEvent` 恆為 `true`。
- 每週工作表每小時格高 `TIMETABLE_HOUR = 96`；每筆事項只出現在時間軸或「全天／期限」其一。

## 資料、同步與相容性

- **不得修改 `cloud/schema.sql` 的五種 `kind`**（`course`／`progress`／`mastery`／`timer`／`schedule`）與 `CHECK` 約束。`studyMeta`（資料夾、`courseNotes`、SM-2 `reviews` 等）併入 `progress` payload；`timerTags` 等併入 `schedule` payload。
- 維持 CAS 版本衝突防護、同毫秒 `updatedAt` 單調遞增、`blanktime_operations` 稽核規則。
- 刪除課程進 30 天垃圾桶；永久清除寫防復活標記且不誤刪固定課表；重設進度保留資料夾與筆記；刪資料夾只退回未分類，不刪章節。
- 備份格式 `blanktime.backup/v2`，須向下相容 `v1` 合併還原且不覆蓋進行中倒數。訪客與各帳號快取嚴格隔離。
- 課表匯入的 merge／replace 須保留既有 `linkedCourseId`；replace 只換固定課表。
- SM-2：`easeFactor` 1.3–3.0、`intervalDays` 1–60。
- 番茄鐘保留原版素材與單一狀態 `window-seat-pomodoro-v1`，不得精簡原版功能。

## 三大 Skills（格式契約）

- `skills/blanktime-study-coach/` → `blanktime.study-package/v1`（每批 ≤ 8 課均分，檔名與 `lesson.title` 為 `第N章、標題.json`）。
- `skills/blanktime-course-schedule/` → `blanktime.schedule/v1`（排除姓名學號、增量更新保留 `id`/`linkedCourseId`/`exceptions`）。
- `skills/blanktime-weekly-planner/` → `events`-only `blanktime.schedule/v1`，須遵守上方全部排程規則並先做可行性診斷。

## 驗證（按需執行）

- **平常修改**：不主動跑全套測試、不啟動 `preview-offline.py` 或無頭瀏覽器；最多跑 `node scripts/check.cjs` 或使用者點名的單支測試，改動留在本機並簡潔回報；**使用者明確說要推送時才 commit 與 push**。
- **使用者明確要求驗證時**：跑 `README.md` 列出的全部測試與離線 CSP 預覽，檢查 4 主題 × 桌面／390px 的對比、Console 錯誤、404 與橫向溢出。
- **誠實區分**：模擬測試、390px 視窗模擬、同電腦雙客戶端不可記成實體手機、雙實體裝置、第二 Google 帳號或系統通知驗收。本機登入驗收用 `python scripts/preview-auth.py`；新增臨時 OAuth 回傳網址前先取得使用者同意並於驗收後移除，不改正式 `cloud/config.json`。
