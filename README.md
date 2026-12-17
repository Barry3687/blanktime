# 留白日程 · Blanktime

線上網站：https://barry3687.github.io/blanktime/  
Demo 影片：https://youtu.be/PpvAv0sBklg

![「今天」頁：日期與三組數字、今日時間表與空檔留白（暮光紫藤主題）](docs/screenshots/today.png)

<table>
  <tr>
    <td width="40%"><img src="docs/screenshots/calendar-week.png" alt="每週工作表：固定課表、期限與讀書時段"></td>
    <td width="40%"><img src="docs/screenshots/lesson.png" alt="逐觀念閱讀頁：MathJax 與黑底白線 SVG 圖解"></td>
    <td width="20%"><img src="docs/screenshots/mobile-today.png" alt="手機版「今天」頁（文具白主題）"></td>
  </tr>
  <tr>
    <td>每週工作表</td>
    <td>逐觀念閱讀</td>
    <td>手機版（文具白）</td>
  </tr>
</table>

截圖內容皆為示範資料（標「範例」）。

> 老師您好：精簡版說明（是什麼、AI 怎麼用、5 分鐘試用）請見 [給老師的說明.md](給老師的說明.md)。

把學期課表、行事曆、每週工作表、讀書計畫、逐觀念教材、SM-2 主動回憶模擬考、課程 Markdown 筆記與原版窗邊番茄鐘整合在同一個滿版工作空間。4 套非綠色深／淺主題（暮光紫藤〔預設〕、墨黑、文具白、淺灰；舊主題設定自動對應）。全站免費，不使用付費 API，原始講義與個人資料不上傳、不提交公開倉庫。

## 系統架構

```mermaid
flowchart LR
  A["1. 外部 AI 對話<br/>ChatGPT / Gemini / Claude<br/>套用 3 套 Skills"] -->|"匯入 JSON / .zip<br/>（原檔不上傳）"| B["2. 網站驗證與預覽<br/>格式檢查・SVG 白名單"]
  B -->|"確認後寫入"| C["3. 留白日程網站<br/>課表・排程・教材・筆記・番茄鐘"]
  C -->|"本機即存（離線可用）"| D["4. 瀏覽器本機儲存<br/>帳號隔離・備份還原"]
  D <-->|"選配 Google 登入"| E["5. 免費雲端同步<br/>Supabase RLS・防衝突"]
```

- **解耦式 AI**：網站不串付費 API、不上傳原始講義；AI 產出 JSON 須經網站檢查與預覽確認才寫入。
- **離線優先**：免登入即可使用，公式靠自託管 MathJax 本地排版；節日與天氣斷網自動降級。
- 更多流程圖、學習連動說明與目錄一覽見 [`references/architecture.md`](references/architecture.md)。

## 功能

| 區塊 | 重點 |
|---|---|
| **今天** | 今日時間表與空檔「留白」、優先順序四象限、「下一個」要做的事與今天要學的觀念 |
| **行事曆** | 月曆＋每週工作表；考試／作業自動顯示、台灣節日、`.ics` 匯入匯出、拖曳改期、課表匯入精靈 |
| **讀書計畫** | 三步驟自動排本週讀書時段：整數小時、同科每次 ≤ 2 小時、每天保留 ≥ 30 分鐘空白；排不下的明列出來 |
| **教材與學習** | AI 整理的逐觀念教材、公式與安全 SVG 圖解、驗證題、錯題本、SM-2 模擬考、類 Obsidian 課程筆記 |
| **番茄鐘** | 完整保留原版窗邊番茄鐘：18 份風景、日夜、雨聲、統計，與頂列共用倒數 |
| **帳號與同步** | 免登入即可用；選配 Google 登入跨裝置同步、完整備份還原、離線開啟、可加到手機主畫面 |

4 套深／淺主題（暮光紫藤〔預設〕、墨黑、文具白、淺灰），快捷鍵 `1–5`／`N`／`T`／`?`。每項功能的細節與規則見 [`docs/features.md`](docs/features.md)。

## AI Skills（在外部 AI 對話中使用）

網站不串接任何模型 API。把 `skills/` 裡的 Skill 交給 ChatGPT、Gemini 或 Claude，AI 產出 JSON，網站檢查並預覽確認後才寫入。

| Skill | 路徑 | AI 做的事 |
|---|---|---|
| 教材教練 | `skills/blanktime-study-coach/` | 把講義、影片或課本拆成逐觀念教材包（附驗證器） |
| 課表查核 | `skills/blanktime-course-schedule/` | 查校曆與課程頁，整理成可匯入的課表 |
| 每週空格排程 | `skills/blanktime-weekly-planner/` | 先診斷考前排不排得下，再排本週讀書時段 |

## 驗證狀態與限制

- **已驗證**（自動化測試 2026-12-17）：Node 自動化測試全數通過；22 份瀏覽器回歸頁（含真的關掉伺服器的離線開啟）於離線 CSP 環境（本機 Chrome 無頭模式）、4 主題 × 1200px／390px 通過（零溢出、零 Console 錯誤、零外部請求）；單機真實 Google 登入、Supabase 讀寫、同電腦雙客戶端同步、TaiwanCalendar 與 Open-Meteo 實連為 `6f28be3` 時驗收。
- **尚未實機驗收**：第二 Google 帳號、實體手機觸控、雙實體裝置跨網同步、長時間專注結算、匯入 `.ics` 後的手機系統通知（390px 結果皆為桌面模擬）。
- **功能邊界**：關閉網頁後無推播（可匯出 `.ics` 交給手機行事曆）；無站內即時 AI 批改；`Nager.Date` 不支援台灣，離線年表僅供參考；訪客清除瀏覽器資料會遺失內容。

## 開發與測試

```bash
python -m http.server 8765    # 本機預覽 http://127.0.0.1:8765/
node scripts/test-all.cjs     # 一鍵完整測試（Node 測試＋22 份瀏覽器回歸頁）
node scripts/stamp.cjs        # 改了頁面載入的 CSS／JS 後更新 ?v= 與離線快取清單
```

每次推送到 `main`，GitHub Actions 會自動跑同一套測試。離線 CSP 預覽、本機登入驗收、單支測試與緊急停用離線快取見 [`docs/development.md`](docs/development.md)。

## 發布

由 `main` 根目錄發布 GitHub Pages。倉庫只含程式碼、自託管資源與自編範例；`cloud/config.json` 僅含公開 publishable key。`modules/learning/backend/` 僅供參考，不在 Pages 執行。

- 原版窗邊番茄鐘：https://github.com/Barry3687/Pomodoro_Technique_Vibe_Coding
- 原版逐觀念學習：https://github.com/Barry3687/stepwise-learning
