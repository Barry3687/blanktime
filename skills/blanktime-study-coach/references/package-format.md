# 教材包 v1

新增介接格式為 blanktime.study-package/v1，網站匯入器須明確支援該版本。使用網站「放入教材」驗證預覽後確認匯入，可選擇先由課表或手動建立的目標課程。

根層欄位

- format 固定為 blanktime.study-package/v1。
- courseId 穩定的英文小寫連字號 ID。
- title 為乾淨課名，勿塞入長副標；綁定固定課表或手動課程時網站保留原課名，教材名稱僅作副標。
- revision 選填；省略時匯入複本補 1，舊檔有填仍須正整數。AI 無需手動維護或猜測版本號，網站互動匯入會自動管理內部同步序號。
- warnings 為來源限制的字串陣列。
- lessons 為既有循序漸進 lesson.json 結構的陣列。
- study 為章節規劃陣列，每筆包含 chapterId、mastery（A+/A/B/C/F 或 null，未評估時使用 null）及 tasks。
- tasks 每筆含 conceptId、minutes（30 或 60）、prerequisiteIds（同一教材包內且在本觀念之前的觀念 ID 陣列）。

每章含 id、title、sources、concepts。chapter ID 如 ch01-mos，觀念如 ch01-c01。跨章使用不同章節數字避免碰撞，多科並存時以 courseId 加觀念 ID 作為完整關聯鍵。

來源必含唯一非空 id 與非空 title；pages／pdfPages 選填，省略合法，有填則必須為非空字串。參考教材須實際核對並填真實頁次；未知可省略並寫 warnings，照片用檔名及圖片序號、PPT 用投影片編號。無講義自學可用 {"id":"plan","title":"自學課綱規劃（無外部 PDF）"}，省略兩種頁碼，不偽造外部來源；concept.sources 仍參照該章來源ID。

每個觀念含 id、title、goal、prerequisites（文字陣列）、sources（來源 ID）、sections、quiz。sections 每筆含 title、blocks；origin 選填（提供時須非空字串），勿每節重複來源；collapsible 為選填布林，只有 true 才收合，正文嚴格按陣列順序。文字和 LaTeX 公式使用 text/formula 區塊，區塊內容放 text。圖片使用 image 區塊，src 為 assets/images/ 下的實際檔案路徑，並附 alt 和 caption。diagram 向下相容 bode、vector、xy；新增內嵌靜態 svg，規則如下。

quiz 含 prompt、options（四個不重複字串）、answer（0 至 3）、hint、explanations（四個字串）。答案與解析獨立於課文，UI 先隱藏，選項由網站確定性判分。文字推導只有經 AI 或人工實際批改後才能標記已批改。

依所選模式提供足夠的先備、直覺、條件與分步示範；四種模式共用相同格式，不新增必填 track 欄位。stem 用公式與推導、language 用情境語氣／句型對照／讀音假名翻譯／誤用避雷、skill 用手感目標／安全靜態指板或鍵盤與節奏圖／姿勢分解／5–10分鐘分速菜單、general 用模型流程／比較表／案例或程式碼／實戰口訣。quiz 四選一依序對應計算、情境辨析、指法節奏操作判讀、案例除錯；practice 分別用推導、造句翻譯、操作自檢清單、情境分析，referenceSteps 放可核對的參考與批改重點。

範例形狀見 examples/minimal-package.json，該例為自行編寫的驗收教材，僅供檢查匯入格式，正式內容依實際參考來源或已確認的自學目標規劃。

## 更新及進度

教材包僅更新課程內容與規劃建議。學生進度獨立儲存，鍵為 courseId、chapterId、conceptId，至少區分閱讀位置、選項作答、是否求助、是否查看解析、自評熟悉度及推導批改狀態。缺少欄位代表未提供更新，不可視為清除。重新命名維持 ID；互動匯入內容相同（忽略 revision）時保留內部序號，內容不同時網站自動遞增；不因輸入序號較低或相同阻擋。仍保留雲端 CAS 與舊備份衝突／防復活保護。

PDF/PPT/照片原檔及附件不內嵌 JSON，與教材包一起保存在使用者指定私人位置。文字及公式禁止當成可執行 HTML；網站需清理 Markdown/HTML 或使用安全文字區塊。圖片亦需核對路徑及權限。


## 安全黑底白線 SVG

只有電路、場線／高斯面、幾何／座標／複數平面、波形、分布或流程看圖更清楚時，主動產出；語言純文法與定義不硬湊圖；樂器指板和弦／鋼琴音程／4/4拍節奏格子適合使用安全靜態幾何圖。範例：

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

stem 有來源時教授筆記／投影片 ＞ 歷屆考古題 ＞ 原文書；其他領域依 SKILL.md 四大模式，無來源從目標程度規劃、不填假頁碼。以下為 stem 節奏參考（其他模式用例句、姿勢步驟或案例替代）：從零、一次一個觀念：①直覺理解 → ②必要的安全 SVG → ③核心原理與 table/list → ④公式與適用條件 → ⑤帶數字例題與 shortcut 重點框 → 四選一驗證 → nextPreview。禁止審計段、重複 origin 與空泛佔位句；來源與頁碼集中在 sources，舊 sourceSummary 只放文末來源區。

- `concept.sourceSummary`、`takeaway`、`nextPreview` 為選填字串；goal 為清楚副標。無先備用空陣列，不補佔位話；未填 nextPreview 時網站可用同章下一觀念標題作預告。
- `practice` 為選填 `{ "prompt":"短題", "referenceSteps":["步驟1"], "examShortcut":"精簡寫法" }`。referenceSteps 亦可為非空字串；此為精熟後開放式過渡，選填。
- `quiz.diagram` 與 `practice.diagram` 皆選填，物件格式同正文圖解，`type` 可省略或填 `"diagram"`，`kind` 必填。電路、波形、幾何或空間題確實需要圖時，可附 `kind: "svg"` 的安全黑底白線圖解，遵循上方 40 KB 與安全白名單。圖、alt、caption 只放已知條件，不標出答案數值、解題結果或其他洩漏正解的資訊；文字已足夠時省略。也可用合規的 bode、vector 或 xy 圖表。
- `quiz.solution`、`examShortcut`、`derivationPrompt` 為選填字串。前兩者作答後顯示，推導提示不洩漏正解。網站保留原有四選一選擇器、即時解析與手動理解控制，不因答對自動升級。
- `table`：`{"type":"table","headers":["量","意義"],"rows":[["$I$","電流"]],"caption":"符號對照"}`。至少一欄一列，每列字串欄數一致，儲存格可空；caption 選填字串，手機在 table-scroll 內捲動。
- `list`：`{"type":"list","ordered":false,"items":["方向：先找高電位","**列式**：再用歐姆定律"]}`。ordered 選填布林、items 至少一項非空字串；關鍵詞可突出顯示。
- `box`：`{"type":"box","variant":"shortcut","title":"考場速解法","text":"串聯無分支時","formula":"I=V/(R_1+R_2)","items":["保留單位"]}`。variant 為 key／shortcut／note；title/text/formula 選填字串，items 選填非空字串陣列；至少有非空 text、formula 或非空 items。key 居中強調、shortcut 柔和底色與均勻細框、note 低干擾提醒。舊擴充 lines 字串陣列仍可讀，但新輸出請用此格式。
- 所有文字可用 `**粗體**` 與換行，只有純 DOM emphasis/br，不支援 HTML。行內公式用 `$...$` 或 `\(...\)`，獨立公式用 formula 或 `\[...\]`；JSON 反斜線須雙寫，美元符號用 `\$` 轉義。

完整自編範例：[chalkboard-package.json](../examples/chalkboard-package.json)，minimal-package.json 舊格式仍須通過。stem 推導採7分制核對，其他模式依情境／操作／案例提供實作檢核，分開評估選對與獨立推導，不因答對或看解析自動升熟悉度。


## 兩階段分批交付與網站合併

先產出整學期總目錄（courseId、chNN-slug、章名、觀念清單、已提供的考期或目標日期、已讀頁次或自學規劃依據與缺漏）與「批次 1 ～ 批次 k」規劃表（章號／觀念數／來源頁次）；請使用者核對後才精寫。**每批合計最多 10 課**。單章 N ≤ 10 時完整交付；相鄰小章合計 ≤ 10 可同批（4＋6＝10），各自保留 chapterId。N > 10 時取最少批數 `k = ceil(N / 10)`，令 `q = floor(N / k)`、`r = N % k`，前 r 段各 q＋1 課，其餘各 q 課。例：12→6/6、14→7/7、20→10/10、36→9/9/9/9、11→6/5。每段各自用獨立遞增 chNN（ch04-mos-1、ch05-mos-2），conceptId 用相應前綴，絕不共用 ch04。不擅自改動已匯入 ID；更新相同章沿用完整 chapterId 與穩定 conceptId。原地重寫超過 10 課的舊章時，先協商重寫範圍與 ID 保留方式。

每批僅含本批完整章／子章的 lessons 與 study；不重傳舊章，也不可把同一 chapterId 的部分觀念分散到多批（原地更新會整章替換）。每份批次獨立驗證：tasks[].prerequisiteIds 僅能指本章存在的較早觀念，跨章／跨批依賴寫 concept.prerequisites 文字，即使小章同批也一致。

### UTF-8 精簡 JSON 與交付

網站支援 **minified 單行 UTF-8 JSON**；去掉檔案縮排不等於刪掉教材內容，字串中的必要換行與 LaTeX 反斜線須合法轉義。使用 JSON.stringify(pkg) 或 Python json.dumps(pkg,ensure_ascii=False,separators=(',',':')) 寫檔，不以字串替換壓縮公式／SVG／正文。

同一對話每輪「繼續」按規劃表交付下一批。可寫檔時直接產生 「第N章、標題.json」檔案、每批立即驗證與提供下載，回報 4～6 行（批次及觀念數／頁次／驗證／warnings／下載連結與必報進度，可合併成行），禁止先印教學草稿再印整份 JSON。無檔案工具時直接交付單行 JSON，引導網站逐批合併，不重印最終大 JSON。每批 SVG 限最必要的 1～3 課，無需圖時可 0；其餘優先 table/list，教學深度與安全規則不變。

每次交付 JSON（寫檔下載或純聊天室）時，精簡回報必含「總進度與剩餘章節」一行。分母取階段一確認後的獨立章／子章及總批次；完成數只算已完整交付的不同 chapterId，重發／原地更新不重複計章，章與批次剩餘數分開計算。

- 一般：`進度：已完成 2 / 12 章（第 2 / 15 批），還剩 10 個章節（13 批）待產出；下一批：第 3 章 ch03-xxx（預估 7 課），回覆「繼續」即產出下一批，全部完成後回覆「合併」打包。` 以實際批次表替換數字與下一批（多章同批逐一列出或簡潔列範圍）。
- 無確切整學期總目錄：明寫 `尚未建立整學期總目錄，無法計算剩餘章節數`，不猜測數字或宣稱全學期完成。
- 確認全部交付後：`進度：全部 X / X 章（共 k 批）已產出完成，還剩 0 個章節；可回覆「合併」由程式打包成單檔，或直接分批合併匯入網站。` 無檔案工具時最後一句只引導網站逐批合併，不假稱能程式寫檔。

### 網站逐批合併／程式最後合併

- **網站逐批**：選定已有教材的課程，明確選「合併新增／原地更新章節」。相同完整章 ID 替換、未使用章號新增；相同 chNN 卻不同 slug 拒絕，請沿用既有 ID。合併按章號排序，保留目標 courseId／課名及其他章節，內部序號由網站管理（內容不同才取雙方最大值＋1，相同則冪等保留）；輸入 JSON 不改寫。預覽顯示新增／更新／保留與已移除觀念的進度、未開始自動排程清理數。仍存在觀念的理解與所有章節熟悉度保留。已有教材預設安全合併；整份取代保留刪章警告與二次確認。
- **程式最後合併**：使用者輸入「合併」時，確認已完成批次檔全數存在，按批次順序 JSON.parse 讀取並逐份 validatePackage；核對 format/courseId 一致、完整章／子章未缺漏。可在專案根目錄用 Node require('./assets/learning-core.js').mergeChapters(existing,incoming,{validatePackage}) 逐批合併，讓 lessons/study 章號排序一致、warnings 去重、安全遞增 revision，並保留同章原地更新語意；同前綴不同 slug 應報錯，不能改 ID 偷渡。不要將不同課程包因 helper 保留首份 courseId 而混併。
- 合併後再次驗證整份教材包及 SVG，確認 lessons／study／conceptId 完整且先備有效，再以 UTF-8 minified JSON 寫入新檔，保留各批原檔並立即提供下載。只合併已產出內容、不讓 AI 重寫全文；缺檔則請使用者補回已下載批次。此為同工作時段可讀檔案的程式操作，不保證跨環境檔案永久存在。最終檔可一次匯入空白課程；若目標已有其他教材而只要追加，仍選網站合併模式，避免整份更新誤覆蓋。

內容不可濃縮成口號：直覺要具體類比，核心要 table/list 因果比較，例題分步列式代入；takeaway、直覺與 key 框分工不重貼；solution 詳解不能複製 examShortcut。沒圖順編不跳號；單位、星號與上標完整包在 LaTeX 中（如 `$\mathrm{cm}^{-3}$`、`$R_C^*$`）。來源頁次與品質門檻不因精簡 JSON 或分批而減少。

單章檔名採「第N章、標題.json」（例如「第1章、MOSFET基礎.json」），該章的 lesson.title 必須與去副檔名的檔名一致。多章檔用「第4-5章、標題A與標題B.json」，各章 lesson.title 仍寫各自的「第N章、標題」。移除或替換檔名內的 /、反斜線、冒號、*、?、雙引號、<、>、| 等非法字元，單章標題同步使用清理後的文字。
