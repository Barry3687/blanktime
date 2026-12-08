# blanktime.schedule/v1

這是留白日程匯入格式。根物件為 format、courses、events，可選填 academicMarks 與 calendarPrefs；不寫姓名、學號、原始截圖與其他個人欄位。網站採既有 schedule 同步，不新增 Supabase kind。查詢來源 https://ncucf.zetaraku.dev/ 是動態課程查詢；不假設任何未驗證的 API。

## 整點與實際鐘點

預設整點排程。使用者選「學校實際鐘點」時，依該校官方鐘點表，以 5 分鐘倍數輸出並在摘要附來源。同教室連堂可合併，例如中大實際鐘點 09:00–11:50；採整點則為 09:00–12:00。其他學校依其自身節次鐘點表對齊。

### 中大整點映射

下表是使用者確認的網站排程整點化規則，並非宣稱校方實際上下課鐘聲時間。

| 節次 | 排程時間 |
|---|---|
| 1 | 08:00–09:00 |
| 2 | 09:00–10:00 |
| 3 | 10:00–11:00 |
| 4 | 11:00–12:00 |
| Z | 12:00–13:00 |
| 5 | 13:00–14:00 |
| 6 | 14:00–15:00 |
| 7 | 15:00–16:00 |
| 8 | 16:00–17:00 |
| 9 | 17:00–18:00 |
| A | 18:00–19:00 |
| B | 19:00–20:00 |
| C | 20:00–21:00 |
| D | 21:00–22:00 |

查詢字串 `1-2` 表示週一第2節；`1-2, 1-3, 1-4` 合併為週一09:00–12:00。週日為0，週一至週六為1–6。先核對查詢站當下的時段欄位表示法，再轉成 `{weekday, period, room}` 清單；不假設 classTimes 在所有版本都有相同巢狀結構。

同日相鄰節次且同教室合併，跨日／不連續／不同教室拆開。code 以使用者選課截圖為準；中大課號與班別分欄時組成「課號-班別」，無分班星號不附在課號尾端，其他學校保留其原有課號，不虛構班別。不同上課時段共用 code，id 各自唯一且固定，以學期與流水號產生，禁止包含姓名或學號。驗證器匯出 mergePeriods(slots)，可合併已查核的標準化節次；遇到未知節次會報錯，不猜。

## courses 欄位

id、title、weekday、start、end、from、to 必填；code（≤80字元）、professor、room、linkedCourseId（各≤200字元）、exceptions（日期陣列，預設[]）、skipHolidays（布林，預設true）選填。code 例 EE2001-B。時間必須是同一天5分鐘倍數，結束晚於開始。from/to 為該校官方校曆查核的實際教學範圍（YYYY-MM-DD）；學校學期不明先問，日期有歧義再確認，不由學期編號猜日期。資料清楚就採用；缺教室、明確起訖或只有節次才查課，查不到的教室或教授留空並於網站補填。未連結教材時 linkedCourseId 留空。教師多人時用「、」串接已查核姓名；僅允許授課教師姓名，不可抄學生姓名。

## 停課與補課

停課不補課只在該時段課程的 exceptions 加上原上課日期，不建立事件。若原來同一課號有不同時段，需針對公告影響的時段分別處理。

調課時，原日期加 exceptions，events 建立 type=class 的單次補課：id、title、code、professor、room、linkedCourseId、date、start、end、includeCalendar:false、includeMatrix:false、rescheduledFrom:{courseId:原課表id,date:原上課日期}。原日期必須符合原課的星期與學期範圍。補課時間同樣5分鐘倍數；沒有公告或使用者確認就不建立。

## 校曆標註與週期更新

根物件可附 academicMarks（winterStart、winterEnd、summerStart、summerEnd 為 YYYY-MM-DD 或空字串）及 calendarPrefs（showTaiwanHolidays、autoSync 布林值，可選）。兩者可附 updatedAt 毫秒時間戳。只輸出有官方來源的日期。寒暑假節點只供顯示，明確適用的停課與補課才進入 exceptions／events。統一考期可另作事項或在摘要提醒。

- 追加新項目：課程與事項用唯一 ID；只有 events 的每週排程可用此模式。
- 依 ID 合併更新：同 ID 原地更新。保留未異動課程的 id、linkedCourseId、exceptions 和個人 events；原綁定與停課例外會由網站保留。增量檔案如含補課，附上對應課程與原日期例外供獨立驗證。
- 取代本學期固定課表：提供含退選結果的完整固定課表。既有個人事項與教材包由網站保留，空教材連結可依課號或課名沿用。保留未異動項目的 ID、教材連結與停課例外。

明確告知使用者要選哪個模式。網站輸出的既有課表 JSON 僅包含固定課表，events 在這份匯出中為空，因此交付增量時不需從其他來源重建個人事項。

## 驗證與預覽

執行 `node skills/blanktime-course-schedule/scripts/validate-schedule.cjs <輸出.json>`。驗證器與網站共用課表欄位白名單與時間規則，Skill 輸出額外拒絕無分班尾碼 -*。勿將學生姓名學號放入欄位值。驗證通過後仍須核對來源、學期、教室、時間及停補課。使用者可從月曆或每週工作表開課表精靈，檢查後再確認匯入。
