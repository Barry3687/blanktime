(function(scope){
  'use strict';
  const P=scope.BlanktimePlannerCore||(typeof module!=='undefined'?require('./planner-core.js'):null);

  function nextChapterPrefix(pkg){
    const max=Math.max(0,...(pkg?.lessons||[]).map(l=>Number(l.id?.match(/^ch(\d{2})-/)?.[1]||0)));
    if(max>=99)throw Error('章號已到 ch99，無法再新增兩位數章號；請另建課程，既有章節仍可原地重寫。');
    return 'ch'+String(max+1).padStart(2,'0');
  }
  const studyTracks={
    stem:{label:'理工計算與考試',steps:'直覺比喻 → 必要的關鍵黑底白線 SVG → 原理與適用條件 → 核心公式（符號、來源、單位）→ 帶數字分步例題＋考場速解法',practice:'四選一概念／計算題與7分制推導核對；教授筆記／投影片 ＞ 歷屆考古題 ＞ 原文書。'},
    language:{label:'語言學習（日文／英文／韓文等）',steps:'使用情境與語氣直覺 → 句型結構拆解 → 易混淆文法 table（如 は vs が、禮貌體／普通體）→ 帶讀音／假名／翻譯的拆解例句 → 常見誤用 box note＋速記口訣 box shortcut',practice:'四選一採情境選句／語氣辨析；practice 為造句或翻譯實作，附批改重點；不強塞理工公式。'},
    skill:{label:'樂器與實作技能（吉他／鋼琴／繪畫／剪輯等）',steps:'聽覺或手感目標 → 必要的黑底白線靜態 SVG（吉他指板和弦圖／鋼琴鍵盤音程圖／4/4拍節奏格子）→ 正確姿勢與分解步驟 list → 常見手型或節奏錯誤 box note → 今日5–10分鐘分速練習菜單 box shortcut',practice:'四選一採指法／節奏／樂理或操作判讀；practice 為實際彈奏／操作自我檢核清單。不宣稱網站聽過或驗證了彈奏。'},
    general:{label:'通識、商管、程式與通用知識',steps:'生活直覺與核心問題 → 必要的模型／流程架構圖 → 關鍵概念比較 table → 真實案例或程式碼拆解 → 實戰判斷口訣 box shortcut',practice:'四選一採案例判斷／除錯辨識；practice 為開放式情境分析短題，附檢核重點。'}
  };
  // Production pace is stated at the top and repeated at the end: copied prompts that only mention it once tend to lose it.
  const studyPaces={
    ask:{top:'【產出方式】階段一交出總目錄時，一定要問我選「手動逐批（每批等我回覆「繼續」）」或「自動排程（用你所在平台內建的自動化／排程功能，每10分鐘一批）」，不可省略這個問題。',end:'提醒：交出總目錄時記得問我要手動逐批還是自動排程每10分鐘一批。'},
    auto:{top:'【產出方式：自動排程，每10分鐘一批】階段一確認後，用你所在平台內建的自動化／排程功能建立排程，不要只說會自動做：先列出「共k批、第1批HH:MM開始、每10分鐘一個時段、最快HH:MM完成」給我確認，確認後立刻建立。每個時段最多開始一批，依批次表取下一個未交付的批次；上一批還沒做完就跳過該時段，等下一個10分鐘，不並行也不補做。每批照樣寫檔、驗證並回報，另加一行「自動排程：下一批 第N批 預計HH:MM開始」。驗證連續2次失敗、教材讀不到或需要我決定時暫停排程並告訴我；全部批次完成就停用排程。',end:'提醒：本次採自動排程，階段一確認後務必建立每10分鐘一批的排程；上一批未完成就等下一個10分鐘。'},
    manual:{top:'【產出方式：手動逐批】每輪只做批次表的下一批，交付後停下，等我回覆「繼續」才做下一批。',end:''}
  };
  function buildStudyPrompt({courseTitle='',courseId='',existingPkg=null,track='stem',hasSource=true,action='roadmap',rewriteChapterId='',goalText='',skillUrl='',exampleUrl='',pace='ask'}={}){
    if(!Object.hasOwn(studyTracks,track))throw Error('請選擇有效的學習領域');if(!Object.hasOwn(studyPaces,pace))throw Error('請選擇產出方式');if(!['roadmap','next','rewrite'].includes(action))throw Error('請選擇這輪想做的事');
    const chapters=existingPkg?.lessons||[],style=studyTracks[track],id=existingPkg?.courseId||courseId;
    const lines=['請依留白日程教材教練製作繁體中文、一次一個觀念的完整微課。課程：'+(courseTitle||existingPkg?.title||'請依下方目標先確認課程名稱')+'。',
      '學習領域：'+track+'（'+style.label+'）；目前程度／目標：'+(goalText.trim()||'請先釐清必要的程度與目標缺口，不重問已提供資訊')+'。',
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)?'固定 courseId：'+id+'；後續批次沿用，不擅自改課名與ID。':'請為這門課規劃穩定的英文小寫連字號 courseId；網站目標課程識別碼不是教材包ID，不直接照抄。',
      hasSource?'有參考教材：我會附講義／PDF／考古題／其他來源，請先實際逐頁核對，lesson.sources 的 pages／pdfPages 只填真實頁次；看不清或未讀範圍列 warnings，絕不捏造。':'無參考教材：從零規劃系統化自學課綱；lesson.sources 仍須非空且有唯一 id／title，例如 {"id":"plan","title":"自學課綱規劃（無外部 PDF）"}。省略 pages／pdfPages，不填假頁碼，也不假稱引用課本或考古題。',
      '目前已有 '+chapters.length+' 章。'+(chapters.length?'既有章節（不要重複新增已學內容）：\n'+chapters.map(l=>l.id+'｜'+l.title).join('\n'):'尚無已匯入章節。')];
    if(action!=='rewrite')lines.splice(1,0,studyPaces[pace].top);
    if(action==='roadmap')lines.push('本輪只做階段一：'+(chapters.length?'擴充後續學習總目錄，保留既有章節與ID':'規劃完整學習總目錄')+'，列固定章號／章名／逐課觀念／來源或規劃依據；附每批≤8課的均勻批次規劃表；chapterId 須含英文小寫 slug（chNN-slug）。基礎章節維持溫和減壓的五步節奏，之後視課程內容在總目錄末尾加入「進階難點精講」（通常1章）與「考前模擬考」（1～2章，每課一道實戰綜合題：拆題意→四選一附完整solution與examShortcut→無選項practice附referenceSteps）；非考試自學則改為1章「綜合實戰驗收」。我說的「第1～3章」等是來源知識範圍，不是限制教材包只能有3個chNN：不可為湊章數而塞超過8課或省略收尾章，超過8課就拆成獨立遞增chNN（章名標上／下）；收尾章名標註來源範圍，如「第6章、第1–3章進階難點精講」「第7章、第1–3章綜合模擬考（一）」，日後擴充從下一個chNN接續。先別輸出JSON，請我核對後才進入階段二。');
    else if(action==='next')lines.push(chapters.length?'階段二：請從 '+nextChapterPrefix(existingPkg)+' 起編新章節，只輸出本批供網站合併匯入，勿重吐舊章。':'階段二：從 ch01 起精寫第1批（≤8課），每章／子章完整交付；若未建立總目錄請明說，不猜整體剩餘量。');
    else{const chapter=chapters.find(l=>l.id===rewriteChapterId);if(!chapter)throw Error('請選擇要深化／重寫的既有章節');lines.push('原地深化重寫：鎖定完整 chapterId '+chapter.id+'（'+chapter.title+'），沿用原完整 chapterId 與穩定 conceptId，不另換slug。現有觀念：'+chapter.concepts.map(c=>c.id+'｜'+c.title).join('；')+'。保留整章所有仍需的觀念，只輸出這一完整章供合併更新；若超過8課，先與我協商保留ID的處理方案，絕不部分覆蓋或偷改章號。');}
    lines.push('本領域五步教學：'+style.steps+'。'+style.practice,
      '兩階段與品質硬門檻：先總目錄＋批次規劃表，再按確認範圍精寫（明確選直接首批／原地重寫則照本輪範圍）。每批合計最多8課，小章不為湊滿而灌水；N≤8的單章完整交付，相鄰小章合計≤8可同批且保留獨立chapterId。N>8用k=ceil(N/8)取最少批數，q=floor(N/k)、r=N%k，前r批各q+1課、其餘各q課。如9→5/4、10→5/5、12→6/6、14→7/7、16→8/8、24→8/8/8；各子章用獨立遞增chNN防撞，chapterId須含英文小寫slug。不得把單課壓成口號、重複模板，takeaway／直覺／key分工；四項解析要說明為何對錯，quiz.solution完整詳解不可複製examShortcut；基礎課不硬塞高難度題或必附practice。有執行環境時先以程式驗算例題與選項數值，交付前可跑 validate-package.cjs --strict 自檢。',
      '使用 blanktime.study-package/v1。每批只含本批完整章的lessons／study；tasks用30／60分鐘，prerequisiteIds只填本章存在且較早的觀念，跨章先備寫concept.prerequisites文字；quiz有唯一正解的四選一與四項解析。已有教材在網站選「合併新增／原地更新章節」，不整份取代。',
      '省Token但不省教學：同對話回覆「繼續」接下一批；支援寫檔時直接寫UTF-8 精簡檔案。單章以「第N章、標題.json」命名，例如「第1章、MOSFET基礎.json」，lesson.title 必須與去副檔名的檔名相同。多章用「第4-5章、標題A與標題B.json」，各章仍使用自己的「第N章、標題」。移除或替換檔名內的斜線、反斜線、冒號、星號、問號、雙引號、角括號與直線符號，每批立即驗證並提供下載，不先印全文草稿再印JSON。全部完成後回覆「合併」，以程式合併已有檔案並驗證，勿由AI重寫整份。純聊天室則輸出單行JSON，網站逐批合併。',
      '每批僅挑最必要的1～3課畫圖（可0），其餘比較／步驟用table/list。SVG黑底#0D0E12、白線#F4F4F6、輔助#8C92A4，必填svg/alt/caption、正數viewBox、≤40960 bytes；僅svg-safety.js白名單靜態幾何與文字，禁止script／foreignObject／style／事件／外連，僅同圖defs marker可url(#id)。複雜3D圖解優先改用雙2D正交投影／剖面圖，標籤不壓線，caption說明各軸與箭頭。',
      '自編四選一或無選項短題確實需要電路圖、波形、幾何或空間示意時，可選填 quiz.diagram／practice.diagram，使用同一安全黑底白線 SVG 規格（kind: "svg"，type 可省略或填 "diagram"）。圖、alt 與 caption 只能提供題目已知條件，不可標出答案數值、解法或洩漏正解；不需要圖就省略。',
      '每次交付僅4～6行簡短回報：本批觀念數、真實來源頁次或自學規劃依據、實際驗證結果、warnings、下載與「進度：已完成X/Y章（第b/k批），還剩N個章節（M批）；下一批…，回覆『繼續』」。無確切總目錄必寫「尚未建立整學期總目錄，無法計算剩餘章節數」，不得猜數字。最後一批明示剩0章，可回覆『合併』或網站逐批匯入。',
      ...(action==='rewrite'||!studyPaces[pace].end?[]:[studyPaces[pace].end]),
      '完整Skill：'+skillUrl+'\n完整微課範例（照這份的深度寫）：'+exampleUrl);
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
    const r=payload.rules;
    return ['請使用留白日程每週排程 Skill：'+skillUrl,
      '以繁體中文規劃 '+payload.planWindow.from+' 至 '+payload.planWindow.to+'，目前台北時間為 '+payload.generatedAt+'。過去時段不可安排。',
      '第一步：先做「考前完成可行性評估」。逐科核對總課數、剩餘課數與工時（依 remainingConceptList 的分鐘數加總，兩個 30 分鐘單元可合排 1 小時，estimatedRemainingHours 已進位為整數小時）、考試時間與考前可用空檔（freeSlots、laterWeeks），明確回答：考試前能不能把全部章節完成？共需幾小時、考前可用幾小時？若來不及，具體建議如何調整每日讀書上限或取捨（例如先聚焦弱章），不可壓縮休息或默默漏排。',
      '第二步：依下列規則排出本週時間表：讀書一律整數小時（'+r.studyUnitMinutes+' 分鐘的倍數，不排 30 分鐘或 1.5 小時），優先從整點開始；1 小時可合排最多 '+r.lessonsPerHourMax+' 個連貫的 30 分鐘單元（同一事件以 conceptIds 陣列依序列出，conceptId 填第一個；跨章時可把前章最後一課與下一章第一課合排），60 分鐘單元獨立佔 1 小時；依課程與章節連貫度排 1–2 小時區塊，並把區塊適度分散在早上／下午／晚上；同一科每次連續最多 '+r.maxSameCourseRunMinutes/60+' 小時、每日最多 '+r.maxSameCourseDailyMinutes/60+' 小時；全天讀書不超過使用者上限 '+r.prefs.maxStudyMinutes+' 分鐘；同科'+(r.order==='weak'?'弱章（F／C）優先，但同章內照課次推進':'照章節與課次順序推進，前章未排完不得先排後章')+'；同科連讀滿 2 小時後若無他科可接，留 1 小時空白再排；不輸出「讀書後休息」或「彈性時間」卡片（番茄鐘每小時已內建休息），每日至少一段連續 '+r.minFlexMinutes+' 分鐘彈性時間直接留空並在文字回覆中明列；每天保留午餐（約 12:00，可於 11:00–14:00 內移動）與晚餐（約 18:00，課程占用時順延，可於 17:00–20:30 內移動）各 1 小時休息，不可因固定課表而取消；只用 freeSlots 的空檔，不覆蓋 existingSchedule，跨凌晨依實際日期分開存並避開 23:55–00:00。',
      '第三步：輸出可貼回「匯入 AI 排好的行程表」逐筆預覽的 events-only JSON：{"format":"blanktime.schedule/v1","courses":[],"events":[{"id":"本次唯一新ID","title":"課名・觀念","type":"study","date":"YYYY-MM-DD","start":"HH:MM","end":"HH:MM","courseId":"沿用提供的ID","conceptId":"沿用提供的ID","conceptIds":["選填：同一小時合排的觀念ID，依序最多 2 個"],"note":"安排理由","includeCalendar":false,"includeMatrix":false}]}。只輸出讀書（type=study）與必要的午晚餐休息（type=rest），不要輸出 type=flex 彈性卡片或讀書後休息卡片。沿用提供的 courseId／conceptId／conceptIds，不得偽造；不要輸出既有行程。',
      '章節的 included 為 false 代表使用者這次取消勾選，不可排入，也不計入可行性工時；estimatedRemainingHours 只計算已勾選章節。',
      '以下是排程資料包（JSON）：',JSON.stringify(payload,null,2)].join('\n');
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
    const lessons=new Map(existing.lessons.map(l=>[l.id,l])),study=new Map(existing.study.map(c=>[c.chapterId,c])),addedChapters=[],updatedChapters=[],removedConceptIds=[];
    const changed=new Set(incoming.lessons.map(l=>l.id));
    for(const chapter of incoming.lessons){const old=lessons.get(chapter.id);if(old){updatedChapters.push(chapter.id);const kept=new Set(chapter.concepts.map(c=>c.id));removedConceptIds.push(...old.concepts.filter(c=>!kept.has(c.id)).map(c=>c.id));}else addedChapters.push(chapter.id);lessons.set(chapter.id,chapter);}
    for(const chapter of incoming.study)study.set(chapter.chapterId,chapter);
    let mergedPkg={...existing};mergedPkg.lessons=[...lessons.values()].sort((a,b)=>Number(prefix(a.id))-Number(prefix(b.id)));mergedPkg.study=mergedPkg.lessons.map(l=>study.get(l.id));
    const order=new Map(mergedPkg.lessons.flatMap(l=>l.concepts).map((c,i)=>[c.id,i]));
    for(const chapter of mergedPkg.study)if(!changed.has(chapter.chapterId))for(const task of chapter.tasks)task.prerequisiteIds=task.prerequisiteIds.filter(id=>order.has(id)&&order.get(id)<order.get(task.conceptId));
    mergedPkg.warnings=[...new Set([...existing.warnings,...incoming.warnings])];mergedPkg.revision=incoming.revision;
    mergedPkg=automaticRevision(existing,mergedPkg);
    validate(mergedPkg);
    return {mergedPkg,addedChapters,updatedChapters,removedConceptIds,retainedChapters:existing.lessons.length-updatedChapters.length};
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
