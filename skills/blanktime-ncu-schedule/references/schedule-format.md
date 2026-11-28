# blanktime.schedule/v1

這是留白日程匯入格式。根物件只有 format、courses、events；不寫姓名、學號、原始截圖與其他個人欄位。網站採既有 schedule 同步，不新增 Supabase kind。查詢來源 https://ncucf.zetaraku.dev/ 是動態課程查詢；不假設任何未驗證的 API。

## 整點節次映射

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

同日相鄰節次且同教室合併，跨日／不連續／不同教室拆開。code 填「課號-班別」，班別星號需保留。不同上課時段共用 code，id 各自唯一且固定，以學期與流水號產生，禁止包含姓名或學號。驗證器匯出 mergePeriods(slots)，可合併已查核的標準化節次；遇到未知節次會報錯，不猜。

## courses 欄位

id、title、weekday、start、end、from、to 必填；code（≤80字元）、professor、room、linkedCourseId（各≤200字元）、exceptions（日期陣列，預設[]）、skipHolidays（布林，預設true）選填。code 例 EE2001-B。時間必須是同一天5分鐘倍數，結束晚於開始。from/to 為使用者確認的 YYYY-MM-DD；不要由學期編號猜日期。未連結教材時 linkedCourseId 留空。教師多人時用「、」串接已查核姓名；僅允許授課教師姓名，不可抄學生姓名。

## 停課與補課

停課不補課只在該時段課程的 exceptions 加上原上課日期，不建立事件。若原來同一課號有不同時段，需針對公告影響的時段分別處理。

調課時，原日期加 exceptions，events 建立 type=class 的單次補課：id、title、code、professor、room、linkedCourseId、date、start、end、includeCalendar:false、includeMatrix:false、rescheduledFrom:{courseId:原課表id,date:原上課日期}。原日期必須符合原課的星期與學期範圍。補課時間同樣5分鐘倍數；沒有公告或使用者確認就不建立。

## 驗證與預覽

用 scripts/validate-schedule.cjs 驗證；直接引用專案 assets/planner-core.js，規則與網站一致，並額外拒絕非課表欄位以避免學生個資混入。驗證不證明網路資料正確，仍須人工核對學期、教師、時段、教室、停課及補課。通過後才交付 JSON，使用者仍可在網站預覽後決定匯入。

## 查詢入口實測補充

2026-11-29 已以瀏覽器確認查詢頁提供課程名稱、授課教師、課號、上課時段等篩選與「上課時段／教室」結果欄；課號包含班別星號。文字擷取可能為空，應用瀏覽器讀取。頁面更新日期不等於學期證據，仍須核對學期；教室可能未列出，缺漏不可推定。網站原始碼連結：https://github.com/zetaraku/NCU-Course-Finder-v6 。
