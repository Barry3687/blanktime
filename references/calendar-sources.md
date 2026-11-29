# 節日與即時天氣：來源、範圍與離線備援

查核日期：2026-11-29。僅作月曆標註，不代替校方停課公告，不自動寫入課表 exceptions。內建基本節日不代表每年歷史法規或未來官方補假。

## 免費線上節日

- [TaiwanCalendar 原始資料](https://github.com/ruyut/TaiwanCalendar)：資料取自政府行政機關辦公日曆。先讀 GitHub data 年度清單，再下載 `https://cdn.jsdelivr.net/gh/ruyut/TaiwanCalendar/data/{year}.json`。只採 isHoliday 為 true 且 description 非空的列，不把所有週末列為節日。已公告年度自動可用；未公告年度不猜官方連假。
- [Nager.Date 官方來源](https://github.com/nager/Nager.Date/tree/main/src/Nager.Date/HolidayProviders)：先以 `https://date.nager.at/api/v3/AvailableCountries` 檢查 TW，再查 `https://date.nager.at/api/v3/PublicHolidays/{year}/TW`。目前官方 provider 清單沒有 Taiwan；因此不能承諾提供2000–2016或2028以後台灣補假。未支援、無資料、逾時均保留離線基本年表，不假裝同步成功。
- 年度資料快取 `blanktime:holiday-cache:v1` 僅存本機，24小時後可重新同步；失敗年度15分鐘內不反覆請求，之後可背景重試；手動重試會刷新來源清單，年度資料與清單24小時到期更新。公開節日請求不附登入資訊或私人資料。

## 內建2000–2035基本年表

`assets/holiday-dates.js` 為靜態年表，無執行期網路或農曆套件依賴。`node scripts/generate-holiday-dates.cjs` 以 Node ICU Chinese calendar（Asia/Taipei）產生除夕、春節初一至初三、端午與中秋，閏月不視為節日；清明按逐年4/4或4/5表列。固定日期含元旦、和平紀念日、兒童節、勞動節、教師節、國慶日、光復紀念日及行憲紀念日。使用現代節日名稱方便規劃，不回推為當年法定休假。

- [香港天文台公曆與農曆對照表](https://www.hko.gov.hk/tc/gts/time/conversion.htm)（同為UTC+8，供日期核對；2035清明4/5）。
- [2026人事行政總處辦公日曆](https://www.dgpa.gov.tw/uploads/dgpa/files/202510/115%E5%B9%B4%E8%BE%A6%E5%85%AC%E6%97%A5%E6%9B%86%E8%A1%A8-2.pdf)。
- [2027核定公告](https://www.dgpa.gov.tw/information?pid=12983&uid=82)（連續假期表及日曆附件）。

既有2026–2027明確補假保留；除夕前一日明示為春節連假，不誤標除夕。線上資料可用時按官方年度標註優先。手動同日同類假日去重。academicMarks只標記寒暑假起訖，skipHolidays仍僅依核對後的手動holiday事項，不把內建／同步假日一律套入所有學校。

## 免費即時天氣

[Open-Meteo官方文件](https://open-meteo.com/en/docs)及[免費使用說明](https://github.com/open-meteo/open-meteo)：非商業用途免API Key，未開啟商業方案或綁卡。固定東京、紐約、首爾座標，current=weather_code；依需求WMO>=51顯示雨天，其餘晴天。30分鐘本機快取，離線退回晴天；服務未保證隨時可用，網站不自動購買替代服務。

`scripts/preview-offline.py` 在測試HTML加入明確離線旗標，並用CSP封鎖外部連線；節日與auto天氣在發送請求前即停止外連，避免封鎖噪音。正式版仍保留navigator.onLine檢查、逾時與錯誤處理，不回報未捕獲錯誤。MathJax永遠使用自託管本地資源，與上述公開資料服務無關。
