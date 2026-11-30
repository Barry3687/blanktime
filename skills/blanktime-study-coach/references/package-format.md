# 教材包 v1

新增介接格式為 blanktime.study-package/v1，網站匯入器須明確支援該版本。使用網站「放入教材」驗證預覽後確認匯入，可選擇先由課表或手動建立的目標課程。

根層欄位

- format 固定為 blanktime.study-package/v1。
- courseId 穩定的英文小寫連字號 ID。
- title 為乾淨課名，勿塞入長副標；綁定固定課表或手動課程時網站保留原課名，教材名稱僅作副標。
- revision 正整數，更新內容時遞增。
- warnings 為來源限制的字串陣列。
- lessons 為既有循序漸進 lesson.json 結構的陣列。
- study 為章節規劃陣列，每筆包含 chapterId、mastery（A+/A/B/C/F 或 null，未評估時使用 null）及 tasks。
- tasks 每筆含 conceptId、minutes（30 或 60）、prerequisiteIds（同一教材包內且在本觀念之前的觀念 ID 陣列）。

每章含 id、title、sources、concepts。chapter ID 如 ch01-mos，觀念如 ch01-c01。跨章使用不同章節數字避免碰撞，多科並存時以 courseId 加觀念 ID 作為完整關聯鍵。

來源含 id、title、pages、pdfPages。頁碼未知時填「未標頁碼」並寫 warnings；照片用檔名及圖片序號；PPT 記錄投影片編號。sources 只列實際可讀來源。

每個觀念含 id、title、goal、prerequisites（文字陣列）、sources（來源 ID）、sections、quiz。sections 每筆含 title、blocks；origin 選填（提供時須非空字串），勿每節重複來源；collapsible 為選填布林，只有 true 才收合，正文嚴格按陣列順序。文字和 LaTeX 公式使用 text/formula 區塊，區塊內容放 text。圖片使用 image 區塊，src 為 assets/images/ 下的實際檔案路徑，並附 alt 和 caption。diagram 向下相容 bode、vector、xy；新增內嵌靜態 svg，規則如下。

quiz 含 prompt、options（四個不重複字串）、answer（0 至 3）、hint、explanations（四個字串）。答案與解析獨立於課文，UI 先隱藏，選項由網站確定性判分。文字推導只有經 AI 或人工實際批改後才能標記已批改。

至少包含先備複習、用途與直覺、公式與條件、必要推導或示範、考試精簡寫法。來源無公式時以該科目的必要定義或操作條件代替。

範例形狀見 examples/minimal-package.json，該例為自行編寫的驗收教材，僅供檢查匯入格式，正式內容須由使用者來源製作。

## 更新及進度

教材包僅更新課程內容與規劃建議。學生進度獨立儲存，鍵為 courseId、chapterId、conceptId，至少區分閱讀位置、選項作答、是否求助、是否查看解析、自評熟悉度及推導批改狀態。缺少欄位代表未提供更新，不可視為清除。重新命名維持 ID；實質替換內容時增加 revision，保留舊紀錄並提示重學。匯入相同 courseId/revision 與內容應為無變更，revision 相同但內容不同應要求核對。

PDF/PPT/照片原檔及附件不內嵌 JSON，與教材包一起保存在使用者指定私人位置。文字及公式禁止當成可執行 HTML；網站需清理 Markdown/HTML 或使用安全文字區塊。圖片亦需核對路徑及權限。


## 安全黑底白線 SVG

只有電路、場線／高斯面、幾何／座標／複數平面、波形、分布或流程看圖更清楚時，主動產出；純文字定義與計算不硬湊圖。範例：

```json
{"type":"diagram","kind":"svg","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 320 120\"><line x1=\"24\" y1=\"60\" x2=\"296\" y2=\"60\" stroke=\"#F4F4F6\"/><text x=\"160\" y=\"38\" text-anchor=\"middle\" fill=\"#F4F4F6\">示意主線</text></svg>","alt":"左右端點相連的水平主線","caption":"自編示意；正式圖解須依教材標示意義。"}
```

- 單一svg根元素，必填非空svg、alt、caption；viewBox=minX minY width height，四個有限數值且width/height>0。單張SVG最多40960 UTF-8 bytes；節點最多2048、深度最多48，不接受XML宣告、DOCTYPE、CDATA或自訂實體。
- 只允許svg、g、title、desc、defs、marker、path、line、polyline、polygon、rect、circle、ellipse、text、tspan。屬性亦為白名單：幾何座標／path／points／viewBox、靜態fill/stroke色碼、線寬／端點／虛線／透明度、transform、文字字型／對齊及marker箭頭參數。完整且網站／渲染共用的唯一規則位於[scripts/svg-safety.js](../scripts/svg-safety.js)。
- 禁止script、foreignObject、iframe、object、embed、image、use、style、a、animate*、set；禁止on*、style、href、xlink:href、src與其他未列屬性。禁止javascript:、data:、http:、https:與url(...)；唯一例外為根xmlns固定SVG命名空間（不發出網路請求），及marker-start/mid/end的url(#localId)，且須指向同張defs內有唯一id的marker。id用英文字母起首，後接英文、數字、底線、點或連字號。
- 畫布固定 #0D0E12，SVG可透明底或畫同色背景；主線#F4F4F6、輔助#8C92A4，方向以藍#58A6FF強調；必要時以柔灰綠p+、鋼藍n+、灰藍Gate、淺霧藍SiO₂語意色塊區分結構，仍須有文字標籤。fill/stroke使用#hex、none或支援的靜態顏色，字體使用本機字型；不要加入CSS或外部字型。標籤清楚、留白足、不重疊；手機等比縮放，避免大量細小文字。
- 網站與本機驗證器拒絕不合規圖；渲染端再驗證、DOMParser解析並以createElementNS逐節點重建，內部ID重新命名避免多圖碰撞，不以innerHTML插入原字串。SVG字串隨既有course文件與v2備份保存，不新增kind或上傳原始教材。

驗證：`node skills/blanktime-study-coach/scripts/validate-package.cjs <教材包.json>`。通過格式仍需人工核對圖意、標籤及來源頁碼。

## 連貫微課擴充（仍為 v1，舊教材保持相容）

教授筆記／投影片 ＞ 歷屆考古題 ＞ 原文書。從零、一次一個觀念：①直覺理解 → ②必要的安全 SVG → ③核心原理與 table/list → ④公式與適用條件 → ⑤帶數字例題與 shortcut 重點框 → 四選一驗證 → nextPreview。禁止審計段、重複 origin 與空泛佔位句；來源與頁碼集中在 sources，舊 sourceSummary 只放文末來源區。

- `concept.sourceSummary`、`takeaway`、`nextPreview` 為選填字串；goal 為清楚副標。無先備用空陣列，不補佔位話；未填 nextPreview 時網站可用同章下一觀念標題作預告。
- `practice` 為選填 `{ "prompt":"短題", "referenceSteps":["步驟1"], "examShortcut":"精簡寫法" }`。referenceSteps 亦可為非空字串；此為精熟後開放式過渡，選填。
- `quiz.solution`、`examShortcut`、`derivationPrompt` 為選填字串。前兩者作答後顯示，推導提示不洩漏正解。網站保留原有四選一選擇器、即時解析與手動理解控制，不因答對自動升級。
- `table`：`{"type":"table","headers":["量","意義"],"rows":[["$I$","電流"]],"caption":"符號對照"}`。至少一欄一列，每列字串欄數一致，儲存格可空；caption 選填字串，手機在 table-scroll 內捲動。
- `list`：`{"type":"list","ordered":false,"items":["方向：先找高電位","**列式**：再用歐姆定律"]}`。ordered 選填布林、items 至少一項非空字串；關鍵詞可突出顯示。
- `box`：`{"type":"box","variant":"shortcut","title":"考場速解法","text":"串聯無分支時","formula":"I=V/(R_1+R_2)","items":["保留單位"]}`。variant 為 key／shortcut／note；title/text/formula 選填字串，items 選填非空字串陣列；至少有非空 text、formula 或非空 items。key 居中強調、shortcut 左側色條、note 低干擾提醒。舊擴充 lines 字串陣列仍可讀，但新輸出請用此格式。
- 所有文字可用 `**粗體**` 與換行，只有純 DOM emphasis/br，不支援 HTML。行內公式用 `$...$` 或 `\(...\)`，獨立公式用 formula 或 `\[...\]`；JSON 反斜線須雙寫，美元符號用 `\$` 轉義。

完整自編範例：[chalkboard-package.json](../examples/chalkboard-package.json)，minimal-package.json 舊格式仍須通過。推導採7分制核對，分開評估選對與獨立推導，不因答對或看解析自動升熟悉度。


## 兩階段逐章交付與網站合併

先產出整學期總目錄表（courseId、chNN-slug、章名、觀念清單、考期、已讀頁碼與缺漏），請使用者核對並選一章，確認後才精寫一份約 3～10 課的單章教材包。不重傳舊章；更新沿用完整 chapterId 與穩定 conceptId。每份單章須獨立通過驗證：tasks[].prerequisiteIds 僅能指本章存在的較早觀念，跨章依賴寫 concept.prerequisites 文字。

網站選定已有教材的課程後，明確選「合併新增／原地更新章節」。相同完整章 ID 替換、未使用章號新增；相同 chNN 卻不同 slug 拒絕，請沿用既有 ID。合併按章號排序，保留目標 courseId／課名及其他章節，revision=max(舊版,單章版)+1；輸入 JSON 不改寫。預覽顯示新增／更新／保留與已移除觀念的進度、未開始自動排程清理數。仍存在觀念的理解與所有章節熟悉度保留。預設整份匯入維持嚴格衝突檢查；不要為逐章追加重拼整學期檔案。

內容不可濃縮成口號：直覺要具體類比，核心要 table/list 因果比較，例題分步列式代入；takeaway、直覺與 key 框分工不重貼；solution 詳解不能複製 examShortcut。沒圖順編不跳號；單位、星號與上標完整包在 LaTeX 中（如 `$\mathrm{cm}^{-3}$`、`$R_C^*$`）。
