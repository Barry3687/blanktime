# 留白日程 · Blanktime 系統架構說明

留白日程採用 **「純前端靜態 SPA ＋ 解耦式 AI Skills ＋ 離線優先本機儲存 ＋ 選配免費私有雲端」** 架構。網站直接由 GitHub Pages 提供靜態頁面，不需要自建後端伺服器、不串接付費模型 API，原始講義與個人隱私資料也不會上傳至網站伺服器。

---

## 一、系統總覽架構圖

![留白日程 Blanktime 系統架構圖](architecture-overview.svg)

> 簡報用原檔：[`references/architecture-overview.svg`](architecture-overview.svg)（1280×720 16:9 向量圖，可直接放入投影片不失真）。

### Mermaid 可編輯版本

```mermaid
flowchart LR
  subgraph AI["外部免費 AI 對話層（解耦式 Skills，零付費 API）"]
    direction TB
    S1["教材教練 Skill<br/>skills/blanktime-study-coach/"]
    S2["課表查核 Skill<br/>skills/blanktime-course-schedule/"]
    S3["每週排程 Skill<br/>skills/blanktime-weekly-planner/"]
  end

  subgraph SPA["留白日程 Web SPA（GitHub Pages · 純靜態前端）"]
    direction TB
    subgraph UI["UI 介面與互動層"]
      U1["今天與四象限<br/>planner.js / insights.js"]
      U2["月曆與每週工作表<br/>weekly.js / courses.js"]
      U3["三層教材、筆記與 SM-2<br/>learning-ui.js / lesson.js / course-notes-ui.js"]
      U4["原版窗邊番茄鐘與設定<br/>modules/pomodoro/ / settings.js"]
    end

    subgraph CORE["核心演算法與安全守門層（純函式可跑 Node 測試）"]
      C1["排程與優先核心<br/>planner-core.js / insights-core.js"]
      C2["匯入驗證與安全白名單<br/>package-validator.js / svg-safety.js / package-files.js"]
      C3["學習引擎與本地排版<br/>learning-core.js / local-math.js / ics-core.js"]
    end

    subgraph STORE["離線優先本機儲存層"]
      D1["帳號隔離快取與生命週期<br/>storage.js / data.js / course-state.js"]
      D2["空間健康與備份還原<br/>storage-health.js / backup-core.js"]
    end

    UI --> CORE
    CORE --> STORE
  end

  subgraph EXT["外部免費雲端與公開資料（選配 · 離線自動降級）"]
    direction TB
    SUPA["Supabase 免費私有同步<br/>Google OAuth · RLS · CAS<br/>5 種 kind：course / progress / mastery / timer / schedule"]
    PUB["免費公開資料源（免憑證）<br/>TaiwanCalendar 節日 → 離線年表兜底<br/>Open-Meteo 天氣 → 離線退回晴天"]
  end

  UI -- "一鍵複製整理／排程指令" --> AI
  AI -- "結構化 JSON / .zip" --> C2
  STORE <-- "版本比對＋CAS 雙向同步" --> SUPA
  PUB -. "公開快取（離線降級）" .-> CORE
```

---

## 二、核心資料流與安全機制

![留白日程 Blanktime 核心資料流圖](architecture-dataflow.svg)

> 簡報用原檔：[`references/architecture-dataflow.svg`](architecture-dataflow.svg)（1280×720 16:9 向量圖）。

### 流程一：解耦式 AI 教材匯入與學習連動閉環

```mermaid
sequenceDiagram
  actor User as 使用者
  participant AI as 外部 AI 對話（ChatGPT／Gemini／Claude）
  participant Gate as 網站本地守門層（package-files / validator / svg-safety）
  participant Store as 本機儲存（data.js / storage.js）
  participant Learn as 逐觀念閱讀頁（lesson.js / local-math.js）
  participant Plan as 行程與複習引擎（planner-core / study-session）

  User->>AI: 貼上網站產生的整理指令＋自備教材（原檔不上傳網站）
  AI-->>User: 產出 blanktime.study-package/v1 JSON 或 .zip
  User->>Gate: 匯入單檔／多檔／.zip（瀏覽器本地解壓）
  alt 驗證失敗（截斷／欄位缺漏／SVG 違規）
    Gate-->>User: 攔截並產生白話一鍵修正指令
  else 驗證通過
    Gate-->>User: 顯示章節新增／更新／保留預覽
    User->>Store: 確認後安全合併並保留既有進度與筆記
    User->>Learn: 閱讀觀念（自託管 MathJax 3.2.2＋安全 SVG）並答對四選一
    Learn->>Store: 寫入理解進度與 SM-2 複習紀錄
    Learn->>Plan: 觸發 completeConcept 自動連動
    Plan->>Store: 對應讀書時段自動標記 ✓ 已完成（含晚做完與雙單元卡）
  end
```

### 流程二：離線優先與跨裝置雲端同步（CAS 省流量）

```mermaid
flowchart LR
  A["使用者操作（排程／閱讀／筆記／番茄鐘）"] --> B["storage.js 本機即存<br/>訪客／各 Google 帳號命名空間隔離"]
  B --> C["同裝置跨分頁即時事件同步"]
  B --> D["storage-health.js<br/>5 MB 用量分項估算／80% 警告／備份提醒"]
  B --> E{"是否已登入 Google？"}
  E -- "否（訪客模式）" --> F["純離線完整運作<br/>可匯出 blanktime.backup/v2"]
  E -- "是（正式網址）" --> G["cloud-app.js 同步排程<br/>先比對版本號、純筆記 10 秒防抖上傳"]
  G --> H["Supabase RLS ＋ CAS 樂觀鎖<br/>5 種固定 kind 向下相容"]
  H -- "30 天垃圾桶／永久清除防復活" --> B
```

---

## 三、主要模組與檔案職責對照

| 分層 | 代表檔案／目錄 | 核心職責 |
|---|---|---|
| **入口與外觀** | `index.html`、`assets/app.js`、`assets/themes.js`、`assets/themes.css`、`assets/site.css` | 單頁應用框架、4 套零閃爍主題同步、鍵盤快捷鍵、桌面與 390px 手機版面 |
| **排程與行事曆** | `assets/planner-core.js`、`assets/planner.js`、`assets/weekly.js`、`assets/courses.js`、`assets/ics-core.js` | 四象限、動態作息每週工作表（96px/hr＋滑鼠拖曳）、留白規則排程、1h 雙單元、跨凌晨、觀念連動完成、`.ics` 匯出入 |
| **教材、筆記與複習** | `assets/learning-core.js`、`assets/learning-ui.js`、`modules/learning/assets/js/lesson.js`、`assets/course-notes-ui.js`、`assets/study-session.js` | 三層課程架構、章節資料夾、類 Obsidian Markdown 筆記、逐觀念閱讀、SM-2 間隔複習、模擬考與錯題本 |
| **安全驗證與排版** | `assets/package-validator.js`、`skills/blanktime-study-coach/scripts/svg-safety.js`、`assets/package-files.js`、`assets/local-math.js` | JSON 嚴格驗證、DOM 重建 SVG 白名單防 XSS、瀏覽器本地 `.zip` 解壓、自託管 MathJax 3.2.2 零外部請求 |
| **儲存、備份與同步** | `assets/storage.js`、`assets/storage-health.js`、`assets/data.js`、`assets/course-state.js`、`assets/backup-core.js`、`assets/cloud-app.js`、`cloud/client.js`、`cloud/schema.sql` | 帳號隔離快取、5 MB 空間監控、30 天垃圾桶與防復活、`blanktime.backup/v2`、Supabase RLS＋CAS 省流量同步 |
| **原版番茄鐘與公開資料** | `modules/pomodoro/`、`assets/holidays.js`、`assets/holiday-dates.js` | 原版 18 景窗邊番茄鐘（頂列共時）、TaiwanCalendar 節日與 2000–2035 離線年表、Open-Meteo 天氣離線退回晴天 |
| **解耦式 AI Skills** | `skills/blanktime-study-coach/`、`skills/blanktime-course-schedule/`、`skills/blanktime-weekly-planner/` | 供外部免費 AI 執行的三套標準化指令、格式規範與離線驗證腳本 |
| **自動化驗證** | `scripts/check.cjs`、`scripts/*.test.cjs`、`scripts/*.test.html`、`scripts/run-browser-tests.cjs`、`scripts/preview-offline.py` | 30+ 支零依賴 Node 核心測試、21 份離線 CSP 無頭瀏覽器回歸頁（4 主題 × 1200px／390px） |
