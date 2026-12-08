# blanktime.schedule/v1

根物件為 `format`、`courses`、`events`，可選 `academicMarks`、`calendarPrefs`。不寫姓名、學號、原始截圖或其他個人欄位。網站沿用既有 schedule 同步，不新增 Supabase kind；查詢站為動態頁面，不假設任何未驗證的 API。

## 時間

- 預設整點排程，依該校節次對齊；同日相鄰節次且同教室才合併，跨日、不連續或不同教室拆開。
- 「學校實際鐘點」依官方鐘點表以 5 分鐘倍數輸出並附來源，例如中大第 2–4 節為 09:00–11:50（整點為 09:00–12:00）。

### 中大整點映射

使用者確認的網站整點化規則，不是校方實際鐘聲時間。

| 節次 | 時間 | 節次 | 時間 |
|---|---|---|---|
| 1 | 08:00–09:00 | 7 | 15:00–16:00 |
| 2 | 09:00–10:00 | 8 | 16:00–17:00 |
| 3 | 10:00–11:00 | 9 | 17:00–18:00 |
| 4 | 11:00–12:00 | A | 18:00–19:00 |
| Z | 12:00–13:00 | B | 19:00–20:00 |
| 5 | 13:00–14:00 | C | 20:00–21:00 |
| 6 | 14:00–15:00 | D | 21:00–22:00 |

查詢字串 `1-2` 為週一第 2 節；`1-2, 1-3, 1-4` 合併為週一 09:00–12:00。週日為 0、週一至週六為 1–6。先確認查詢站當下的欄位表示法再轉成 `{weekday, period, room}`。驗證器的 `mergePeriods(slots)` 可合併已核對節次，遇到未知節次會報錯。

## courses

- 必填：`id`、`title`、`weekday`、`start`、`end`、`from`、`to`。
- 選填：`code`（≤ 80 字元）、`professor`、`room`、`linkedCourseId`（各 ≤ 200 字元）、`exceptions`（日期陣列，預設 `[]`）、`skipHolidays`（預設 `true`）。
- 時間為同一天的 5 分鐘倍數且結束晚於開始。`from`／`to` 為官方校曆的實際教學範圍（YYYY-MM-DD），不從學期編號猜。
- `code` 以截圖為準：中大課號與班別組成「課號-班別」（如 EE2001-B），無分班不加 `-*`；其他學校保留原課號，不虛構班別。
- 同課號的不同時段各有唯一固定 `id`（由學期與流水號產生，不含姓名學號）。未連結教材時 `linkedCourseId` 留空；多位教師用「、」連接，只寫授課教師。

## 停課與補課

- 停課不補：只在受影響時段課程的 `exceptions` 加原日期。
- 調課：原日期加 `exceptions`，並在 `events` 建一筆 `type: "class"` 補課，含 `id`、`title`、`code`、`professor`、`room`、`linkedCourseId`、`date`、`start`、`end`、`includeCalendar:false`、`includeMatrix:false`、`rescheduledFrom:{courseId,date}`。原日期須符合原課星期與學期範圍；沒有公告或使用者確認就不建。

## 校曆標註

`academicMarks`：`winterStart`、`winterEnd`、`summerStart`、`summerEnd`（YYYY-MM-DD 或空字串）；`calendarPrefs`：`showTaiwanHolidays`、`autoSync`。兩者可附 `updatedAt` 毫秒時間戳。只輸出有官方來源的日期；假期節點只供顯示，不自動產生停課。

## 匯入模式（交付時明確告知）

- **追加新項目**：全部用新的唯一 ID；只有 events 的每週排程用此模式。
- **依 ID 合併更新**：同 ID 原地更新，網站保留未異動課程的綁定、停課例外與個人事項。增量檔含補課時，一併附對應課程與原日期例外，讓檔案能獨立驗證。
- **取代本學期固定課表**：提供退選後的完整課表；個人事項與教材由網站保留，未異動項目沿用原 ID、教材連結與停課例外。

網站「複製目前課表 JSON」只含固定課表（events 為空），交付增量時不需重建個人事項。

## 驗證

`node skills/blanktime-course-schedule/scripts/validate-schedule.cjs <輸出.json>` 與網站共用欄位白名單與時間規則，並額外拒絕 `-*` 尾碼。通過後仍須核對來源、學期、教室、時間與停補課。
