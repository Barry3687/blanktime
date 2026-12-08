---
name: blanktime-course-schedule
description: Convert a university timetable screenshot, text, or CSV into verified Blanktime schedule JSON. Look up official academic dates and missing class information, including the NCU details flow. Supports new schedules, additions, drops, and timetable changes.
---

# 大學課表整理與留白日程匯入

1. **讀截圖**：從截圖、文字或 CSV 取得課名、星期、起訖、教室、教師與課號；學校或學期不明才問。學生姓名、學號絕不寫進任何輸出，也不把原始截圖送到查詢站或公開倉庫。
2. **查校曆**：依 [校曆與課程查核](references/lookup-workflow.md) 查官方校曆核對教學起訖，只加入有官方來源的假期節點、停補課與考週。
3. **缺欄位才查課**：缺教室、明確起訖或只有節次代碼時，依同一份查核流程補查（含中央大學詳細頁流程）。課號以截圖為準；查不到的教室／教授留空，請使用者匯入後補填；必填時間或學期無法確定時列為待查，只交付可驗證的課程。
4. **輸出**：依 [課表格式](references/schedule-format.md)。預設整點排程；使用者選「學校實際鐘點」時依官方鐘點表以 5 分鐘倍數輸出並附來源。
5. **加退選／微調**：先讀網站「複製目前課表 JSON」，只改受影響課程，保留其他 `id`、`linkedCourseId`、`exceptions`。只給異動列時指定「依 ID 合併更新」；退選要給完整課表並指定「取代本學期固定課表」。
6. **交付**：執行 `node skills/blanktime-course-schedule/scripts/validate-schedule.cjs <輸出.json>`，提供通過驗證的 UTF-8 JSON，並摘要課號／課名／教師／地點／時間、鐘點模式與來源、缺漏與匯入模式。使用者從「行事曆 → 匯入課表」或「每週工作表 → 匯入與管理課表」預覽確認；未經授權不代為提交。

[自編範例](examples/sample-schedule.json)只供核對格式。流程只用免費公開資料與本機驗證。
