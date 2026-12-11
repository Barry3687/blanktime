# 教材包 v1

格式為 `blanktime.study-package/v1`，在網站「放入教材」驗證預覽後確認匯入，可先選目標課程。教學流程、分批與品質門檻見 [SKILL.md](../SKILL.md)，本檔只定義資料。

## 根層

- `format`：固定 `blanktime.study-package/v1`。
- `courseId`：穩定的英文小寫連字號 ID。
- `title`：乾淨課名；綁定既有課程時網站保留原課名，教材名稱只作副標。
- `revision`：選填正整數；省略時補 1。AI 不需維護，網站互動匯入自動管理同步序號。
- `warnings`：來源限制字串陣列。
- `lessons`：章節陣列。
- `study`：每章一筆 `{chapterId, mastery, tasks}`；mastery 為 A+/A/B/C/F，未評估 null。tasks 每筆 `{conceptId, minutes(30 或 60), prerequisiteIds}`，prerequisiteIds 只能指本章內較早的觀念。

## 章節與來源

- 每章含 `id`、`title`、`sources`、`concepts`。章 ID 必含英文小寫 slug，如 `ch01-vector-analysis`（不可只寫 `ch01`），觀念如 `ch01-c01`；多科並存以 courseId＋觀念 ID 為完整關聯鍵。
- 來源須有唯一非空 `id` 與非空 `title`；`pages`／`pdfPages` 選填，有填須為非空字串且是真實頁次（照片用檔名與序號、PPT 用投影片編號）。未知就省略並寫 warnings。
- 無講義自學：`{"id":"plan","title":"自學課綱規劃（無外部 PDF）"}`，省略頁碼；`concept.sources` 仍參照該章來源 ID。

## 觀念

- 必填：`id`、`title`、`goal`、`prerequisites`（文字陣列，無則空陣列）、`sources`（來源 ID）、`sections`、`quiz`。
- 選填：`sourceSummary`（只顯示在文末來源區）、`takeaway`、`nextPreview`（未填時網站以同章下一觀念標題預告）。
- `sections` 每筆含 `title`、`blocks`；`origin` 選填（非空字串，勿每節重複）；`collapsible` 只有 `true` 才收合。正文嚴格依陣列順序。
- `quiz`：`prompt`、`options`（四個不重複字串）、`answer`（0–3）、`hint`、`explanations`（四個字串）；選填 `solution`、`examShortcut`（作答後顯示）、`derivationPrompt`（不洩漏正解）、`diagram`。網站確定性判分，不因答對自動升級熟悉度；推導只有實際批改後才能標記已批改。
- `practice`（選填）：`{"prompt":"短題","referenceSteps":["步驟1"],"examShortcut":"精簡寫法","diagram":{…}}`；referenceSteps 也可為非空字串。
- 題目需看圖才能無歧義作答時，`quiz.diagram`／`practice.diagram` **必填**（格式同下方 SVG 區塊，欄位不變）；規則與範例見 [需圖題目必附 SVG](diagram-required.md)。
- 四種 track 共用格式，不新增必填欄位。

## 區塊

- `text`／`formula`：內容放 `text`。
- `image`：`src` 為 `assets/images/` 下的實際檔案，附 `alt`、`caption`。
- `diagram`：`kind` 必填，可為 `svg`（下節）或相容的 `bode`、`vector`、`xy`；`quiz.diagram`／`practice.diagram` 的 `type` 可省略或填 `"diagram"`。
- `table`：`{"type":"table","headers":["量","意義"],"rows":[["$I$","電流"]],"caption":"符號對照"}`；每列欄數一致，儲存格可空，caption 選填。
- `list`：`{"type":"list","ordered":false,"items":["方向：先找高電位","**列式**：再用歐姆定律"]}`；items 至少一項非空字串。
- `box`：`{"type":"box","variant":"shortcut","title":"考場速解法","text":"串聯無分支時","formula":"I=V/(R_1+R_2)","items":["保留單位"]}`；variant 為 key／shortcut／note，text、formula、items 至少有一項非空。舊 `lines` 仍可讀，新輸出用此格式。
- 文字支援 `**粗體**` 與換行（純 DOM，不支援 HTML）。行內公式 `$...$` 或 `\(...\)`，獨立公式用 formula 或 `\[...\]`；JSON 反斜線雙寫，美元符號用 `\$`。

## 安全黑底白線 SVG

```json
{"type":"diagram","kind":"svg","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 320 120\"><line x1=\"24\" y1=\"60\" x2=\"296\" y2=\"60\" stroke=\"#F4F4F6\"/><text x=\"160\" y=\"38\" text-anchor=\"middle\" fill=\"#F4F4F6\">示意主線</text></svg>","alt":"左右端點相連的水平主線","caption":"自編示意；正式圖解須依教材標示意義。"}
```

- 單一 svg 根元素；`svg`、`alt`、`caption` 必填非空；viewBox 四個有限數值且寬高 > 0。單張 ≤ 40960 UTF-8 bytes、節點 ≤ 2048、深度 ≤ 48；不接受 XML 宣告、DOCTYPE、CDATA 或自訂實體。
- 元素只允許 svg、g、title、desc、defs、marker、path、line、polyline、polygon、rect、circle、ellipse、text、tspan；屬性限幾何、靜態色碼、線條樣式、transform、文字對齊與 marker 參數。唯一規則來源為 [svg-safety.js](../scripts/svg-safety.js)。
- 禁止 script、foreignObject、iframe、object、embed、image、use、style、a、animate*、set，以及 on*、style、href、src 等屬性與 `javascript:`、`data:`、`http(s):`、`url(...)`。例外只有根 xmlns 與指向同圖 defs 內唯一 id marker 的 `marker-start/mid/end: url(#id)`；id 以英文字母開頭。
- 配色：主線 `#F4F4F6`、輔助 `#8C92A4`、方向藍 `#58A6FF`，可用低飽和語意色塊但須有文字標籤；不加 CSS 或外部字型，標籤不重疊，手機等比縮放。
- 複雜 3D 幾何（球座標、空間微元）優先改畫雙 2D 正交投影或剖面圖；標籤不重疊，`caption` 說明軸向與符號。
- 網站與驗證器拒絕不合規圖；渲染端用 DOMParser 解析後以 createElementNS 逐節點重建並改名內部 ID，不用 innerHTML。SVG 隨 course 文件與 v2 備份保存。

## 更新與進度

- 教材包只更新內容與規劃建議。學生進度另存，鍵為 courseId、chapterId、conceptId；缺少的欄位代表未更新，不是清除。
- 互動匯入內容相同（忽略 revision）時保留序號，不同時網站自動遞增；保留雲端 CAS 與防復活保護。
- PDF／PPT／照片原檔不內嵌 JSON；文字一律當純文字處理。

## 兩階段分批交付與網站合併

分批規則（每批 ≤ 8 課、超大章均分、子章號不撞、同章不拆檔）見 SKILL.md「兩階段」。

**JSON 輸出**：用 `JSON.stringify(pkg)` 或 Python `json.dumps(pkg,ensure_ascii=False,separators=(',',':'))` 寫 UTF-8 minified 單行檔；不用字串替換壓縮公式、SVG 或正文。

**網站逐批合併**：選定已有教材的課程並選「合併新增／原地更新章節」。

- 相同完整章 ID 替換、未用章號新增；同 chNN 不同 slug 會被拒絕。
- 結果依章號排序，保留目標 courseId、課名、其他章節與全部熟悉度；仍存在觀念的理解進度、SM-2 複習排程與錯題本保留（內容有變的章只清上次位置與舊版答題快取），內容相同的章不動；原 ID 的垃圾桶與防復活標記不變。
- 預覽列出新增／更新／保留、被移除觀念的進度，以及要清掉的未開始自動排程數。
- 整份取代保留刪章警告與二次確認。

**程式最後合併**（使用者說「合併」）：

1. 確認各批檔案都在，依序 `JSON.parse` 並逐份 `validatePackage`，核對 format 與 courseId 一致、章節完整。
2. 在專案根目錄用 `require('./assets/learning-core.js').mergeChapters(existing,incoming,{validatePackage})` 逐批合併（章號排序、warnings 去重、revision 安全遞增）。同前綴不同 slug 應報錯；不要混併不同課程。
3. 合併後再驗證整份與 SVG，寫成新的 minified 檔並提供下載，保留各批原檔。缺檔請使用者補回，不憑記憶重建。
4. 最終檔可匯入空白課程；目標已有其他教材時仍用網站合併模式。

驗證：`node skills/blanktime-study-coach/scripts/validate-package.cjs [--audit|--strict] [--track=stem|language|skill|general] <教材包.json>`。

- 不加旗標：只驗格式（網站匯入用同一套規則）。
- `--audit`：另印品質報告，不影響結束碼。硬傷：解析過短（stem 12 字、通識 10 字、語言與技能 8 字）、hint 洩漏正解、solution 與 examShortcut 完全相同。提醒：篇幅偏短（少於 3 段或正文少於 240 字）、章 6 課以上時後 3 課平均不到前 3 課 60%、缺 solution 或 examShortcut。`--track` 預設 auto（有 formula 區塊或多數課含 LaTeX 即視為 stem）。
- `--strict`：AI 交付自檢用，有硬傷就以非零結束碼打回，提醒不會擋。篇幅只提醒、不擋交付：簡單的課不必為字數加內容，篇幅提醒只用來回頭確認複雜的課沒省略必要推導。基礎課不必每課都有 practice 或 box。

通過仍須人工核對圖意、標籤與頁碼。範例：[teaching-style-package.json](../examples/teaching-style-package.json)（教學風格範本：零基礎觀念課、公式推導課、電路計算課）、[chalkboard-package.json](../examples/chalkboard-package.json)（較早的單課範例）、[minimal-package.json](../examples/minimal-package.json)（舊格式，仍須通過）。皆為自編驗收教材。
