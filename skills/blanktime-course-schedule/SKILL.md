---
name: blanktime-course-schedule
description: Convert a university timetable screenshot, text, or CSV into verified Blanktime schedule JSON. Look up official academic dates and missing class information, including the NCU details flow. Supports new schedules, additions, drops, and timetable changes.
---

# 大學課表整理與留白日程匯入

1. 先讀使用者提供的截圖、文字或 CSV，取得課名、星期、起訖、教室、教師與課號。學校與學年度／學期不明時才問。學生姓名與學號絕不抄入核對表、檔名、JSON 或日誌，不將原始選課截圖傳給查詢站或公開倉庫。
2. 主動依 [校曆與課程查核流程](references/lookup-workflow.md) 查學校官方校曆，核對實際教學起訖。查得到才加入明確寒暑假節點、全校停補課與考週，附上官方來源及適用範圍。單純假期節點不會自動產生停課例外。
3. 截圖資訊完整時只補查校曆。缺教室、缺明確起訖或只有節次代碼時才查課程系統。中央大學可用 https://ncucf.zetaraku.dev/ 依學期、流水號、課號＋班別及教師比對，點課程名稱開詳細頁逐節核對。其他學校查該校公開課程系統與官方鐘點表。課號以使用者截圖為準，不以不同學期或不同班別的詳細頁替換。無分班星號只輸出純課號，如 CO2013、TC5006；實際分班才用 EE2001-B。查不到的選填教室／教授留空，仍提供可驗證的檔案，摘要請使用者匯入後在網站補填。必填時間或學期範圍無法確定時先列為待查，僅交付可驗證的課程。
4. 依 [課表格式](references/schedule-format.md) 輸出。預設整點排程，同日相鄰節次且同教室才合併，例如中大第 2–4 節 09:00–12:00。使用者選「學校實際鐘點」時依該校官方鐘點表，以 5 分鐘倍數輸出，如 09:00–09:50 或 09:00–11:50，並附來源。其他學校依自己的節次對齊。多時段共用課號但各有穩定 ID。
5. 加退選或微調時先讀網站「複製目前課表 JSON」的輸出。只改動受影響課程，其他原有 ID、linkedCourseId、exceptions 與個人 events 完整保留。僅輸出新增／異動列就指定「依 ID 合併更新」。退選須輸出完整更新後的固定課表，並明示用「取代本學期固定課表」。交付增量時若補課引用既有課程，一併附該課程及已核對原日 exceptions，讓檔案可獨立驗證。
6. 交付前執行 `node skills/blanktime-course-schedule/scripts/validate-schedule.cjs <輸出.json>`。提供通過驗證的 UTF-8 JSON、課號／課名／教師／地點／星期時間、採用鐘點模式與來源、缺漏及匯入模式。入口為「行事曆 → 匯入課表」或「每週工作表 → 匯入與管理課表」，先預覽再確認。除非使用者授權，不代為提交。

[自編範例](examples/sample-schedule.json)只供核對格式。流程使用免費公開資料與本機驗證。
