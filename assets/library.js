(() => {
  'use strict';
  const store = window.BlanktimeStore || localStorage;
  const $ = id => document.getElementById(id), data = window.BlanktimeData;
  let pending = null, pendingContext = null, confirming = false;
  const text = (tag, value) => { const n = document.createElement(tag); n.textContent = value; return n; };
  function status(message) { window.BlanktimeLearningUI.toast(message); }
  function refreshCourses() {
    const courses = Object.values(data.library().courses);
    if (!courses.some(p => p.courseId === data.activeId()) && courses.length) data.select(courses[0].courseId);
    renderStudy();
    window.BlanktimeLearningUI.refresh();
  }
  function reloadLearning() { window.BlanktimeLearningUI.home(); }
  function invalidate() { pending = null; pendingContext = null; $('package-confirm').hidden = true; $('package-preview').replaceChildren(); }
  $('package-text').addEventListener('input', invalidate);
  $('package-file').onchange = async () => {
    invalidate();
    const file = $('package-file').files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { $('package-preview').textContent = '教材包請小於 5 MB；較大的課程請分章整理。'; return; }
    try { $('package-text').value = await file.text(); $('package-check').click(); }
    catch (e) { $('package-preview').textContent = '檔案讀取失敗：' + e.message; }
  };
  function modeTarget(){
    const id=$('material-target').value,existing=data.library().courses[id],field=$('material-import-mode-field'),mode=$('material-import-mode');
    field.hidden=!existing;if(!existing||!['replace','merge'].includes(mode.value))mode.value='replace';return {id,existing,mode:existing?mode.value:'replace'};
  }
  function prepare(){
    const input=$('package-text').value,pkg=window.BlanktimeLearningCore.normalizePackage(JSON.parse(input.replace(/^\uFEFF/,''))),counts=window.BlanktimeValidate(pkg);
    const target=modeTarget(),targetId=target.id,lib=data.library(),schedule=window.BlanktimePlanner.read(),core=window.BlanktimeLearningCore;
    if(target.mode==='merge'){
      const summary=core.mergeChapters(target.existing,pkg,{validatePackage:window.BlanktimeValidate}),clean=core.removeConceptPlans(schedule,targetId,summary.removedConceptIds);
      const removed=new Set(summary.removedConceptIds);
      return {pkg:summary.mergedPkg,incoming:pkg,input,counts:window.BlanktimeValidate(summary.mergedPkg),targetId,mode:'merge',baseRevision:target.existing.revision,basePackage:target.existing,summary,removedPlans:clean.removedEventIds.length,removedProgress:data.progress(targetId).filter(id=>removed.has(id)).length};
    }
    const result=core.prepareMaterialImport(pkg,lib,schedule,targetId);if(result.pkg.courseId!==pkg.courseId)window.BlanktimeValidate(result.pkg);
    const base=target.existing||lib.courses[result.pkg.courseId]||null,incomingLessonIds=new Set(result.pkg.lessons.map(l=>l.id));
    return {...result,input,counts,mode:'replace',baseRevision:base?.revision??null,basePackage:base,droppedChapters:base?base.lessons.filter(l=>!incomingLessonIds.has(l.id)):[]};
  }
  function preview(){
    invalidate();
    try{
      const result=prepare(),pkg=result.pkg,counts=result.counts;
      pending=pkg;pendingContext={input:result.input,targetId:result.targetId,mode:result.mode,owner:store.owner,baseRevision:result.baseRevision,basePackage:JSON.stringify(result.basePackage)};
      const host=$('package-preview'),row=window.BlanktimeLearningCore.catalog(window.BlanktimePlanner.read(),data.library().courses).find(r=>r.courseId===result.targetId);
      if(result.droppedChapters?.length){
        const warning=text('section','');warning.className='material-warning material-replace-warning';warning.setAttribute('role','alert');
        warning.append(text('strong','⚠ 目前為「整份取代」模式，確認後將刪除這門課原有的 '+result.droppedChapters.length+' 個章節（'+result.droppedChapters.map(l=>l.title).join('、')+'）！若你是要追加新章節或只更新單章，請改用合併模式。'));
        if(result.targetId){const merge=text('button','改用「合併新增／更新章節」模式（保留原有章節）');merge.type='button';merge.className='bt-primary';merge.onclick=()=>{$('material-import-mode').value='merge';$('material-import-mode').dataset.userChosen='true';preview();};warning.append(merge);}
        else{const merge=text('button','改用「合併新增／更新章節」模式（保留原有章節）');merge.type='button';merge.className='bt-primary';merge.onclick=()=>{window.BlanktimeLearningUI.importMaterial(pkg.courseId);};warning.append(merge);}
        host.append(warning);
      }
      host.append(text('h3',row?.title||pkg.title),text('p',`${counts.chapters} 章 · ${counts.concepts} 個觀念`));
      if(result.mode==='merge'){
        host.append(text('p',`合併至「${row?.title||pkg.title}」・保留識別碼 ${pkg.courseId}`));
        const names=ids=>ids.map(id=>pkg.lessons.find(l=>l.id===id).title).join('、')||'無';
        host.append(text('p','新增章節：'+names(result.summary.addedChapters)),text('p','原地更新：'+names(result.summary.updatedChapters)),text('p',`保留其他 ${result.summary.retainedChapters} 章；移除 ${result.summary.removedConceptIds.length} 個舊觀念，清理 ${result.removedProgress} 筆理解紀錄、${result.removedPlans} 筆未開始自動排程；其餘進度與熟悉度保留。`));
      }
      if(result.reason==='removed')host.append(text('p','原教材識別碼（'+result.originalId+'）曾永久清除，為避免與舊裝置紀錄衝突，本次匯入將自動改用新識別碼 '+pkg.courseId+'（課程名稱與全部章節不變）。原始 JSON 文字不會被改寫。'));
      if(result.reason==='trash'){
        host.append(text('p','同識別碼的舊教材目前在 30 天垃圾桶內，可直接以新識別碼 '+pkg.courseId+' 匯入此份新教材，或改至設定還原舊教材。原始 JSON 文字不會被改寫。'));
        const actions=text('div','');actions.className='dialog-actions';const restore=text('button','前往 30 天垃圾桶還原');restore.type='button';restore.onclick=()=>{$('material-import-dialog').close();window.BlanktimeSettings.open('trash');};actions.append(restore);host.append(actions);
      }
      const list=document.createElement('ul');for(const lesson of pkg.lessons)list.append(text('li',lesson.title+' · '+lesson.concepts.length+' 個觀念'));host.append(list);
      for(const warning of pkg.warnings)host.append(text('p','待核對：'+warning));$('package-confirm').hidden=false;
    }catch(e){
      invalidate();const host=$('package-preview');host.textContent='尚未匯入：'+e.message;
      const target=modeTarget();if(target.existing&&target.mode==='replace'){
        host.append(text('p','若要保留其他章節並加入這一章，請明確改用合併模式。整份取代的識別碼與刪章保護仍然有效。'));
        const change=text('button','改用「合併新增／更新章節」模式預覽');change.type='button';change.onclick=()=>{$('material-import-mode').value='merge';$('material-import-mode').dataset.userChosen='true';preview();};host.append(change);
      }
    }
  }
  $('package-check').onclick=preview;
  $('material-target').addEventListener('change',()=>{const mode=$('material-import-mode');if(mode.dataset.userChosen!=='true'&&data.library().courses[$('material-target').value])mode.value='merge';modeTarget();if($('package-text').value.trim())preview();else invalidate();});
  $('material-import-mode').addEventListener('change',()=>{$('material-import-mode').dataset.userChosen='true';if($('package-text').value.trim())preview();else invalidate();});
  function matchesPreview(fresh,context,pkg){return fresh.input===context.input&&fresh.targetId===context.targetId&&fresh.mode===context.mode&&fresh.baseRevision===context.baseRevision&&JSON.stringify(fresh.basePackage)===context.basePackage&&window.BlanktimeValue.equal(fresh.pkg,pkg);}
  function refreshChangedPreview(){preview();$('package-preview').append(text('p','教材、目標課程或匯入模式已變更，請核對更新後的預覽，再按一次確認匯入。'));}
  $('package-confirm').onclick=async()=>{
    if(!pending||!pendingContext||confirming)return;
    if(store.owner!==pendingContext.owner){invalidate();$('package-preview').textContent='帳號已變更，請重新預覽後再匯入。';return;}
    try{
      let fresh=prepare();
      if(!matchesPreview(fresh,pendingContext,pending)){refreshChangedPreview();return;}
      if(fresh.droppedChapters?.length){
        const context=pendingContext,pkg=pending;confirming=true;$('package-confirm').disabled=true;
        let accepted=false;
        try{accepted=await window.BlanktimeDialogs.ask('整份取代將刪除 '+fresh.droppedChapters.length+' 個原有章節：'+fresh.droppedChapters.map(l=>l.title).join('、')+'。未包含的章節不會保留；若只要追加或更新單章，請取消並改用合併模式。確定取代？',{title:'確認移除原有章節',accept:'刪除這些章節並取代',danger:true});}
        finally{confirming=false;$('package-confirm').disabled=false;}
        if(!accepted)return;
        if(store.owner!==context.owner){invalidate();$('package-preview').textContent='帳號已變更，請重新預覽後再匯入。';return;}
        if(!$('material-import-dialog').open)return;
        if(pendingContext!==context||pending!==pkg){refreshChangedPreview();return;}
        fresh=prepare();if(!matchesPreview(fresh,context,pkg)){refreshChangedPreview();return;}
      }
      const merged=pendingContext.mode==='merge',target=pendingContext.targetId;
      if(merged)data.mergePackageChapters(target,fresh.incoming);else data.importPackage(pending,target,{prepared:true});
      data.select(pending.courseId);
      $('package-text').value='';$('package-file').value='';invalidate();refreshCourses();if(merged)window.BlanktimeLearningUI.openHub(target);else reloadLearning();$('material-import-dialog').close();
      status(merged?'章節已合併，其他章節與既有學習記錄仍保留。':'教材已匯入。可以開始學習，讀書計畫也會顯示章節。');
    }catch(e){invalidate();$('package-preview').textContent='尚未匯入：'+e.message+'。請重新預覽，原教材仍保留。';}
  };
  const progressKey = id => 'blanktime:learning:progress:' + id;
  const masteryKey = id => 'blanktime:mastery:' + id;
  function renderStudy() {
    const host = $('study-live');
    host.replaceChildren();
    const courses = Object.values(data.library().courses);
    $('study-demo').hidden = courses.length > 0;
    if (!courses.length) return;
    for (const pkg of courses) {
      const completed = data.progress(pkg.courseId), mastery = JSON.parse(store.getItem(masteryKey(pkg.courseId)) || '{}');
      const section = document.createElement('section'); section.className = 'bt-course-plan';section.dataset.courseId=pkg.courseId;
      const formal=window.BlanktimeLearningCore.summary(pkg,completed,mastery,JSON.parse(store.getItem('blanktime:planner:v1')||'{}')).title;section.append(text('h3', formal));
      const dl=document.createElement('label');dl.textContent='這門課的考試／複習期限';const input=document.createElement('input');input.type='datetime-local';input.dataset.deadlineCourse=pkg.courseId;input.setAttribute('aria-label',formal+'考試期限');
      const at=JSON.parse(store.getItem('blanktime:planner:v1')||'{}').deadlines?.[pkg.courseId]?.at;
      if(at){const d=new Date(at);input.value=window.BlanktimePlannerCore.dateKey(d)+'T'+window.BlanktimePlannerCore.time(d.getHours()*60+d.getMinutes());}
      input.onchange=()=>{window.BlanktimePlanner.setDeadline(pkg.courseId,input.value?new Date(input.value).toISOString():null);renderStudy();};dl.append(input);section.append(dl);
      if(at)section.append(text('p',new Date(at).toLocaleString('zh-TW')+'・'+(window.BlanktimePlanner?.deadlineLabel(at)||'')));

      const list = document.createElement('ul'); list.className = 'bt-chapters';
      for (const lesson of pkg.lessons) {
        const item = document.createElement('li'), select = document.createElement('select');
        select.setAttribute('aria-label', lesson.title + '熟悉度');
        for (const grade of ['', 'A+', 'A', 'B', 'C', 'F']) { const o = text('option', grade || '未評估'); o.value = grade; select.append(o); }
        select.value = mastery[lesson.id] ?? pkg.study.find(s => s.chapterId === lesson.id)?.mastery ?? '';
        select.onchange = () => {
          const next = {...mastery, [lesson.id]:select.value};
          try { store.setItem(masteryKey(pkg.courseId), JSON.stringify(next)); renderStudy(); }
          catch { select.value = mastery[lesson.id] || ''; status('瀏覽器無法儲存熟悉度，原記錄仍保留。'); }
        };
        const info = document.createElement('div'), count = lesson.concepts.filter(c => completed.includes(c.id)).length;
        info.append(text('strong', lesson.title), text('span', `已確認理解 ${count} / ${lesson.concepts.length} 個觀念`));
        const grade = select.value;
        info.append(text('span', ({'A+':'已完全精熟，考前快速瀏覽即可',A:'複習重點與進階應用',B:'整理筆記並練習表達',C:'例題練習與弱點補強',F:'從基礎觀念重新建立'})[grade] || '先學習，再評估熟悉程度'));
        const go = text('button', count ? '接續學習' : '開始學習'); go.type = 'button';
        go.onclick = () => {
          data.openConcept(pkg.courseId,(lesson.concepts.find(c => !completed.includes(c.id)) || lesson.concepts[0]).id);
        };
        item.append(select, info, go); list.append(item);
      }
      section.append(list); host.append(section);
    }
    host.append(text('p', '讀書進度與章節熟悉度分開記錄，答對一題不會自動升級。可在上方預覽一週規則排程，確認後加入每日安排。'));
  }
  $('copy-prompt').onclick = async () => {
    const prompt = [
      '請用《考古題導向的漸進式精熟教學法》整理我的教材，來源優先：教授筆記／投影片 ＞ 歷屆考古題 ＞ 原文書。採強制兩階段，不得先吐整學期壓縮模板。',
      '階段一：先列整學期總目錄（courseId、固定chNN章節ID與章名、逐課觀念、期中／期末考期、已讀頁次與缺漏），必附批次規劃表（批次1～k、章號、觀念數、來源頁次），請我核對並指定起始批次後才精寫。',
      '每批合計最多8課。相鄰小章合計≤8可同批（4+4），各自保留chapterId；大章N>8以k=ceil(N/8)均勻拆分：12→6/6、14→7/7、36→8/7/7/7/7、9→5/4，避免8+1。子章須獨立遞增且未佔用的chNN前綴，如ch04-mos-1、ch05-mos-2，不可共用ch04；原地更新沿用既有完整chapterId與穩定conceptId，不重吐舊批。每章／子章必須在單一批次完整交付，勿把同一chapterId拆成部分觀念反覆覆蓋。',
      '階段二：同對話輸入「繼續」即依核對批次表產出下一批，不強制開新對話或重傳仍可讀教材。直接寫UTF-8 minified的batch-01.json等獨立檔案，每批立即驗證、提供下載保底，聊天室只回報4～6行：批次與觀念數、頁次、實際驗證結果、warnings及必報進度行（下載連結可合併成行）；禁止先印全文教學草稿再印JSON第二遍。檔案失效請明說並要求補回必要來源或已下載批次。',
      '每次交付JSON（含純聊天室）必報「總進度與剩餘章節」一行，以核對後總目錄及實際交付計算，不重複計算重發／原地更新章節；章數、批數分開計算。例：進度：已完成2/12章（第2/15批），還剩10個章節（13批）待產出；下一批：第3章ch03-xxx（預估7課），回覆「繼續」即產出下一批，全部完成後回覆「合併」打包。沒有確切總目錄則明寫「尚未建立整學期總目錄，無法計算剩餘章節數」，不得猜數字。最後一批改報「進度：全部X/X章（共k批）已產出完成，還剩0個章節；可回覆「合併」由程式打包成單檔，或直接分批合併匯入網站。」純聊天室無寫檔工具則僅引導網站合併，不承諾下載。',
      '全部批次完成後，我輸入「合併」時，用程式讀取既有批次檔，核對同一courseId、章號防撞，依章號合併lessons/study、去重warnings並安全升版，驗證後提供單一blanktime.study-package/v1精簡.json下載，不讓AI重寫全文。無寫檔／下載工具則每輪直接輸出單行minified JSON，提醒在網站選目標課程的「合併新增／原地更新章節」逐批拼入，勿在聊天室重印合併大JSON或提供假下載連結。',
      '省Token只省重複輸出、多餘縮排和非必要SVG，絕不縮水單課深度：每課從零一次一個核心觀念、具體類比與主動減壓、table/list講透因果差異、公式來源／符號／單位／適用條件、逐步列式與代入數值例題、key/shortcut/note框、四選一變化題及四項解析、solution完整推導與examShortcut速解、nextPreview；以7分制分開評估選對和獨立推導。takeaway、直覺與key框不可重貼同句，solution不可複製examShortcut，不得用1～2句口號模板充數；沒有SVG小節順編不跳號。',
      '輸出blanktime.study-package/v1；revision選填，AI無需手動維護或猜測版本號，網站互動匯入自動管理內部同步序號（同內容冪等保留、內容更新自動遞增），不因舊序號阻擋；title保持乾淨課名、正式課名不變。每批獨立驗證；prerequisiteIds僅指本章存在的較早conceptId，跨章／跨批先備寫concept.prerequisites文字。來源集中lesson.sources／concept.sources，缺漏列warnings，不捏造頁碼／考古題，不加審計段／重複origin／空泛先備；sections按教學順序，僅collapsible:true收合。數學符號、星號、上標與單位完整在LaTeX內，例如$\\mathrm{cm}^{-3}$、$R_C^*$，禁止$R_C$*等混寫；JSON反斜線須合法轉義。',
      '每批≤8課僅挑最需要結構／電路／場線／波形直覺的1～3課畫精簡安全SVG（無需圖可0），其餘用table/list；刪冗餘空白與無用defs，不犧牲可讀性。diagram kind:svg必附svg/alt/caption、正數viewBox、≤40960 UTF-8 bytes；#0D0E12黑底、#F4F4F6主線、#8C92A4輔助、#58A6FF方向，必要時柔和結構填色及文字標籤；禁止script、foreignObject、事件、style、外連，僅同圖defs marker可url(#id)。',
      '已有教材預設合併，整份取代保留刪章警告、一鍵改合併與二次確認；識別碼及雲端／備份防復活保護不變。完整Skill與格式／合併規則：'+new URL('skills/blanktime-study-coach/SKILL.md',location.href).href+'；自編範例：'+new URL('skills/blanktime-study-coach/examples/chalkboard-package.json',location.href).href
    ].join('\n');

    try { await navigator.clipboard.writeText(prompt); $('prompt-status').textContent = '已複製，貼到 ChatGPT／Gemini 並附上教材即可。'; return true; }
    catch { $('prompt-status').textContent = prompt; return false; }
  };
  window.addEventListener('storage', e => { if(e.key?.startsWith('blanktime:learning:progress:')) renderStudy(); });
  window.addEventListener('blanktime:course-selected',()=>{refreshCourses();status('目前課程：'+(window.BlanktimeLearningUI?.catalog().find(r=>r.courseId===data.activeId())?.title||data.active()?.title||''));});
  window.addEventListener('blanktime:planner-updated',renderStudy);
  window.addEventListener('blanktime:study', () => { try {renderStudy();} catch(e){status(e.message);} });
  window.addEventListener('blanktime:library-refresh', () => { try { refreshCourses(); } catch(e) { status(e.message); } });
  try {refreshCourses();} catch(e) {status('無法讀取本機資料：' + e.message);}
})();
