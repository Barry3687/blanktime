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
  function buildStudyPrompt({courseTitle='',courseId='',existingPkg=null,track='stem',hasSource=true,action='roadmap',rewriteChapterId='',goalText='',skillUrl='',exampleUrl=''}={}){
    if(!Object.hasOwn(studyTracks,track))throw Error('請選擇有效的學習領域');if(!['roadmap','next','rewrite'].includes(action))throw Error('請選擇這輪想做的事');
    const chapters=existingPkg?.lessons||[],style=studyTracks[track],id=existingPkg?.courseId||courseId;
    const lines=['請依留白日程教材教練製作繁體中文、一次一個觀念的完整微課。課程：'+(courseTitle||existingPkg?.title||'請依下方目標先確認課程名稱')+'。',
      '學習領域：'+track+'（'+style.label+'）；目前程度／目標：'+(goalText.trim()||'請先釐清必要的程度與目標缺口，不重問已提供資訊')+'。',
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)?'固定 courseId：'+id+'；後續批次沿用，不擅自改課名與ID。':'請為這門課規劃穩定的英文小寫連字號 courseId；網站目標課程識別碼不是教材包ID，不直接照抄。',
      hasSource?'有參考教材：我會附講義／PDF／考古題／其他來源，請先實際逐頁核對，lesson.sources 的 pages／pdfPages 只填真實頁次；看不清或未讀範圍列 warnings，絕不捏造。':'無參考教材：從零規劃系統化自學課綱；lesson.sources 仍須非空且有唯一 id／title，例如 {"id":"plan","title":"自學課綱規劃（無外部 PDF）"}。省略 pages／pdfPages，不填假頁碼，也不假稱引用課本或考古題。',
      '目前已有 '+chapters.length+' 章。'+(chapters.length?'既有章節（不要重複新增已學內容）：\n'+chapters.map(l=>l.id+'｜'+l.title).join('\n'):'尚無已匯入章節。')];
    if(action==='roadmap')lines.push('本輪只做階段一：'+(chapters.length?'擴充後續學習總目錄，保留既有章節與ID':'規劃完整學習總目錄')+'，列固定章號／章名／逐課觀念／來源或規劃依據；附每批≤8課的均勻批次規劃表。先別輸出JSON，請我核對後才進入階段二。');
    else if(action==='next')lines.push(chapters.length?'階段二：請從 '+nextChapterPrefix(existingPkg)+' 起編新章節，只輸出本批供網站合併匯入，勿重吐舊章。':'階段二：從 ch01 起精寫第1批（≤8課），每章／子章完整交付；若未建立總目錄請明說，不猜整體剩餘量。');
    else{const chapter=chapters.find(l=>l.id===rewriteChapterId);if(!chapter)throw Error('請選擇要深化／重寫的既有章節');lines.push('原地深化重寫：鎖定完整 chapterId '+chapter.id+'（'+chapter.title+'），沿用原完整 chapterId 與穩定 conceptId，不另換slug。現有觀念：'+chapter.concepts.map(c=>c.id+'｜'+c.title).join('；')+'。保留整章所有仍需的觀念，只輸出這一完整章供合併更新；若超過8課，先與我協商保留ID的處理方案，絕不部分覆蓋或偷改章號。');}
    lines.push('本領域五步教學：'+style.steps+'。'+style.practice,
      '兩階段與品質硬門檻：先總目錄＋批次規劃表，再按確認範圍精寫（明確選直接首批／原地重寫則照本輪範圍）。每批合計最多8課；相鄰小章合計≤8可同批但保留獨立chapterId。N>8以k=ceil(N/8)均勻拆分，如12→6/6、14→7/7、36→8/7/7/7/7；各子章用獨立遞增chNN防撞。不得把單課壓成口號、重複模板，takeaway／直覺／key分工；quiz.solution完整詳解不可複製examShortcut。',
      '使用 blanktime.study-package/v1。每批只含本批完整章的lessons／study；tasks用30／60分鐘，prerequisiteIds只填本章存在且較早的觀念，跨章先備寫concept.prerequisites文字；quiz有唯一正解的四選一與四項解析。已有教材在網站選「合併新增／原地更新章節」，不整份取代。',
      '省Token但不省教學：同對話回覆「繼續」接下一批；支援寫檔時直接寫UTF-8 minified batch-01.json等檔案，每批立即驗證並提供下載，不先印全文草稿再印JSON。全部完成後回覆「合併」，以程式合併已有檔案並驗證，勿由AI重寫整份。純聊天室則輸出單行JSON，網站逐批合併。',
      '每批僅挑最必要的1～3課畫圖（可0），其餘比較／步驟用table/list。SVG黑底#0D0E12、白線#F4F4F6、輔助#8C92A4，必填svg/alt/caption、正數viewBox、≤40960 bytes；僅svg-safety.js白名單靜態幾何與文字，禁止script／foreignObject／style／事件／外連，僅同圖defs marker可url(#id)。',
      '每次交付僅4～6行簡短回報：本批觀念數、真實來源頁次或自學規劃依據、實際驗證結果、warnings、下載與「進度：已完成X/Y章（第b/k批），還剩N個章節（M批）；下一批…，回覆『繼續』」。無確切總目錄必寫「尚未建立整學期總目錄，無法計算剩餘章節數」，不得猜數字。最後一批明示剩0章，可回覆『合併』或網站逐批匯入。',
      '完整Skill：'+skillUrl+'\n格式與自編範例：'+exampleUrl);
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

  function searchCourseConcepts(pkg,query,{completed=[]}={}){
    const plain=value=>String(value??'').normalize('NFKC').replace(/\\[()[\]]/g,'').replace(/[{}$]/g,'').replace(/\s+/g,' ').trim();
    const words=plain(query).toLowerCase().split(/\s+/).filter(Boolean);if(!words.length)return [];
    const done=new Set(completed),results=[];
    for(const [chapterIndex,chapter] of (pkg?.lessons||[]).entries())for(const [conceptIndex,concept] of (chapter.concepts||[]).entries()){
      const parts=[chapter.title,concept.title,concept.goal,concept.takeaway,...(concept.prerequisites||[])];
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
  function next(pkg,completed=[],last=''){
    const all=pkg.lessons.flatMap(l=>l.concepts.map(c=>({chapterId:l.id,conceptId:c.id})));
    return all.find(x=>x.conceptId===last&&!completed.includes(x.conceptId))||all.find(x=>!completed.includes(x.conceptId))||all[0]||null;
  }
  function position(x,y,width,height,vw,vh){return {left:Math.max(8,Math.min(x,vw-width-8)),top:Math.max(8,Math.min(y,vh-height-8))};}
  function moved(start,point){return Math.hypot(point.x-start.x,point.y-start.y)>10;}
  function recent(ids,courses){if(!Array.isArray(ids))ids=[];return [...new Set([...ids,...Object.keys(courses)])].filter(id=>Object.hasOwn(courses,id));}
  function courseTasks(pkg,completed,mastery,schedule){
    const tasks=[],deadline=P.courseDeadline(schedule,pkg.courseId).at;
    for(const chapter of pkg.study){const lesson=pkg.lessons.find(l=>l.id===chapter.chapterId),grade=mastery[lesson.id]||chapter.mastery,chapterIndex=pkg.lessons.indexOf(lesson)+1;
      for(const task of chapter.tasks){if(completed.includes(task.conceptId))continue;const index=lesson.concepts.findIndex(c=>c.id===task.conceptId),concept=lesson.concepts[index];
        tasks.push({id:pkg.courseId+':'+task.conceptId,title:formalTitle(pkg,schedule)+'・第'+chapterIndex+'章・第'+(index+1)+'課 '+concept.title,courseId:pkg.courseId,conceptId:concept.id,chapterId:lesson.id,mastery:grade||null,minutes:['F','C'].includes(grade)?60:task.minutes,deadline,importance:({F:85,C:75,B:60,A:40,'A+':25})[grade]||65,prerequisites:task.prerequisiteIds.filter(id=>!completed.includes(id)).map(id=>pkg.courseId+':'+id)});
      }}return tasks;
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
    for(const c of out.courses)if(row.slotIds.includes(c.id)){c.linkedCourseId=packageId;c.updatedAt=now;}
    for(const c of out.studyCourses||[])if(row.manualIds.includes(c.id)){c.linkedCourseId=packageId;c.updatedAt=now;}
    for(const e of out.events)if(ids.has(e.courseId)){e.courseId=packageId;e.updatedAt=now;}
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
    const removed=out.events.filter(e=>e.courseId===courseId&&e.type==='study'&&e.source==='plan'&&(removedIds.has(e.conceptId)||conceptIds.some(id=>e.taskId===courseId+':'+id))&&!P.retainPlan(e,now));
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
    const nextSchedule=JSON.parse(JSON.stringify(schedule));const removed=nextSchedule.events.filter(e=>e.courseId===pkg.courseId&&e.type==='study'&&e.source==='plan'&&(e.chapterId===chapterId||deleted.has(e.conceptId)||conceptIds.some(id=>e.taskId===pkg.courseId+':'+id))&&e.start&&!P.retainPlan(e,now));
    nextSchedule.events=nextSchedule.events.filter(e=>!removed.includes(e));nextSchedule.tombstones=[...new Set([...(nextSchedule.tombstones||[]),...removed.map(e=>e.id)])];
    return {lastChapter:false,nextPkg,conceptIds,completed:completed.filter(id=>!deleted.has(id)),lastId:deleted.has(lastId)?null:lastId,mastery:nextMastery,schedule:P.validate(nextSchedule)};
  }
  const api={nextChapterPrefix,buildStudyPrompt,extractPackageJson,buildFixPrompt,searchCourseConcepts,normalizePackage,sameContent,automaticRevision,mergeChapters,removeConceptPlans,nextAvailableCourseId,prepareMaterialImport,removeChapter,catalog,catalogSummary,bindMaterial,summary,next,position,moved,recent,courseTasks};if(typeof module!=='undefined')module.exports=api;else scope.BlanktimeLearningCore=api;
})(typeof window==='undefined'?globalThis:window);
