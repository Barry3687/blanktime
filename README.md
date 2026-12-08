# 留白日程 · Blanktime

線上網站：https://barry3687.github.io/blanktime/

> 老師您好：精簡版說明（是什麼、AI 怎麼用、5 分鐘試用）請見 [給老師的說明.md](給老師的說明.md)。

把學期課表、行事曆、每週工作表、讀書計畫、逐觀念教材、SM-2 主動回憶模擬考、課程 Markdown 筆記與原版窗邊番茄鐘整合在同一個滿版工作空間。7 套非綠色深／淺主題（預設「暮光紫藤」）。全站免費，不使用付費 API，原始講義與個人資料不上傳、不提交公開倉庫。

## 功能

### 帳號、同步與設定
- **Google 登入＋Supabase 私有同步**（RLS 帳號隔離、CAS 衝突防護）：教材、進度、筆記、SM-2、熟悉度、垃圾桶、課表與行程、番茄鐘紀錄與各項偏好；支援同帳號跨分頁即時更新。
- **完整備份還原**（`blanktime.backup/v2`，相容 `v1`）；訪客與各帳號快取隔離，登入後預覽確認才合併訪客資料。
- 主畫面圖示與名稱「Blanktime」：深色主題用淡紫玻璃時鐘、淺色主題用紫底黑玻璃時鐘（分頁圖示即時切換；手機主畫面圖示依加入當下的主題）。
- 7 套主題首屏零閃爍、跨裝置同步；Toast 支援 8 秒「復原」；快捷鍵 `1–5`／`N`／`T`／`?`。

### 今天、行事曆與每週工作表
- **今天**：最上方為優先順序四象限＋即將到期（上下＝使用者設定的重要程度，可填占總成績 % 換算；左右＝緊急度＝剩餘時間扣掉預估工作量〔可填 0 分鐘〕；「✥ 調整位置」視窗可滑鼠／觸控上下左右拖動或方向鍵調整〔左右為手動緊急度，快到期時自動改回依期限計算〕，按儲存才記錄，Esc／✕ 放棄，可恢復或套用建議值；事項依數值擺放，同位置 2–3 筆錯開疊放、4 筆以上合成一個並標「＋數量」，滑鼠移上去列出該處所有事項，點擊重疊處可選擇；手機點一下列出該處事項且點到的排第一），其下 4 格狀態摘要（手機收合成 1 行）、今日待複習／待學習、24 小時內緊急到期條、同時段分組、考試過後自動完成、自動讀書時段「移到下一個空檔」、依類別動態表單與草稿暫存。
- **讀書計畫**：一鍵安排本週到星期六（已排時段保留並記住進度，下週接續不重複；整數小時、同科每次 ≤ 2h／每日 ≤ 3h、1 小時可合排 2 課、1–2h 區塊分散早午晚、自建待辦／作業／報告每次連續 ≤ 2 小時、過長的分天排、非隔天前到期時一天最多 2 項、待安排項目註明具體原因、每日保留 ≥ 30 分鐘空白彈性時間、觀念完成時讀書時段自動完成、照章節順序或弱章優先、支援跨凌晨作息），可撤銷或清除尚未開始的自動排程；AI 排程指令與 `.json` 匯入匯出；各科學習健康卡（摘要，點課程名稱進入課程頁調整逐章熟悉度）。
- **月曆**：考試／作業／報告自動顯示；TaiwanCalendar 免費節日同步＋2000–2035 離線年表；`.ics`／`VTODO` 匯出、Google 日曆連結、`.ics` 匯入（UID 去重預覽）；瀏覽器提醒。
- **課表匯入精靈**：新建／更新／NCU 查詢、整點或實際鐘點、追加／合併／取代三模式並保留教材連結。
- **每週工作表**：依作息動態時間軸、96px 格高、現在時間線、點空白格新增、滑鼠拖曳未開始事項到其他空檔（5 分鐘對齊、跨天、衝突／過去／超過期限不可放、可復原）、調停課與撤銷、自動安排本週空格；手機預設單日檢視。

### 教材與學習
- **三層架構**：我的課程 → 課程頁（`章節與熟悉度｜筆記`）→ 逐觀念閱讀頁。
- **章節資料夾**：建立／排序／改名、拖曳與 `Ctrl`/`Cmd` 多選批次拖曳，連動資料夾模擬考、速查表與題目複習。
- **課程整合搜尋**：觀念、章節、筆記（含 `#標籤`）、考試與作業。
- **類 Obsidian 筆記**：編輯／預覽／分欄、`==高亮==`、待辦、Callout、表格、MathJax、`#tag`、`[[雙向連結]]`、SVG 嵌入、從章節匯入、`.md` 匯入匯出；沒有教材也能先寫。
- **逐觀念閱讀**：段落跳讀導覽、公式／表格／安全 SVG、驗證題答對即記為理解（同步完成對應讀書時段；答錯不進錯題本，錯題本只收模擬考答錯）、單課 AI 求助指令一鍵複製。
- **AI 教材匯入**：直接匯入 `.json`/`.txt` 或產生整理指令（可選產出方式：讓 AI 先問、自動排程每 10 分鐘一批、手動逐批）；每批 ≤ 8 課；已存在課程預設安全合併。
- **主動回憶**：錯題本（連對 2 次畢業）、收藏、鄰近章節／資料夾／錯題／到期模擬考、3 分鐘 5 題快刷、標準 SM-2、答錯回看觀念後返回、可列印重點速查表。
- 純本地 MathJax 3.2.2 與白名單 SVG，離線零外部請求。

### 原版窗邊番茄鐘
完整保留 18 份風景素材、城市、日夜、雨滴、聲音與統計；與頂列共用單一倒數狀態；選配課程自動綁定、Open-Meteo 即時天氣（離線退回晴天）與桌面通知。

## AI Skills（解耦式，在外部 AI 對話中使用）

| Skill | 路徑 | 產出 |
|---|---|---|
| 教材教練 | `skills/blanktime-study-coach/` | `blanktime.study-package/v1` 逐觀念教材包（驗證器 `scripts/validate-package.cjs`，`--audit` 印品質提醒、`--strict` 擋明顯縮水敷衍）；階段一確認後，平台方案有排程功能（多為付費）可每 10 分鐘自動產出一批、上一批未完成則順延；無則每輪「繼續」手動一批，不一次做多批 |
| 課表查核 | `skills/blanktime-course-schedule/` | `blanktime.schedule/v1` 課表（驗證器 `scripts/validate-schedule.cjs`） |
| 每週空格排程 | `skills/blanktime-weekly-planner/` | 先做考前可行性診斷，再產出 `events`-only `blanktime.schedule/v1` |

公開資料來源與離線降級細節見 [`references/calendar-sources.md`](references/calendar-sources.md)。

## 驗證狀態與限制

- **已驗證**（2026-12-08）：Node 自動化測試全數通過；18 份瀏覽器回歸頁於離線 CSP 環境、7 主題 × 1200px／390px 通過（零溢出、零 Console 錯誤、零外部請求）；單機真實 Google 登入、Supabase 讀寫、同電腦雙客戶端同步、TaiwanCalendar 與 Open-Meteo 實連為 `6f28be3` 時驗收。
- **尚未實機驗收**：第二 Google 帳號、實體手機觸控、雙實體裝置跨網同步、長時間專注結算、匯入 `.ics` 後的手機系統通知（390px 結果皆為桌面模擬）。
- **功能邊界**：關閉網頁後無推播（可匯出 `.ics` 交給手機行事曆）；無站內即時 AI 批改；`Nager.Date` 不支援台灣，離線年表僅供參考；訪客清除瀏覽器資料會遺失內容。

## 開發與測試

```bash
python -m http.server 8765          # 一般預覽 http://127.0.0.1:8765/
python scripts/preview-offline.py   # 離線 CSP 預覽 http://127.0.0.1:8766/
python scripts/preview-auth.py      # 本機真實登入驗收（僅綁 127.0.0.1）
```

**Node 測試**（零外部依賴；`cloud-sql.test.cjs` 需另裝 `@electric-sql/pglite`）：

```bash
for f in scripts/*.test.cjs; do node "$f" || echo "FAIL $f"; done
node scripts/check.cjs
node modules/learning/tests/core.test.js
node modules/learning/tests/figures.test.js
node skills/blanktime-course-schedule/scripts/validate-schedule.cjs skills/blanktime-course-schedule/examples/sample-schedule.json
```

**瀏覽器回歸頁**：啟動預覽後開啟 `scripts/*.test.html`（共 18 份）。

## 發布

由 `main` 根目錄發布 GitHub Pages。倉庫只含程式碼、自託管資源與自編範例；`cloud/config.json` 僅含公開 publishable key。`modules/learning/backend/` 僅供參考，不在 Pages 執行。

- 原版窗邊番茄鐘：https://github.com/Barry3687/Pomodoro_Technique_Vibe_Coding
- 原版逐觀念學習：https://github.com/Barry3687/stepwise-learning
