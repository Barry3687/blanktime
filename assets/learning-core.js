(function(scope){
  'use strict';
  const P=scope.BlanktimePlannerCore||(typeof module!=='undefined'?require('./planner-core.js'):null);

  function nextChapterPrefix(pkg){
    const max=Math.max(0,...(pkg?.lessons||[]).map(l=>Number(l.id?.match(/^ch(\d{2})-/)?.[1]||0)));
    if(max>=99)throw Error('章號已到 ch99，無法再新增兩位數章號；請另建課程，既有章節仍可原地重寫。');
    return 'ch'+String(max+1).padStart(2,'0');
  }
  const studyTracks={
    stem:{label:'理工計算與考試',steps:'依觀念挑需要的步驟，不必每課填滿：今天只學什麼（一句白話）→ 它是什麼（比喻或已學知識）→ 為什麼會這樣（逐步因果，看圖較清楚就配黑底白線 SVG）→ 怎麼用（本課需要的公式、符號、單位與條件；計算課放示範例題）→ 考場速解法；純觀念課可以沒有公式或數值例題',practice:'四選一概念／計算題與7分制推導核對；教授筆記／投影片 ＞ 歷屆考古題 ＞ 原文書。',build:'再講原理，最後才引入公式',titles:'「這條公式是怎麼來的？」「我們實際算一次」',math:true},
    language:{label:'語言學習（日文／英文／韓文等）',steps:'依觀念挑需要的步驟：使用情境與語氣直覺 → 句型結構拆解 → 真有易混才用 table 比較（如 は vs が）→ 帶讀音／假名／翻譯的拆解例句 → 常見誤用 box note＋速記口訣 box shortcut',practice:'四選一採情境選句／語氣辨析；practice 為造句或翻譯實作，附批改重點；不強塞理工公式。',build:'再拆解句型，最後才進入變化與例外',titles:'「什麼時候用這個句型？」「我們實際造一句」'},
    skill:{label:'樂器與實作技能（吉他／鋼琴／繪畫／剪輯等）',steps:'依觀念挑需要的步驟：聽覺或手感目標 → 看圖較清楚就畫黑底白線靜態 SVG（吉他指板／鋼琴鍵盤／4/4拍節奏格子）→ 正確姿勢與分解步驟 list → 常見手型或節奏錯誤 box note → 今日5–10分鐘練習菜單 box shortcut',practice:'四選一採指法／節奏／樂理或操作判讀；practice 為實際彈奏／操作自我檢核清單。不宣稱網站聽過或驗證了彈奏。',build:'再拆解動作，最後才加速或組合',titles:'「手指要放在哪裡？」「我們實際練一次」'},
    general:{label:'通識、商管、程式與通用知識',steps:'依觀念挑需要的步驟：生活直覺與核心問題 → 看圖較清楚就畫流程或架構圖 → 需要比較才用 table → 真實案例或程式碼拆解 → 實戰判斷口訣 box shortcut',practice:'四選一採案例判斷／除錯辨識；practice 為開放式情境分析短題，附檢核重點。',build:'再講原理，最後才進入案例、公式或程式碼',titles:'「為什麼會這樣？」「我們實際看一個案例」',math:true}
  };
  // The prompt carries this session's settings plus the rules agents most often drop; the Skill holds the full method.
  // Pace is stated as the 2nd paragraph and repeated near the end, because copied prompts that mention it once tend to lose it.
  const studyPaces={
    ask:{top:'【產出方式】交出總目錄時，一定要問我選「手動逐批（每批等我回覆「繼續」）」或「自動排程（用你平台內建的排程功能，每10分鐘一批）」。不可省略這個問題。',end:'提醒：交出總目錄時要問我選手動逐批還是自動排程每10分鐘一批。'},
    auto:{top:'【產出方式：自動排程，每10分鐘一批】階段一確認後，用你平台內建的排程／自動化功能真的建立排程，不要只說會自動做。\n- 建立前先列「共k批、第1批HH:MM開始、最快HH:MM完成」給我確認。\n- 每個整10分鐘最多開始一批；上一批還沒做完就跳過該時段，等下一個10分鐘，不並行、不補做。\n- 每批回報多一行「自動排程：下一批 第N批 預計HH:MM開始」。\n- 驗證連續2次失敗、教材讀不到或需要我決定時，暫停並告訴我；全部完成就停用排程。',end:'提醒：本次採自動排程。階段一確認後務必建立每10分鐘一批的排程；上一批未完成就等下一個10分鐘。'},
    manual:{top:'【產出方式：手動逐批】每輪只做下一批，交付後停下，等我回覆「繼續」。',end:''}
  };
  const studySources={
    provided:'有參考教材（講義／PDF／考古題）。先實際逐頁核對，pages／pdfPages 只填真實頁次；看不清或未讀的範圍列 warnings，絕不捏造。',
    video:'講義＋課程影片。\n  ・階段一先依講義與課程內容把章節劃分好，再列「章節 → 對應影片（集數、標題、時間段）」對照表給我確認；之後每批只看該章對應的影片。\n  ・每批只產出一個教材檔（一章）。\n  ・逐字稿讀不到時，要用你的工具想辦法讀出來（例：執行程式抓字幕或自動字幕、下載音訊做語音轉文字、讀影片頁的轉錄稿），並說明用了哪種方法；所有方法都失敗才停下來請我貼逐字稿，絕不假裝看過或憑標題猜內容。\n  ・講義與影片衝突以講義為準，影片補充的例子或口頭提醒要標明出處。影片來源寫 title＝影片標題、section＝時間段（如 12:30–18:40）、url＝影片網址；講義仍填真實頁次。',
    physical:'實體課本或教材，我會拍照上傳：原文書通常只拍最前面的目錄頁；老師自編教材可能只有目錄，也可能是一頁一頁的內容。先看照片判斷是哪一種，不確定就問我。\n  ・只有目錄：用目錄定章節、標題與印刷頁碼範圍（pages 只填目錄上印的頁碼，不填照片序號）；書名、作者、版次看不清就先問我。內容依目錄主題用你自己的知識編寫，不捏造原句、例題編號或圖表；每章 warnings 註明「內容依目錄主題編寫，未逐頁核對原文」，老師自編教材另提醒我可補拍內容頁。\n  ・有內容頁：逐張核對照片，以教材（尤其老師）的寫法、符號與例題為準；pages 填頁面上印的頁碼，沒有頁碼就填照片序號並註明。\n  ・模糊、缺頁或順序不明的照片列 warnings，絕不補猜。',
    none:'無參考教材。從零規劃課綱；lesson.sources 仍至少一筆，如 {"id":"plan","title":"自學課綱規劃（無外部 PDF）"}，省略頁碼，不假稱引用課本或考古題。'
  };
  function buildStudyPrompt({courseTitle='',courseId='',existingPkg=null,track='stem',hasSource=true,action='roadmap',rewriteChapterId='',goalText='',skillUrl='',exampleUrl='',pace='ask',source=null,videoUrls='',updateChapterIds=null}={}){
    if(!Object.hasOwn(studyTracks,track))throw Error('請選擇有效的學習領域');if(!Object.hasOwn(studyPaces,pace))throw Error('請選擇產出方式');if(!['roadmap','next','rewrite','update','regenerate'].includes(action))throw Error('請選擇這輪想做的事');
    const chapters=existingPkg?.lessons||[],style=studyTracks[track],id=existingPkg?.courseId||courseId;
    const conceptList=list=>list.map(l=>'  '+l.id+'｜'+l.title+'：'+(l.concepts||[]).map(c=>c.id+'｜'+c.title).join('；')).join('\n');
    // 更新範圍：沒指定就是全部章；指定了就只列勾選的章，其餘章交代不動。
    const picked=action==='update'&&Array.isArray(updateChapterIds)?chapters.filter(l=>updateChapterIds.includes(l.id)):chapters;
    if(action==='update'&&chapters.length&&!picked.length)throw Error('請至少勾選一章要更新的章節');
    const listsConcepts=['update','regenerate','rewrite'].includes(action)&&chapters.length;
    const withPace=!['rewrite','update'].includes(action)||action==='update'&&picked.length>1;
    const src=source||(hasSource?'provided':'none');if(!Object.hasOwn(studySources,src))throw Error('請選擇教材來源');
    // Video courses take longer per batch (reading transcripts), so automatic runs space batches 20 minutes apart.
    const every=src==='video'?20:10,paceOf=part=>(studyPaces[pace][part]||'').replaceAll('10分鐘',every+'分鐘').replaceAll('階段一確認後',action==='update'?'更新清單確認後':'階段一確認後');
    const urls=String(videoUrls||'').split(/\s+/).filter(u=>/^https?:\/\//.test(u)).slice(0,50);
    const settings=['【本次設定】',
      '- 課程：'+(courseTitle||existingPkg?.title||'請先跟我確認課程名稱'),
      '- 領域：'+track+'（'+style.label+'）',
      '- 程度／目標：'+(goalText.trim()||'先問清楚會影響整理的程度與目標，不重問已提供的資訊'),
      '- courseId：'+(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)?id+'（固定沿用，不改）':'請規劃穩定的英文小寫連字號 ID（網站課程識別碼不是教材包 ID，不要照抄）'),
      '- 來源：'+studySources[src]+(src==='video'?'\n- 影片網址：'+(urls.length?'\n'+urls.map(u=>'  '+u).join('\n'):'我會另外貼上（播放清單或逐支網址）'):''),
      '- 已有章節：'+(!chapters.length?'無':listsConcepts?chapters.length+' 章'+(action==='regenerate'?'（觀念見下方）':''):chapters.length+' 章（不要重複）\n'+chapters.map(l=>'  '+l.id+'｜'+l.title).join('\n'))].join('\n');
    let task;
    if(action==='regenerate'){if(!chapters.length)throw Error('這門課還沒有章節，請先規劃總目錄或從第 1 章開始寫');task='【這一輪：全部重新生成】舊教材整套重做，從階段一開始。\n- 既有章節與觀念：\n'+conceptList(chapters)+'\n- 階段一：重新規劃完整總目錄（含收尾章），每課標「沿用舊ID」或「新」：同一觀念沿用原 conceptId、章節範圍相同就沿用原 chapterId，學習紀錄才會保留；不為了沿用而硬套。另列「重做後不再使用的舊章」。先別輸出JSON，等我確認。\n- 階段二：確認後從第1批重寫，每章整章交付；舊內容只當參考，不照抄。\n- 全部完成時，在下載清單後再列一次「請在網站刪除的舊章節」（我匯入時用合併，舊章不會自動消失）。';}
    else if(action==='roadmap')task='【這一輪：只做階段一】'+(chapters.length?'擴充後續總目錄，保留既有章節與 ID。':'規劃完整總目錄。')+'列章號、章名、逐課觀念、來源或規劃依據，附每批≤8課的批次表。\n- 基礎章之後，在最後加「進階難點精講」（通常1章）與「考前模擬考」（1～2章，每課一道實戰綜合題：拆題意 → 四選一附完整 solution 與 examShortcut → 無選項 practice 附 referenceSteps）；非考試自學改為1章「綜合實戰驗收」。\n- 我說的「第1～3章」是來源知識範圍，不是只能有3個 chNN：不為湊章數而塞超過8課或省略收尾章。收尾章名標來源範圍，如「第6章、第1–3章進階難點精講」「第7章、第1–3章綜合模擬考（一）」。\n- 先別輸出JSON，等我核對確認。';
    else if(action==='next')task='【這一輪：階段二】'+(chapters.length?'從 '+nextChapterPrefix(existingPkg)+' 起編新章節，只輸出本批，不重吐舊章。':'從 ch01 起寫第1批（≤8課），每章完整交付；還沒有總目錄就明說，不猜剩餘量。');
    else if(action==='update'){if(!chapters.length)throw Error('這門課還沒有章節，請先規劃總目錄或從第 1 章開始寫');const rest=chapters.filter(l=>!picked.includes(l));task='【這一輪：更新現有課程】'+(rest.length?'只更新以下 '+picked.length+' 章，其餘 '+rest.length+' 章不動、不輸出':'範圍：全部 '+picked.length+' 章')+'。依我提供的新講義、勘誤或補充（見程度／目標與附件）逐章比對後原地更新。\n- 本次範圍的章節與觀念：\n'+conceptList(picked)+(rest.length?'\n- 不在範圍（只供避開 ID）：'+rest.map(l=>l.id).join('、'):'')+'\n- 先別輸出JSON：先列「更新清單」，逐章寫要改什麼（修正錯誤／補漏觀念／更新例題、數值或頁次／標出過時內容），範圍內沒變的章寫「不動」，等我確認。\n- 確認後只輸出有變動的章，每章整章交付，沿用完整 chapterId 與既有 conceptId，不換 slug；新觀念用新 ID 接在該章。刪除或合併既有觀念會影響學習紀錄，必須先問我。\n- 更新後單章超過8課先跟我協商，不偷改章號；若內容其實是全新章節，請我改用「繼續新增下一批章節」。';}
    else{const chapter=chapters.find(l=>l.id===rewriteChapterId);if(!chapter)throw Error('請選擇要深化／重寫的既有章節');task='【這一輪：原地深化重寫】只改這一章，沿用完整 chapterId 與穩定 conceptId，不換 slug：\n'+conceptList([chapter])+'\n- 只輸出這一整章；若超過8課，先跟我協商 ID 處理，絕不部分覆蓋或偷改章號。';}
    const lines=['你是留白日程的逐觀念教材教練：把這門課做成繁體中文、一次一個觀念的教材包（blanktime.study-package/v1）。本指令是這次的設定與必守規則；完整做法見文末 Skill，衝突時以本指令為準。',
      settings,task,
      '【每課怎麼教】'+style.steps+'。\n- '+style.practice+'\n- 像家教一對一上課：一課只教一個核心觀念，goal 用一句白話說今天只學什麼；依學生程度起步，零基礎先講它是什麼、有什麼用，'+style.build+'。\n- 需要尚未教過的先備觀念時，先拆成獨立的課排在前面（程度已會或一兩句能補的就不拆），不直接堆新公式或新名詞。\n- 降低單課密度不是縮減解釋：不得只寫一句定義＋一條規則或公式＋一道題；學生想不通的中間步驟完整解釋，已學過的簡短回顧。\n- 自然的繁體中文家教口吻，短句、短段落，每段只解釋一件事；先用白話說它在做什麼，再給正式術語（可附英文），解釋時不再帶出新的陌生名詞；不把需要好幾句的因果壓成一句，不寫學術摘要式文字。'+(style.math?'\n- 有推導時：可能考的公式與必考推導都完整教，每個重要等式轉換都說明用了哪個數學或物理關係，不省略學生依程度補不上的中間步驟；太長就拆成連續數課，非必考的進階推導放 collapsible:true 選讀小節。\n- 以公式應用或數值計算為核心的課，正文至少一道完整解答的示範例題：判斷條件 → 選用公式 → 代入數值 → 結果與單位 → 考場最精簡寫法；數值或情境與課末四選一不同，不可透露測驗答案。純觀念課不強制。':'')+'\n- 小節標題依內容自然命名，優先用引導思考的問句或動作（如'+style.titles+'），不套「原理與適用條件」這類制式標題。\n- 同一句話不在 goal、takeaway、正文、box 重複；有比較才用 table、有順序才用 list、重要結論才用 box；簡單的課不為字數灌水。\n- 四選一唯一正解，四項解析都說明為何對或錯在哪；quiz.solution 寫完整步驟，不可複製 examShortcut。基礎課不硬塞高難度題或必附 practice。\n- 有執行環境就用程式驗算例題與選項數值；沒有就在回報註明「數值未經程式驗算」。',
      '【分批與章號】\n- 每批最多8課；小章不為湊滿灌水，相鄰小章合計≤8可同批。\n- 單章超過8課：k=ceil(N/8) 均分（9→5/4、12→6/6、16→8/8），每段用獨立遞增 chNN，章名標上／下。\n- chapterId 必含英文小寫 slug（如 ch01-vector-analysis）；同一 chapterId 整章交付，不拆檔。\n- prerequisiteIds 只填本章較早的觀念；跨章先備寫在 concept.prerequisites 文字。\n- 規劃總目錄時對照教授筆記與考古題，確認重要觀念、公式、推導與題型都有對應的課；為降低單課難度暫時不教的必要內容排到後續課，不得省略。',
      '【圖解】\n- 硬性規則：題目需看圖才能無歧義作答（電路、幾何、受力、光路、函數圖、機率樹、流程／狀態圖等）就在 quiz.diagram／practice.diagram 附 SVG，不可只用文字。交付前逐題自查「少了圖會不會看不懂？」，會就補圖，缺圖不得交付。\n- 題幹用圖上標號（如節點 N、端子 A、B），不用「上方／下方」；所求量寫成式子（如 Vth = V_A − V_B）；干擾元件要在解析說明為何不影響答案。圖只畫已知條件，不可洩漏正解。\n- 正文：看圖能明顯降低理解難度就畫，不限每批幾課；圖放在對應解說旁，只畫本課內容。複雜3D改畫雙2D投影。SVG 黑底白線、必填 alt 與 caption、≤40960 bytes，不用 script／style／事件／外連。',
      '【每批交付】\n- 直接寫檔「第N章、標題.json」（UTF-8 精簡單行，lesson.title 與檔名一致），交付前跑 validate-package.cjs --strict；沒有檔案工具就輸出單行JSON，不先印草稿。\n- 回報4～6行：觀念數、來源頁次、驗證結果、warnings、下載連結，加進度行「進度：已完成X/Y章（第b/k批），還剩N個章節（M批）；下一批…」；沒有總目錄就寫「尚未建立整學期總目錄，無法計算剩餘章節數」。\n- 全部完成後列下載清單：批次｜章號｜檔名｜觀念數｜驗證結果｜下載連結（可寫檔就附 zip）；沒有檔案工具就改列每章JSON在第幾則回覆，不編造連結。我說「合併」才用程式合併，不重寫全文。',
      ...(withPace&&paceOf('end')?[paceOf('end')]:[]),
      '完整Skill：'+skillUrl+'\n教學風格範例（零基礎觀念課、公式推導課、電路計算課，照這份的口吻與拆課方式寫）：'+exampleUrl];
    if(withPace)lines.splice(1,0,paceOf('top'));
    return lines.join('\n\n');
  }
  function extractPackageJson(raw){
    if(typeof raw!=='string'||!raw.trim())throw Error('未偵測到完整教材資料，請帶回AI產出的教材檔案或完整內容。');
    const input=raw.replace(/^\uFEFF/,'').trim();let syntax=null;
    try{return JSON.parse(input);}catch(e){syntax=e;}
    for(const match of input.matchAll(/```(?:json)?[ \t]*\r?\n?([\s\S]*?)```/gi)){try{return JSON.parse(match[1].trim());}catch(e){syntax=e;}}
    let start=-1,depth=0,quoted=false,escaped=false,found=false;
    for(let i=0;i<input.length;i++){const ch=input[i];if(start<0){if(ch!=='{')continue;start=i;depth=1;found=true;continue;}
      if(quoted){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;continue;}
      if(ch==='"')quoted=true;else if(ch==='{')depth++;else if(ch==='}'&&--depth===0){try{return JSON.parse(input.slice(start,i+1));}catch(e){syntax=e;start=-1;}}
    }
    if(start>=0||/^[\[{]/.test(input)&&/end of JSON|unterminated/i.test(syntax?.message||''))throw Error('內容似乎在結尾被 AI 截斷，請回到原對話要求補齊並重新下載完整教材檔案。');
    if(found||/^[\[{]/.test(input))throw Error('教材資料有語法錯誤，請AI檢查引號、逗號與公式反斜線轉義後重給完整檔案。'+(syntax?.message?'（'+syntax.message+'）':''));
    throw Error('未偵測到完整教材資料，請複製AI產出的完整教材內容，或直接選擇教材檔案。');
  }
  function buildFixPrompt(errorMessage,courseTitle=''){
    return '請修正「'+(courseTitle||'這門課')+'」的 blanktime.study-package/v1 教材包。網站回報：'+String(errorMessage||'教材資料不完整')+'\n請保留原courseId、完整chapterId與穩定conceptId，補齊截斷結尾、必填欄位、四選項及各選項解析，修正JSON引號／逗號／LaTeX反斜線轉義，保留完整單章教學深度；無PDF來源可省略pages／pdfPages，不填空字串或假頁碼。重新驗證並交付完整UTF-8精簡單章.json檔下載，不只貼修補片段，也不要重寫其他已完成章節。';
  }
  function nextAvailableCourseId(baseId,library){
    if(typeof baseId!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(baseId))throw Error('教材識別碼格式錯誤');
    const used=new Set(['courses','trash','removed','states'].flatMap(key=>Object.keys(library?.[key]||{})));
    if(!used.has(baseId))return baseId;
    const tail=baseId.match(/^(.*)-(\d+)$/),stem=tail?tail[1]:baseId;let number=tail?BigInt(tail[2])+1n:2n;if(number<2n)number=2n;
    for(;;number++){const suffix='-'+number.toString(),room=160-suffix.length;if(room<1)throw Error('無法分配教材識別碼，請縮短原識別碼');const prefix=stem.slice(0,room).replace(/-+$/,'');if(!prefix)throw Error('無法分配教材識別碼');const id=prefix+suffix;if(!used.has(id))return id;}
  }
  function normalizePackage(pkg){const next=JSON.parse(JSON.stringify(pkg));if(next.revision===undefined)next.revision=1;return next;}
  function sameContent(a,b){const x={...a},y={...b};delete x.revision;delete y.revision;return samePackage(x,y);}
  function automaticRevision(current,pkg){
    const next=normalizePackage(pkg);if(current&&sameContent(current,next)){next.revision=current.revision;return next;}
    if(current)next.revision=Math.max(current.revision||0,next.revision||0)+1;
    if(!Number.isSafeInteger(next.revision)||next.revision<=0)throw Error('教材內部同步序號超出安全範圍，請先備份並重新建立課程');return next;
  }
  function prepareMaterialImport(pkg,library,schedule,targetId=''){
    const originalId=pkg.courseId,reason=Object.hasOwn(library.removed||{},originalId)?'removed':Object.hasOwn(library.trash||{},originalId)?'trash':null;
    let next=normalizePackage(pkg);if(reason)next.courseId=nextAvailableCourseId(originalId,library);
    const current=library.courses?.[next.courseId];
    next=automaticRevision(current,next);
    if(targetId)bindMaterial(schedule,library.courses||{},targetId,next.courseId);
    return {pkg:next,originalId,reason,targetId};
  }
  function samePackage(a,b){const V=scope.BlanktimeValue||(typeof module!=='undefined'?require('./value.js'):null);return V.equal(a,b);}
  function formalTitle(pkg,schedule){return [...(schedule.courses||[]),...(schedule.studyCourses||[])].find(c=>c.linkedCourseId===pkg.courseId&&c.title?.trim())?.title||pkg.title;}
  function summary(pkg,completed=[],mastery={},schedule={},now=Date.now()){
    const ids=new Set(pkg.lessons.flatMap(l=>l.concepts.map(c=>c.id)));
    const done=new Set(completed.filter(id=>ids.has(id)));
    const chapters=pkg.lessons.map(l=>({id:l.id,title:l.title,total:l.concepts.length,done:l.concepts.filter(c=>done.has(c.id)).length,mastery:mastery[l.id]||pkg.study?.find(s=>s.chapterId===l.id)?.mastery||'未評估'}));
    const deadline=P.courseDeadline(schedule,pkg.courseId),at=deadline.at;
    const diff=at?new Date(at).getTime()-now:null;
    const countdown=diff===null?'':diff<0?'期限已過':diff<3600000?'不到 1 小時':diff<86400000?'剩餘 '+Math.ceil(diff/3600000)+' 小時':'剩餘 '+Math.ceil(diff/86400000)+' 天';
    return {courseId:pkg.courseId,title:formalTitle(pkg,schedule),materialTitle:pkg.title,revision:pkg.revision,total:ids.size,done:done.size,pending:ids.size-done.size,chapters,at,deadlineTitle:deadline.title,deadlineEventId:deadline.event?.id||null,warning:diff!==null&&diff<=3*86400000,countdown,classes:(schedule.courses||[]).filter(c=>c.linkedCourseId===pkg.courseId).map(c=>({code:c.code||'',professor:c.professor||'',room:c.room||'',weekday:c.weekday,start:c.start,end:c.end}))};
  }

  function searchCourseConcepts(pkg,query,{completed=[],notes={}}={}){
    const plain=value=>String(value??'').normalize('NFKC').replace(/\\[()[\]]/g,'').replace(/[{}$]/g,'').replace(/\s+/g,' ').trim();
    const words=plain(query).toLowerCase().split(/\s+/).filter(Boolean);if(!words.length)return [];
    const done=new Set(completed),results=[];
    for(const [chapterIndex,chapter] of (pkg?.lessons||[]).entries())for(const [conceptIndex,concept] of (chapter.concepts||[]).entries()){
      const parts=[chapter.title,concept.title,concept.goal,concept.takeaway,notes[concept.id]?.text,...(concept.prerequisites||[])];
      for(const section of concept.sections||[]){parts.push(section.title);for(const block of section.blocks||[]){
        if(block.type==='text'||block.type==='formula')parts.push(block.text,block.formula);
        if(block.type==='list')parts.push(...(block.items||[]));
        if(block.type==='table')parts.push(...(block.headers||[]),...(block.rows||[]).flat(),block.caption);
        if(block.type==='box')parts.push(block.title,block.text,block.formula,...(block.items||[]),...(block.lines||[]));
      }}
      const texts=parts.map(plain).filter(Boolean),haystack=texts.join(' ').toLowerCase();if(!words.every(word=>haystack.includes(word)))continue;
      const score=text=>words.filter(word=>text.toLowerCase().includes(word)).length,candidates=[...texts.slice(2),...texts.slice(0,2)],excerpt=candidates.reduce((best,text)=>score(text)>score(best)?text:best,'')||texts[0]||'',at=Math.max(0,excerpt.toLowerCase().indexOf(words.find(word=>excerpt.toLowerCase().includes(word))||words[0])-32),snippet=(at?'…':'')+excerpt.slice(at,at+140)+(excerpt.length>at+140?'…':'');
      results.push({chapterId:chapter.id,chapterTitle:chapter.title,chapterIndex,conceptId:concept.id,conceptIndex,title:concept.title,completed:done.has(concept.id),snippet});
    }return results;
  }
  // One course-wide search across concepts, chapters, Markdown notes and linked exams or assignments. Plain text only.
  function searchCourseWorkspace({pkg=null,query='',completed=[],notes={},courseNotes=[],events=[],chapterFolders={},folders={}}={}){
    const plain=value=>String(value??'').normalize('NFKC').replace(/\s+/g,' ').trim();
    const words=plain(query).toLowerCase().split(/\s+/).filter(Boolean);if(!words.length)return [];
    const snip=(text,fallback='')=>{const source=plain(text)||plain(fallback),lower=source.toLowerCase(),hit=words.map(w=>lower.indexOf(w)).filter(i=>i>=0).sort((a,b)=>a-b)[0]??0,at=Math.max(0,hit-32);return (at?'…':'')+source.slice(at,at+140)+(source.length>at+140?'…':'');};
    const matches=parts=>{const hay=parts.map(plain).join(' ').toLowerCase();return words.every(w=>hay.includes(w));};
    const best=parts=>parts.map(plain).filter(Boolean).reduce((top,text)=>{const n=words.filter(w=>text.toLowerCase().includes(w)).length;return n>top.n?{n,text}:top;},{n:-1,text:''}).text;
    const out=searchCourseConcepts(pkg,query,{completed,notes}).map(r=>({...r,kind:'concept',badge:'觀念',subtitle:r.chapterTitle}));
    const done=new Set(completed),folderOf=id=>{const f=chapterFolders?.[id]?.folderId;return f&&folders?.[f]&&!folders[f].deleted?folders[f].name:'';};
    for(const [chapterIndex,chapter] of (pkg?.lessons||[]).entries()){
      const folder=folderOf(chapter.id);if(!matches([chapter.title,folder]))continue;
      const list=chapter.concepts||[],target=list.find(c=>!done.has(c.id))||list[0];
      out.push({kind:'chapter',badge:'章節',chapterId:chapter.id,chapterIndex,conceptId:target?.id||null,title:chapter.title,subtitle:(folder?folder+' · ':'')+list.length+' 課 · 已理解 '+list.filter(c=>done.has(c.id)).length,snippet:snip(best([chapter.title,folder]))});
    }
    const noteRows=Array.isArray(courseNotes)?courseNotes:Object.entries(courseNotes||{}).map(([id,row])=>({...row,id}));
    for(const row of noteRows){
      if(!row||row.deleted)continue;const tags=(row.tags||[]).map(t=>'#'+String(t).replace(/^#/,''));
      if(!matches([row.title,row.content,...tags]))continue;
      out.push({kind:'note',badge:'筆記',noteId:row.id,title:plain(row.title),subtitle:tags.join(' '),snippet:snip(best([row.content,...tags,row.title]),row.content)});
    }
    for(const e of events||[]){
      if(!e||!['exam','assignment','report'].includes(e.type))continue;
      const label={exam:'考試',assignment:'作業',report:'報告'}[e.type],when=[e.date,e.start].filter(Boolean).join(' ')||String(e.deadline||'').slice(0,10);
      if(!matches([e.title,e.note,e.date,label,when]))continue;
      out.push({kind:'event',badge:'考試／作業',eventId:e.id,title:plain(e.title),subtitle:label+(when?' · '+when:'')+(e.completed?' · 已完成':''),snippet:snip(best([e.note,e.title,when]),e.note||e.title)});
    }
    return out;
  }
  function next(pkg,completed=[],last=''){
    const all=pkg.lessons.flatMap(l=>l.concepts.map(c=>({chapterId:l.id,conceptId:c.id})));
    const done=new Set(completed),pending=x=>!done.has(x.conceptId);
    const lastIdx=all.findIndex(x=>x.conceptId===last);
    if(lastIdx>=0){
      const previous=all[lastIdx];
      if(pending(previous))return previous;
      return all.slice(lastIdx+1).find(pending)||all.find(pending)||previous;
    }
    return all.find(pending)||all[0]||null;
  }
  function position(x,y,width,height,vw,vh){return {left:Math.max(8,Math.min(x,vw-width-8)),top:Math.max(8,Math.min(y,vh-height-8))};}
  function moved(start,point){return Math.hypot(point.x-start.x,point.y-start.y)>10;}
  function recent(ids,courses){if(!Array.isArray(ids))ids=[];return [...new Set([...ids,...Object.keys(courses)])].filter(id=>Object.hasOwn(courses,id));}
  // Whole-hour study tasks that never jump ahead of an unfinished lesson or chapter.
  // order 'chapter' chains every lesson of a course; 'weak' visits F/C chapters first but still chains lessons inside a chapter.
  const WEAK_RANK={F:0,C:1,'':2,B:3,A:4,'A+':5};
  function courseTasks(pkg,completed,mastery,schedule,options={}){
    const order=options.order==='weak'?'weak':'chapter',only=options.chapterIds?new Set(options.chapterIds):null,now=options.now??Date.now();
    const done=new Set(completed),deadline=P.courseDeadline(schedule,pkg.courseId).at,days=deadline?Math.ceil((Date.parse(deadline)-now)/DAY):null;
    const rows=[];
    for(const chapter of pkg.study||[]){const lesson=pkg.lessons.find(l=>l.id===chapter.chapterId);if(!lesson||only&&!only.has(lesson.id))continue;
      const grade=mastery[lesson.id]||chapter.mastery||'',chapterIndex=pkg.lessons.indexOf(lesson);
      for(const task of chapter.tasks||[]){if(done.has(task.conceptId))continue;const lessonIndex=lesson.concepts.findIndex(c=>c.id===task.conceptId);if(lessonIndex<0)continue;rows.push({task,lesson,concept:lesson.concepts[lessonIndex],grade,chapterIndex,lessonIndex});}}
    const rank=r=>WEAK_RANK[r.grade]??2;
    rows.sort((a,b)=>(order==='weak'?rank(a)-rank(b):0)||a.chapterIndex-b.chapterIndex||a.lessonIndex-b.lessonIndex);
    // Pack lessons into whole hours: two consecutive 30-minute lessons share one hour (also across a chapter end); longer lessons stand alone.
    const half=r=>(Number(r.task.minutes)||30)<=30,bundles=[];
    for(let i=0;i<rows.length;i++){const a=rows[i],b=rows[i+1];if(half(a)&&b&&half(b)){bundles.push([a,b]);i++;}else bundles.push([a]);}
    const bundleId=list=>pkg.courseId+':'+list.map(r=>r.concept.id).join('+'),conceptToBundleId=new Map();
    for(const list of bundles)for(const r of list)conceptToBundleId.set(r.concept.id,bundleId(list));
    const formal=formalTitle(pkg,schedule),clip=t=>t.length>180?t.slice(0,180)+'…':t,tasks=[];
    for(const [sequence,list] of bundles.entries()){
      const [a,b]=list,id=bundleId(list),prev=bundles[sequence-1];
      const chained=prev&&(order==='chapter'||prev.some(r=>r.lesson.id===a.lesson.id))?[bundleId(prev)]:[];
      const label=a.grade||'未評估';
      const reason=(order==='weak'?'弱章優先（'+label+'）· 照課次推進':(days===null?'平穩自學 · 照章節順序':'照章節順序 · 熟悉度 '+label))+(b?' · 1 小時合排 2 課':'')+(days!==null?' · 距考試 '+Math.max(0,days)+' 天':'');
      const title=clip(!b?formal+'・第'+(a.chapterIndex+1)+'章・第'+(a.lessonIndex+1)+'課 '+a.concept.title
        :a.lesson.id===b.lesson.id?formal+'・第'+(a.chapterIndex+1)+'章・第'+(a.lessonIndex+1)+'–'+(b.lessonIndex+1)+'課 '+a.concept.title+'／'+b.concept.title
        :formal+'・第'+(a.chapterIndex+1)+'章第'+(a.lessonIndex+1)+'課＋第'+(b.chapterIndex+1)+'章第'+(b.lessonIndex+1)+'課 '+a.concept.title+'／'+b.concept.title);
      const prerequisites=new Set();
      for(const r of list)for(const x of r.task.prerequisiteIds||[]){if(done.has(x))continue;const target=conceptToBundleId.get(x)||pkg.courseId+':'+x;if(target!==id)prerequisites.add(target);}
      for(const x of chained)prerequisites.add(x);
      const grades=list.map(r=>r.grade);
      tasks.push({id,title,courseId:pkg.courseId,conceptId:a.concept.id,conceptIds:list.map(r=>r.concept.id),chapterId:a.lesson.id,chapterIds:[...new Set(list.map(r=>r.lesson.id))],chapterIndex:a.chapterIndex,lessonIndex:a.lessonIndex,sequence,mastery:a.grade||null,minutes:b?60:Math.max(60,Math.ceil((Number(a.task.minutes)||30)/60)*60),deadline,importance:Math.max(...grades.map(g=>({F:85,C:75,B:60,A:40,'A+':25})[g]||65)),reason,prerequisites:[...prerequisites]});
    }
    return tasks;
  }
  // Everything an outside AI needs to judge "can I finish before the exam" and plan the week. No names, IDs of people or credentials.
  const AI_RULES={studyUnitMinutes:60,lessonsPerHourMax:2,blockHours:[1,2],maxSameCourseRunMinutes:120,maxSameCourseDailyMinutes:180,minFlexMinutes:30,restCards:false,flexCards:false};
  function buildAiSchedulePayload({schedule,packages={},progress=()=>[],mastery=()=>({}),from,order='chapter',now=Date.now(),excludedChapterKeys=[]}={}){
    const excluded=new Set(excludedChapterKeys||[]);
    const today=P.dateKey(new Date(now)),start=from||today,to=P.addDays(start,6-P.day(start).getDay()),future=e=>Date.parse(P.eventDeadline(e))>now;
    const open=(schedule.events||[]).filter(e=>!e.completed&&['exam','assignment','report'].includes(e.type)&&future(e));
    const examsAndDeadlines=[...open.map(e=>({courseId:e.courseId||null,title:e.title,type:e.type,date:e.date,start:e.start||null,end:e.end||null,deadline:P.eventDeadline(e),note:e.note||''})),
      ...Object.entries(schedule.deadlines||{}).filter(([,d])=>d?.at&&Date.parse(d.at)>now).map(([courseId,d])=>({courseId,title:'各科期限',type:'courseDeadline',date:P.dateKey(new Date(d.at)),start:null,end:null,deadline:d.at,note:''}))].sort((x,y)=>Date.parse(x.deadline)-Date.parse(y.deadline));
    const exams=examsAndDeadlines.filter(e=>e.type==='exam'||e.type==='courseDeadline'),latest=exams.length?exams.at(-1):null,latestDate=latest?P.dateKey(new Date(latest.deadline)):null;
    const freeSlots=P.weeklyFreeSlots(schedule,start),laterWeeks=[];
    if(latestDate&&latestDate>to)for(let week=P.addDays(start,7),n=0;week<=latestDate&&n<12;week=P.addDays(week,7),n++){
      const minutes=P.weeklyFreeSlots(schedule,week).flatMap(d=>d.slots).filter(slot=>slot.date<=latestDate).reduce((sum,slot)=>sum+slot.minutes,0);
      laterWeeks.push({from:week,to:P.addDays(week,6),freeMinutes:minutes});
    }
    const existingSchedule=[];for(let i=0;i<7;i++){const date=P.addDays(start,i);for(const e of P.forDay(schedule,date)){if(!e.start&&e.type!=='holiday')continue;existingSchedule.push({date,title:e.title,type:e.type,start:e.start||null,end:e.end||null,courseId:e.courseId||e.linkedCourseId||null,code:P.normalizeCourseCode(e.code||'')||undefined,completed:!!e.completed});}}
    const courses=Object.values(packages).map(pkg=>{
      const done=new Set(progress(pkg.courseId)),grades=mastery(pkg.courseId),total=pkg.lessons.reduce((n,l)=>n+l.concepts.length,0);
      const chapters=pkg.lessons.map((lesson,chapterIndex)=>{const plan=(pkg.study||[]).find(s=>s.chapterId===lesson.id),grade=grades[lesson.id]||plan?.mastery||'';
        const remaining=lesson.concepts.map((c,lessonIndex)=>({c,lessonIndex})).filter(x=>!done.has(x.c.id)).map(({c,lessonIndex})=>{const task=plan?.tasks?.find(t=>t.conceptId===c.id);return {conceptId:c.id,lessonIndex,title:c.title,minutes:Math.max(30,Math.ceil((task?.minutes||30)/30)*30),prerequisiteIds:(task?.prerequisiteIds||[]).filter(id=>!done.has(id))};});
        return {chapterId:lesson.id,chapterIndex,title:lesson.title,included:!excluded.has(pkg.courseId+'|'+lesson.id),mastery:grade||'未評估',totalConcepts:lesson.concepts.length,completedConcepts:lesson.concepts.length-remaining.length,remainingConcepts:remaining.length,remainingConceptList:remaining};});
      const picked=chapters.filter(c=>c.included),remainingMinutes=picked.flatMap(c=>c.remainingConceptList).reduce((n,c)=>n+c.minutes,0),exam=examsAndDeadlines.find(e=>e.courseId===pkg.courseId&&(e.type==='exam'||e.type==='courseDeadline'));
      return {courseId:pkg.courseId,title:formalTitle(pkg,schedule),totalChapters:pkg.lessons.length,totalConcepts:total,completedConcepts:total-chapters.reduce((n,c)=>n+c.remainingConcepts,0),remainingConcepts:chapters.reduce((n,c)=>n+c.remainingConcepts,0),includedRemainingConcepts:picked.reduce((n,c)=>n+c.remainingConcepts,0),estimatedRemainingHours:Math.ceil(remainingMinutes/60),nearestExam:exam?{title:exam.title,date:exam.date,start:exam.start,deadline:exam.deadline,daysLeft:Math.max(0,Math.ceil((Date.parse(exam.deadline)-now)/DAY))}:null,chapters};
    });
    const thisWeek=freeSlots.flatMap(d=>d.slots).reduce((n,s)=>n+s.minutes,0);
    return {format:'blanktime.ai-schedule-input/v1',generatedAt:new Date(now).toLocaleString('sv-SE',{timeZone:'Asia/Taipei'})+' (Asia/Taipei)',
      planWindow:{from:start,to,today,latestExamDate:latestDate,daysUntilLatestExam:latest?Math.max(0,Math.ceil((Date.parse(latest.deadline)-now)/DAY)):null,freeMinutesThisWeek:thisWeek,freeMinutesBeforeLatestExam:thisWeek+laterWeeks.reduce((n,w)=>n+w.freeMinutes,0)},
      rules:{prefs:{dayStart:schedule.prefs.dayStart,dayEnd:schedule.prefs.dayEnd,maxStudyMinutes:schedule.prefs.maxStudyMinutes},...AI_RULES,order:order==='weak'?'weak':'chapter'},
      freeSlots,laterWeeks,existingSchedule,examsAndDeadlines,courses};
  }
  function buildAiSchedulePrompt(payload,skillUrl){
    const r=payload.rules,run=r.maxSameCourseRunMinutes/60;
    return ['請使用留白日程每週排程 Skill：'+skillUrl,
      '以繁體中文規劃 '+payload.planWindow.from+' 至 '+payload.planWindow.to+'（現在台北時間 '+payload.generatedAt+'），過去時段不可安排。',
      '第一步｜考前完成可行性評估：逐科核對剩餘課數與工時（remainingConceptList 分鐘數加總，兩個 30 分鐘單元可合排 1 小時；estimatedRemainingHours 已進位為整數小時），對照考試時間與考前空檔（freeSlots、laterWeeks），明確回答：考前能不能讀完全部章節？共需幾小時、可用幾小時？來不及就具體建議調整每日上限或取捨（例如先讀弱章），不可壓縮休息或默默漏排。',
      '第二步｜排本週時間表：\n- 讀書一律整數小時（'+r.studyUnitMinutes+' 分鐘的倍數，不排 30 分鐘或 1.5 小時），優先從整點開始。\n- 1 小時可合排最多 '+r.lessonsPerHourMax+' 個連貫的 30 分鐘單元（conceptIds 依序列出、conceptId 填第一個，可把前章最後一課接下一章第一課）；60 分鐘單元獨立佔 1 小時。\n- 依課程與章節連貫度排 1–2 小時區塊，分散在早上／下午／晚上；同科每次最多 '+run+' 小時、每日最多 '+r.maxSameCourseDailyMinutes/60+' 小時；全天讀書 ≤ '+r.prefs.maxStudyMinutes+' 分鐘。\n- '+(r.order==='weak'?'同科弱章（F／C）優先，但同章內照課次推進。':'同科照章節與課次順序推進，前章未排完不得先排後章。')+'\n- 同科連讀滿 '+run+' 小時後若無他科可接，留 1 小時空白再排。\n- 不輸出「讀書後休息」或「彈性時間」卡片（番茄鐘每小時已內建休息）；每天留一段連續 ≥ '+r.minFlexMinutes+' 分鐘的空白彈性時間，並在文字回覆中列出。\n- 午餐（約 12:00，可在 11:00–14:00 內移動）與晚餐（約 18:00，課程占用時順延，可在 17:00–20:30 內移動）各 1 小時，不可因固定課表取消。\n- 只用 freeSlots 的空檔，不覆蓋 existingSchedule；跨凌晨依實際日期分開存，避開 23:55–00:00。\n- 章節的 included 為 false 代表使用者這次取消勾選：不可排入，也不計入工時（estimatedRemainingHours 只算已勾選章節）。',
      '第三步｜輸出可貼回「匯入 AI 排好的行程表」的 events-only JSON：'+JSON.stringify({format:'blanktime.schedule/v1',courses:[],events:[{id:'本次唯一新ID',title:'課名・觀念',type:'study',date:'YYYY-MM-DD',start:'HH:MM',end:'HH:MM',courseId:'沿用提供的ID',conceptId:'沿用提供的ID',conceptIds:['選填：同一小時合排的觀念ID，依序最多 '+r.lessonsPerHourMax+' 個'],note:'安排理由',includeCalendar:false,includeMatrix:false}]})+'\n只輸出讀書（type=study）與必要的午晚餐休息（type=rest）；沿用提供的 courseId／conceptId／conceptIds，不得偽造；不要輸出既有行程。',
      '排程資料包（JSON）：\n'+JSON.stringify(payload)].join('\n\n');
  }
  function catalog(schedule={},packages={}){
    const groups=new Map(),hash=value=>{let n=14695981039346656037n;for(const ch of value)n=BigInt.asUintN(64,(n^BigInt(ch.codePointAt(0)))*1099511628211n);return n.toString(16);};
    const key=c=>c.linkedCourseId?'linked:'+c.linkedCourseId:P.normalizeCourseCode(c.code||'')?'code:'+P.normalizeCourseCode(c.code):'title:'+c.title.trim();
    const add=(c,manual=false)=>{const k=key(c),id=c.linkedCourseId|| (manual?c.id:'timetable:'+hash(k));let row=groups.get(k);if(!row){row={courseId:id,title:c.title.trim(),classes:[],slotIds:[],manualIds:[],aliases:[id],material:packages[id]||null};groups.set(k,row);}row[manual?'manualIds':'slotIds'].push(c.id);row.classes.push({...c,code:P.normalizeCourseCode(c.code||'')});if(!row.aliases.includes(c.id)&&manual)row.aliases.push(c.id);};
    for(const c of schedule.courses||[])add(c);for(const c of schedule.studyCourses||[])add(c,true);
    // A manually added linked course and fixed slots are represented by one card.
    const rows=[...groups.values()];for(const [id,pkg] of Object.entries(packages)){let row=rows.find(r=>r.courseId===id);if(!row){row={courseId:id,title:pkg.title,classes:[],slotIds:[],manualIds:[],aliases:[id],material:pkg};rows.push(row);}row.material=pkg;row.materialTitle=pkg.title;}
    const unified=new Map();for(const row of rows){const old=unified.get(row.courseId);if(!old){unified.set(row.courseId,row);continue;}for(const key of ['classes','slotIds','manualIds','aliases'])old[key]=[...new Set([...old[key],...row[key]])];if(row.material){old.material=row.material;old.materialTitle=row.material.title;}}return [...unified.values()];
  }
  function catalogSummary(row,completed,mastery,schedule,now=Date.now()){
    if(row.material)return {...row,...summary(row.material,completed,mastery,schedule,now),material:true,title:row.title,classes:row.classes};
    const deadline=P.courseDeadline(schedule,row.courseId),diff=deadline.at?Date.parse(deadline.at)-now:null;
    return {...row,revision:null,total:0,done:0,pending:0,chapters:[],at:deadline.at,deadlineTitle:deadline.title,deadlineEventId:deadline.event?.id||null,warning:diff!==null&&diff<=259200000,countdown:diff===null?'':diff<0?'期限已過':'剩餘 '+Math.ceil(diff/86400000)+' 天'};
  }
  function bindMaterial(schedule,packages,targetId,packageId,now=Date.now()){
    const row=catalog(schedule,packages).find(r=>r.courseId===targetId);if(!row)throw Error('目標課程已改變，請重新選擇');
    if(row.material&&row.courseId!==packageId)throw Error('這門課已有另一份教材，請更新原教材 courseId，或選擇其他課程');
    const out=JSON.parse(JSON.stringify(schedule)),ids=new Set(row.aliases);
    for(const c of out.courses)if(row.slotIds.includes(c.id)){c.linkedCourseId=packageId;c.updatedAt=Math.max(now,(c.updatedAt||0)+1);}
    for(const c of out.studyCourses||[])if(row.manualIds.includes(c.id)){c.linkedCourseId=packageId;c.updatedAt=Math.max(now,(c.updatedAt||0)+1);}
    for(const e of out.events)if(ids.has(e.courseId)){e.courseId=packageId;e.updatedAt=Math.max(now,(e.updatedAt||0)+1);}
    out.deadlines||={};let current=out.deadlines[packageId];
    for(const id of ids)if(id!==packageId&&out.deadlines[id]?.at){const old=out.deadlines[id];if(current?.at&&current.at!==old.at){out.events.push({id:'migrated-deadline:'+id+':'+now,title:row.title+'・複習期限',courseId:packageId,date:P.dateKey(new Date(old.at)),deadline:old.at,type:'exam',source:'user',importance:95,includeCalendar:true,includeMatrix:true,completed:false,updatedAt:now});}else{current={...old,updatedAt:now};out.deadlines[packageId]=current;}out.deadlines[id]={at:null,updatedAt:now};}
    return P.validate(out);
  }
  function mergeChapters(existingPkg,incomingPkg,options={}){
    const validate=options.validatePackage||scope.BlanktimeValidate||(typeof module!=='undefined'?require('../skills/blanktime-study-coach/scripts/validate-package.cjs').validatePackage:null);
    if(!validate)throw Error('教材驗證器尚未載入');
    const existing=normalizePackage(existingPkg),incoming=normalizePackage(incomingPkg);
    for(const pkg of [existing,incoming])if(Array.isArray(pkg.warnings))pkg.warnings=pkg.warnings.filter(w=>typeof w!=='string'||w.trim()).map(w=>typeof w==='string'?w.trim():w);
    validate(existing);validate(incoming); // Incoming prerequisites must be valid without help from the old package.
    const prefixes=new Map(),prefix=id=>id.match(/^ch(\d{2})-/)?.[1];
    for(const chapter of [...existing.lessons,...incoming.lessons]){const key=prefix(chapter.id),used=prefixes.get(key);if(used&&used!==chapter.id)throw Error('章號 ch'+key+' 已使用章節 ID「'+used+'」；請沿用相同章節 ID 原地更新，或改用未使用的章號（本次為「'+chapter.id+'」）。');prefixes.set(key,chapter.id);}
    const lessons=new Map(existing.lessons.map(l=>[l.id,l])),study=new Map(existing.study.map(c=>[c.chapterId,c])),addedChapters=[],updatedChapters=[],removedConceptIds=[],resetChapters=[],resetConceptIds=[];
    const changed=new Set(incoming.lessons.map(l=>l.id));
    for(const chapter of incoming.lessons){const old=lessons.get(chapter.id);if(old){updatedChapters.push(chapter.id);const kept=new Set(chapter.concepts.map(c=>c.id));removedConceptIds.push(...old.concepts.filter(c=>!kept.has(c.id)).map(c=>c.id));
        // 內容有變的章：仍存在的觀念保留理解進度與複習排程，只清上次位置與舊版答題快取；內容完全相同就不動。
        if(!samePackage(old,chapter)){resetChapters.push(chapter.id);resetConceptIds.push(...old.concepts.filter(c=>kept.has(c.id)).map(c=>c.id));}}else addedChapters.push(chapter.id);lessons.set(chapter.id,chapter);}
    for(const chapter of incoming.study)study.set(chapter.chapterId,chapter);
    let mergedPkg={...existing};mergedPkg.lessons=[...lessons.values()].sort((a,b)=>Number(prefix(a.id))-Number(prefix(b.id)));mergedPkg.study=mergedPkg.lessons.map(l=>study.get(l.id));
    const order=new Map(mergedPkg.lessons.flatMap(l=>l.concepts).map((c,i)=>[c.id,i]));
    for(const chapter of mergedPkg.study)if(!changed.has(chapter.chapterId))for(const task of chapter.tasks)task.prerequisiteIds=task.prerequisiteIds.filter(id=>order.has(id)&&order.get(id)<order.get(task.conceptId));
    mergedPkg.warnings=[...new Set([...existing.warnings,...incoming.warnings])];mergedPkg.revision=incoming.revision;
    mergedPkg=automaticRevision(existing,mergedPkg);
    validate(mergedPkg);
    return {mergedPkg,addedChapters,updatedChapters,removedConceptIds,resetChapters,resetConceptIds,retainedChapters:existing.lessons.length-updatedChapters.length};
  }
  function removeConceptPlans(schedule,courseId,conceptIds,now=Date.now()){
    if(!Number.isFinite(now))throw Error('排程檢查時間錯誤');const removedIds=new Set(conceptIds),out=JSON.parse(JSON.stringify(schedule));
    const removed=out.events.filter(e=>e.courseId===courseId&&e.type==='study'&&e.source==='plan'&&(removedIds.has(e.conceptId)||Array.isArray(e.conceptIds)&&e.conceptIds.some(id=>removedIds.has(id))||conceptIds.some(id=>e.taskId===courseId+':'+id))&&!P.retainPlan(e,now));
    out.events=out.events.filter(e=>!removed.includes(e));out.tombstones=[...new Set([...(out.tombstones||[]),...removed.map(e=>e.id)])];return {schedule:P.validate(out),removedEventIds:removed.map(e=>e.id)};
  }
  function removeChapter(pkg,chapterId,{completed=[],lastId=null,mastery={},schedule=P.blank(),now=Date.now()}={}){
    const chapter=pkg.lessons.find(l=>l.id===chapterId);if(!chapter)throw Error('這個章節已刪除或不存在，請重新查看課程');
    const conceptIds=chapter.concepts.map(c=>c.id),deleted=new Set(conceptIds);
    if(pkg.lessons.length===1)return {lastChapter:true,conceptIds};
    const nextPkg=JSON.parse(JSON.stringify(pkg));nextPkg.lessons=nextPkg.lessons.filter(l=>l.id!==chapterId);nextPkg.study=nextPkg.study.filter(l=>l.chapterId!==chapterId);
    for(const chapter of nextPkg.study)for(const task of chapter.tasks)task.prerequisiteIds=task.prerequisiteIds.filter(id=>!deleted.has(id));
    nextPkg.revision+=1;if(!Number.isSafeInteger(nextPkg.revision))throw Error('教材版本過大，請先備份並重新建立教材');
    const nextMastery={...mastery};delete nextMastery[chapterId];
    const nextSchedule=JSON.parse(JSON.stringify(schedule));const removed=nextSchedule.events.filter(e=>e.courseId===pkg.courseId&&e.type==='study'&&e.source==='plan'&&(e.chapterId===chapterId||deleted.has(e.conceptId)||Array.isArray(e.conceptIds)&&e.conceptIds.some(id=>deleted.has(id))||conceptIds.some(id=>e.taskId===pkg.courseId+':'+id))&&e.start&&!P.retainPlan(e,now));
    nextSchedule.events=nextSchedule.events.filter(e=>!removed.includes(e));nextSchedule.tombstones=[...new Set([...(nextSchedule.tombstones||[]),...removed.map(e=>e.id)])];
    return {lastChapter:false,nextPkg,conceptIds,completed:completed.filter(id=>!deleted.has(id)),lastId:deleted.has(lastId)?null:lastId,mastery:nextMastery,schedule:P.validate(nextSchedule)};
  }

  const DAY=86400000;
  const concepts=pkg=>(pkg?.lessons||[]).flatMap(chapter=>chapter.concepts.map(concept=>({chapterId:chapter.id,chapterTitle:chapter.title,conceptId:concept.id,concept})));
  const put=(meta,field,id,value)=>({...meta,[field]:{...meta[field],[id]:value}});
  function sm2Review(prev={}, {correct,quality,chapterGrade='',now=Date.now()}={}){
    const oldEF=Number.isFinite(prev?.easeFactor)?prev.easeFactor:2.5;
    const oldStreak=Number.isSafeInteger(prev?.streak)&&prev.streak>=0?prev.streak:0;
    const oldInterval=Number.isSafeInteger(prev?.intervalDays)&&prev.intervalDays>=1?prev.intervalDays:1;
    const weak=['C','F'].includes(chapterGrade);
    const q=Number.isInteger(quality)&&quality>=0&&quality<=5?quality:!correct?1:oldStreak>=1&&!weak?5:4;
    const penalty=5-q;
    const rawEF=oldEF+(0.1-penalty*(0.08+penalty*0.02));
    const easeFactor=Math.max(1.3,Math.min(3,Math.round(rawEF*100)/100));
    const streak=q<3?0:oldStreak+1;
    let intervalDays=streak<2?1:streak===2?6:Math.min(60,Math.max(1,Math.round(oldInterval*easeFactor)));
    if(weak&&intervalDays>3)intervalDays=Math.min(intervalDays,Math.max(2,Math.floor(intervalDays*0.7)));
    return {lastReviewedAt:now,intervalDays,streak,easeFactor,updatedAt:now};
  }
  function recordMistake(meta,id,now){
    return put(meta,'mistakes',id,{active:true,wrongCount:(meta.mistakes?.[id]?.wrongCount||0)+1,recoveryStreak:0,updatedAt:now});
  }
  // A wrong lesson answer only shortens an existing SM-2 review; the mistake book
  // is filled by mock exams alone.
  function recordLessonQuiz(meta,id,{correct,now=Date.now()}){
    const previous=meta.reviews?.[id];
    if(correct||!previous)return {...meta};
    return put(meta,'reviews',id,sm2Review(previous,{correct:false,now}));
  }
  function recordConceptUnderstood(meta,id,{now=Date.now()}={}){
    const out=put(meta,'visited',id,now);
    return meta.reviews?.[id]?out:put(out,'reviews',id,{lastReviewedAt:now,intervalDays:1,streak:0,easeFactor:2.5,updatedAt:now});
  }
  function computeChapterMastery(lesson,meta={}){
    const ids=lesson.concepts.map(c=>c.id),n=ids.length||1;
    const count=fn=>ids.filter(fn).length;
    const testedCount=count(id=>((meta.mock?.[id]?.correctCount||0)+(meta.mock?.[id]?.wrongCount||0))>0);
    const correct=count(id=>meta.mock?.[id]?.correctCount>0),everCorrectRate=correct/n;
    const lastPassRate=count(id=>meta.mock?.[id]?.lastResult==='correct')/n;
    const activeMistakes=count(id=>meta.mistakes?.[id]?.active),streak2Rate=count(id=>meta.mock?.[id]?.streak>=2)/n;
    const grade=!testedCount?'':everCorrectRate===1&&lastPassRate===1&&!activeMistakes&&streak2Rate>=.7?'A+':everCorrectRate===1&&lastPassRate>=.85&&activeMistakes<=1?'A':lastPassRate<.4?'F':lastPassRate<.65||activeMistakes/n>.3?'C':'B';
    const nextHint=grade==='A+'?'本章完全精熟 ✓':correct<n?'距離 A 還差：尚有 '+(n-correct)+' 題未在模擬考答對過':activeMistakes?'錯題本還有 '+activeMistakes+' 題，模擬考連對 2 次可移出':'繼續練習直到本章最近作答皆正確，且至少七成觀念連對兩次。';
    return {grade,testedCount,everCorrectRate,lastPassRate,activeMistakes,streak2Rate,nextHint};
  }
  function applyMockExamResults(pkg,meta,mastery,answers,now=Date.now()){
    const list=new Map(concepts(pkg).map(row=>[row.conceptId,row])),used=new Set(),chapters=new Set();
    let next={...meta},graduated=0;
    for(const {conceptId:id,correct} of answers){
      const row=list.get(id);if(!row||used.has(id)||typeof correct!=='boolean')continue;
      used.add(id);chapters.add(row.chapterId);
      const m=next.mock?.[id]||{},r=next.reviews?.[id]||{},mistake=next.mistakes?.[id];
      next=put(next,'mock',id,{correctCount:(m.correctCount||0)+Number(correct),wrongCount:(m.wrongCount||0)+Number(!correct),streak:correct?(m.streak||0)+1:0,lastResult:correct?'correct':'wrong',updatedAt:now});
      if(!correct)next=recordMistake(next,id,now);
      else if(mistake?.active){
        const recoveryStreak=(mistake.recoveryStreak||0)+1,active=recoveryStreak<2;
        if(!active)graduated++;
        next=put(next,'mistakes',id,{...mistake,recoveryStreak,active,updatedAt:now});
      }
      const chapterGrade=mastery[row.chapterId]??pkg.study?.find(c=>c.chapterId===row.chapterId)?.mastery;
      next=put(next,'reviews',id,sm2Review(r,{correct,chapterGrade,now}));
    }
    const grades={...mastery},changes=[];
    for(const lesson of pkg.lessons.filter(l=>chapters.has(l.id))){
      const result=computeChapterMastery(lesson,next);
      changes.push({chapterId:lesson.id,title:lesson.title,from:mastery[lesson.id]??pkg.study?.find(c=>c.chapterId===lesson.id)?.mastery??'',...result});
      grades[lesson.id]=result.grade;
    }
    return {meta:next,mastery:grades,graduated,changes};
  }
  function examDaysRemaining(schedule,courseId,now=Date.now()){
    let nearest=Infinity;
    for(const exam of schedule?.events||[]){
      if(exam.courseId!==courseId||exam.type!=='exam'||exam.completed)continue;
      const deadline=Date.parse(P.eventDeadline(exam));
      if(deadline>now)nearest=Math.min(nearest,deadline);
    }
    return Number.isFinite(nearest)?Math.ceil((nearest-now)/DAY):null;
  }
  function reviewIntervalDays(review,examDaysLeft=null){
    if(Number.isFinite(examDaysLeft)&&examDaysLeft>=0&&examDaysLeft<=7){
      return Math.min(review.intervalDays,Math.max(1,Math.floor(examDaysLeft/2)));
    }
    return review.intervalDays;
  }
  // One short sentence telling the learner why this question shows up today.
  function reviewReason(meta,conceptId,examDaysLeft=null,due=false){
    const r=meta?.reviews?.[conceptId];
    if(due&&r&&Number.isFinite(examDaysLeft)&&reviewIntervalDays(r,examDaysLeft)<r.intervalDays)return examDaysLeft<=0?'今日考試，這題提前複習':'距考試剩 '+examDaysLeft+' 天，這題提前到今天複習';
    if(meta?.mistakes?.[conceptId]?.active===true)return '錯題本加強複習（連對 2 次移出）';
    if(due&&r)return 'SM-2 記憶間隔到期複習';
    return '';
  }
  function dueReviews(pkg,completed=[],mastery={},meta={},now=Date.now(),{examDaysLeft=null}={}){
    const done=new Set(completed);
    return concepts(pkg).flatMap(row=>{
      const r=meta.reviews?.[row.conceptId];if(!r||!done.has(row.conceptId))return [];
      const dueAt=r.lastReviewedAt+reviewIntervalDays(r,examDaysLeft)*DAY;
      return now>=dueAt?[{...row,dueAt,mastery:mastery[row.chapterId]||'',reviewReason:reviewReason(meta,row.conceptId,examDaysLeft,true)}]:[];
    }).sort((a,b)=>a.dueAt-b.dueAt);
  }
  function shuffled(rows,rng){
    const out=[...rows];
    for(let i=out.length-1;i>0;i--){const j=Math.min(i,Math.floor(rng()*(i+1)));[out[i],out[j]]=[out[j],out[i]];}
    return out;
  }
  function activeFolders(meta){
    return Object.entries(meta?.folders||{}).filter(([,row])=>!row.deleted).map(([id,row])=>({...row,id})).sort((a,b)=>a.order-b.order||(a.id<b.id?-1:a.id>b.id?1:0));
  }
  function chapterFolderId(meta,chapterId){
    const id=meta?.chapterFolders?.[chapterId]?.folderId;
    return id&&Object.hasOwn(meta.folders||{},id)&&!meta.folders[id].deleted?id:null;
  }
  function folderChapterIds(pkg,meta,folderId){
    const target=folderId==='__unassigned__'?null:folderId;
    return pkg.lessons.filter(lesson=>chapterFolderId(meta,lesson.id)===target).map(lesson=>lesson.id);
  }
  function groupChaptersByFolder(pkg,meta){
    return [...activeFolders(meta),{id:'__unassigned__',name:'未分類'}].map(folder=>({...folder,chapterIds:folderChapterIds(pkg,meta,folder.id)}));
  }
  function chapterFilename(filename){
    const name=String(filename||'').replace(/\.(?:json|txt)$/i,'').trim();
    return name.length<=200&&!/^(?:batch[-_ ]?\d+|package|minimal-package|chalkboard-package|study[-_ ]?package)$/i.test(name)?name:'';
  }
  function useChapterFilename(pkg,filename){
    const title=chapterFilename(filename);
    return title&&pkg.lessons?.length===1?{...pkg,lessons:[{...pkg.lessons[0],title}]}:pkg;
  }
  function conceptDiagrams(concept){
    return [...(concept.sections||[]).flatMap(s=>s.blocks||[]).filter(b=>b.type==='diagram'),concept.quiz?.diagram,concept.practice?.diagram].filter(Boolean);
  }
  function noteFromConcepts(pkg,meta,{ids=[],diagrams=[],takeaway=true,formulas=true,shortcuts=true,personal=true}={}){
    const selected=new Set(ids),illustrated=new Set(diagrams),blocks=[];
    const rows=new Map(buildCheatSheet(pkg,{studyMeta:meta,includeDiagrams:false}).map(row=>[row.conceptId,row]));
    const wiki=text=>text.replace(/[\[\]|\r\n]/g,' ').trim();
    for(const lesson of pkg.lessons){
      const entries=lesson.concepts.filter(c=>selected.has(c.id));
      if(!entries.length)continue;
      blocks.push('## '+lesson.title);
      for(const c of entries){
        const row=rows.get(c.id);
        blocks.push('### [['+c.id+'|'+wiki(c.title)+']]');
        if(takeaway)blocks.push(...[row.takeaway,...row.keys].filter(Boolean).map(x=>'- '+x));
        if(formulas)blocks.push(...row.formulas.map(x=>'$$\n'+x.replace(/^\s*(?:\$\$?|\\\[|\\\()|\s*(?:\$\$?|\\\]|\\\))\s*$/g,'').trim()+'\n$$'));
        if(shortcuts&&row.shortcuts.length)blocks.push('> [!tip] 考場速解\n'+row.shortcuts.flatMap(x=>x.split('\n').map(line=>'> '+line)).join('\n'));
        if(shortcuts&&row.alerts.length)blocks.push('> [!warning] 避雷提醒\n'+row.alerts.flatMap(x=>x.split('\n').map(line=>'> '+line)).join('\n'));
        if(personal&&row.personalNote)blocks.push('**我的單課筆記**\n\n'+row.personalNote);
        if(illustrated.has(c.id))conceptDiagrams(c).forEach((diagram,index)=>{
          if(diagram.kind==='svg')blocks.push('![[diagram:'+c.id+'#'+(index+1)+'|'+wiki(diagram.caption||diagram.alt||'圖解')+']]');
        });
      }
    }
    return blocks.filter(Boolean).join('\n\n');
  }
  function buildMockExam(pkg,{scope='neighbors',anchorChapterId=null,folderId=null,completed=[],mastery={},meta={},count=10,now=Date.now(),examDaysLeft=null,rng=Math.random}={}){
    const seen=new Set([...completed,...Object.keys(meta.visited||{})]);
    const allowed=scope==='folder'?new Set(folderChapterIds(pkg,meta,folderId)):null;
    const pool=concepts(pkg).filter(row=>(!allowed||allowed.has(row.chapterId))&&seen.has(row.conceptId)&&row.concept.quiz?.options.length===4);
    const due=new Set(dueReviews(pkg,completed,mastery,meta,now,{examDaysLeft}).map(r=>r.conceptId));
    const active=row=>meta.mistakes?.[row.conceptId]?.active===true;
    const focused=scope==='folder'?pool:scope==='due'?pool.filter(r=>due.has(r.conceptId)):scope==='mistakes'?pool.filter(active):pool.filter(r=>meta.bookmarks?.[r.conceptId]?.starred);
    const limit=count==='all'?Infinity:Math.max(0,Number(count)||0);
    let chosen;
    if(scope==='quick5'){
      const weak=new Set(['F','C','B']);
      const grade=id=>mastery[id]??pkg.study?.find(c=>c.chapterId===id)?.mastery;
      const order=new Map([...due].map((id,i)=>[id,i]));
      const rank=row=>due.has(row.conceptId)?0:active(row)?1:weak.has(grade(row.chapterId))?2:3;
      chosen=shuffled(pool,rng).sort((a,b)=>rank(a)-rank(b)||(order.get(a.conceptId)??Infinity)-(order.get(b.conceptId)??Infinity)).slice(0,5);
    }else if(scope!=='neighbors')chosen=shuffled(focused,rng).slice(0,limit);
    else{
      const recent=[...pool].sort((a,b)=>(meta.visited?.[b.conceptId]||0)-(meta.visited?.[a.conceptId]||0))[0];
      const lastDone=[...completed].reverse().map(id=>pool.find(q=>q.conceptId===id)).find(Boolean);
      const anchor=pkg.lessons.findIndex(l=>l.id===(anchorChapterId||(meta.visited?.[recent?.conceptId]?recent?.chapterId:lastDone?.chapterId)||recent?.chapterId));
      const start=Math.max(0,Math.min(anchor-1,pkg.lessons.length-3));
      const neighbor=new Set(pkg.lessons.slice(start,start+3).map(l=>l.id));
      const nearby=shuffled(pool.filter(r=>neighbor.has(r.chapterId)),rng).sort((a,b)=>Number(!!meta.mock?.[a.conceptId]?.correctCount)-Number(!!meta.mock?.[b.conceptId]?.correctCount));
      const extras=shuffled(pool.filter(r=>!neighbor.has(r.chapterId)&&(active(r)||due.has(r.conceptId))),rng);
      const total=Math.min(limit,nearby.length+extras.length),quota=Math.ceil(total*.75);
      chosen=[...nearby.slice(0,quota),...extras.slice(0,total-quota)];
      const used=new Set(chosen.map(r=>r.conceptId));
      chosen.push(...[...nearby,...extras].filter(r=>!used.has(r.conceptId)).slice(0,total-chosen.length));
    }
    return {questions:chosen.map(row=>({...row,optionOrder:shuffled([0,1,2,3],rng),reviewReason:reviewReason(meta,row.conceptId,examDaysLeft,due.has(row.conceptId))})),seenCount:pool.length,message:scope==='folder'&&!pool.length?(allowed.size?'這個資料夾尚無已讀且可作答的觀念。':'這個資料夾尚無章節。'):!pool.length?'先閱讀至少 1 個觀念，即可開啟模擬考':'此範圍沒有可作答的觀念。'};
  }
  function buildDailyStudyGuide({catalogRows,packages,getProgress,getMastery,getMeta,schedule,now=Date.now()}){
    const date=P.dateKey(new Date(now)),review=[],learn=[];
    for(const row of catalogRows){
      const id=row.courseId,pkg=packages[id];if(!pkg)continue;
      const completed=getProgress(id),mastery=getMastery(id),meta=getMeta(id);
      const examDaysLeft=examDaysRemaining(schedule,id,now);
      const due=dueReviews(pkg,completed,mastery,meta,now,{examDaysLeft}),wrong=concepts(pkg).filter(r=>meta.mistakes?.[r.conceptId]?.active);
      const upcoming=schedule.events.filter(e=>e.courseId===id&&!e.completed&&['exam','assignment','report'].includes(e.type)&&Date.parse(P.eventDeadline(e))>now),legacy=schedule.deadlines?.[id];
      const deadline=P.courseDeadline({...schedule,events:upcoming,deadlines:{[id]:Date.parse(legacy?.at)>now?legacy:null}},id).at;
      const days=deadline?Math.max(1,Math.ceil((Date.parse(deadline)-now)/DAY)):null;
      if(due.length||wrong.length)review.push({id,title:row.title,due:due.length,wrong:wrong.length,days,minutes:2*new Set([...due,...wrong].map(r=>r.conceptId)).size});
      const tasks=courseTasks(pkg,completed,mastery,schedule);
      if(tasks.length){const learningDays=days===null?null:Math.max(1,days-(days>=10?2:days>=4?1:0));learn.push({id,title:row.title,deadline,days,learningDays,quota:learningDays?Math.ceil(tasks.length/learningDays):1,tasks,recommended:[]});}
    }
    const urgency=(a,b)=>(a.days??Infinity)-(b.days??Infinity);
    review.sort(urgency);learn.sort(urgency);
    const available=P.weeklyFreeSlots(schedule,date)[0].slots.reduce((sum,slot)=>sum+Math.max(0,(P.day(slot.date).getTime()+P.minutes(slot.start)*60000+slot.minutes*60000-Math.max(now,P.day(slot.date).getTime()+P.minutes(slot.start)*60000))/60000),0);
    const today=P.forDay(schedule,date),reserved=type=>today.some(e=>e.type===type&&e.start&&P.minutes(e.end)-P.minutes(e.start)>=30&&P.day(e.date).getTime()+P.minutes(e.end)*60000>now)?0:30;
    const booked=today.filter(e=>e.type==='study'&&e.start).reduce((sum,e)=>sum+P.minutes(e.end)-P.minutes(e.start),0);
    const reviewMinutes=review.reduce((sum,r)=>sum+r.minutes,0);
    const availableMinutes=Math.max(0,Math.floor(Math.min(available-reserved('flex'),schedule.prefs.maxStudyMinutes-booked)-reviewMinutes));
    let left=availableMinutes,pending=0;
    for(const row of learn){
      const suggested=new Set(),blocked=new Set();
      for(const task of row.tasks){
        const mine=task.conceptIds||[task.conceptId],event=today.find(e=>e.type==='study'&&e.courseId===task.courseId&&!e.completed&&e.start&&(e.taskId===task.id||P.eventConceptIds(e).some(id=>mine.includes(id))));
        if(!event&&row.recommended.length>=row.quota)continue;
        const minutes=task.minutes;
        if(!event&&(left<minutes||task.prerequisites.some(id=>blocked.has(id)||!suggested.has(id)&&row.tasks.some(t=>t.id===id)))){pending++;blocked.add(task.id);continue;}
        row.recommended.push({...task,deadline:row.deadline,minutes,event});suggested.add(task.id);
        if(!event)left-=minutes;
      }
    }
    return {date,availableMinutes,review,learn,pending};
  }
  function buildCheatSheet(pkg,{mastery={},studyMeta={},chapterIds=null,folderId=null,weakOnly=false,focusOnly=false,notesOnly=false,includeDiagrams=true,includeTables=false}={}){
    const selected=chapterIds===null?null:new Set(chapterIds),folder=folderId===null?null:new Set(folderChapterIds(pkg,studyMeta,folderId));
    return concepts(pkg).flatMap(({chapterId,chapterTitle,conceptId,concept})=>{
      const grade=mastery[chapterId]??pkg.study?.find(c=>c.chapterId===chapterId)?.mastery??'';
      const mistake=studyMeta.mistakes?.[conceptId]?.active===true,starred=studyMeta.bookmarks?.[conceptId]?.starred===true,personalNote=studyMeta.notes?.[conceptId]?.text||'';
      if(folder&&!folder.has(chapterId)||selected&&!selected.has(chapterId)||weakOnly&&!['','C','F'].includes(grade)||focusOnly&&!mistake&&!starred||notesOnly&&!personalNote.trim())return [];
      const blocks=(concept.sections||[]).flatMap(section=>section.blocks||[]),boxes=variant=>blocks.filter(b=>b.type==='box'&&b.variant===variant).map(b=>[b.title,b.text,...(b.items||[]),...(b.lines||[])].filter(Boolean).join(' ')).filter(Boolean);
      const shortcuts=[...new Set([...boxes('shortcut'),concept.quiz?.examShortcut].filter(Boolean).map(s=>s.trim()))];
      const copy=type=>JSON.parse(JSON.stringify(blocks.filter(b=>b.type===type)));
      return [{chapterId,chapterTitle,conceptId,title:concept.title,mastery:grade,mistake,starred,takeaway:concept.takeaway||'',formulas:[...new Set(blocks.filter(b=>['formula','box'].includes(b.type)).map(b=>b.formula||(b.type==='formula'?b.text:'')).filter(Boolean))],keys:boxes('key'),shortcuts,alerts:boxes('note'),diagrams:includeDiagrams?copy('diagram'):[],tables:includeTables?copy('table'):[],personalNote}];
    });
  }
  const api={buildAiSchedulePayload,buildAiSchedulePrompt,activeFolders,chapterFolderId,folderChapterIds,groupChaptersByFolder,chapterFilename,useChapterFilename,conceptDiagrams,noteFromConcepts,formalTitle,sm2Review,examDaysRemaining,reviewIntervalDays,recordLessonQuiz,recordConceptUnderstood,applyMockExamResults,computeChapterMastery,buildMockExam,dueReviews,reviewReason,buildDailyStudyGuide,buildCheatSheet,nextChapterPrefix,buildStudyPrompt,extractPackageJson,buildFixPrompt,searchCourseConcepts,searchCourseWorkspace,normalizePackage,sameContent,automaticRevision,mergeChapters,removeConceptPlans,nextAvailableCourseId,prepareMaterialImport,removeChapter,catalog,catalogSummary,bindMaterial,summary,next,position,moved,recent,courseTasks};if(typeof module!=='undefined')module.exports=api;else scope.BlanktimeLearningCore=api;
})(typeof window==='undefined'?globalThis:window);
