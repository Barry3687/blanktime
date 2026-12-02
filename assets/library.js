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
  let transferId=0,promptSignature='';
  function currentPromptOptions(){
    const id=$('material-target').value,row=window.BlanktimeLearningUI.catalog().find(r=>r.courseId===id),pkg=data.library().courses[id]||null;
    const base=location.href||(location.origin+location.pathname);
    return {courseTitle:row?.title||pkg?.title||'',courseId:id,existingPkg:pkg,track:$('prompt-track').value||'stem',hasSource:$('prompt-source').value!=='none',action:$('prompt-action').value||'roadmap',rewriteChapterId:$('prompt-rewrite-chapter').value,goalText:$('prompt-goal').value||'',skillUrl:new URL('skills/blanktime-study-coach/SKILL.md',base).href,exampleUrl:new URL('skills/blanktime-study-coach/examples/minimal-package.json',base).href};
  }
  function refreshPrompt(force=false){
    const core=window.BlanktimeLearningCore,options=currentPromptOptions(),chapters=options.existingPkg?.lessons||[],signature=JSON.stringify([options.courseId,chapters.map(c=>[c.id,c.title])]),action=$('prompt-action');
    if(force||signature!==promptSignature){
      const oldAction=action.value,oldChapter=$('prompt-rewrite-chapter').value;promptSignature=signature;action.replaceChildren();
      let prefix='';try{prefix=core.nextChapterPrefix(options.existingPkg);}catch{prefix='章號已滿，請另建課程';}
      const choices=chapters.length?[['next','繼續新增下一批章節（從 '+prefix+' 起）'],['rewrite','深化／重寫既有某一章'],['roadmap','擴充後續學習總目錄']]:[['roadmap','規劃整套學習總目錄'],['next','直接從第 1 章開始寫']];
      for(const [value,label] of choices){const o=text('option',label);o.value=value;action.append(o);}action.value=!force&&choices.some(c=>c[0]===oldAction)?oldAction:choices[0][0];
      const select=$('prompt-rewrite-chapter');select.replaceChildren();for(const chapter of chapters){const o=text('option',chapter.title);o.value=chapter.id;select.append(o);}select.value=chapters.some(c=>c.id===oldChapter)?oldChapter:chapters[0]?.id||'';
    }
    const count=chapters.length;$('prompt-course-status').textContent=(options.courseTitle?'「'+options.courseTitle+'」・':'')+(count?'已有 '+count+' 章，新教材可安全接續加入。':'目前 0 章，可以先規劃完整學習路線。');
    $('prompt-rewrite-field').hidden=action.value!=='rewrite';$('prompt-goal').placeholder=({stem:'例：從零理解基本電路與公式應用',language:'例：零基礎學日文五十音與基本問候',skill:'例：零基礎學木吉他基礎和弦與 4/4 拍刷法',general:'例：從零學 Python，能寫出記帳小工具'})[options.track];
    try{const prompt=core.buildStudyPrompt(currentPromptOptions());$('study-prompt-preview').textContent=prompt;$('copy-prompt').disabled=false;return prompt;}
    catch(e){$('study-prompt-preview').textContent=e.message;$('copy-prompt').disabled=true;return null;}
  }
  function showImportFailure(message){
    const host=$('package-preview');host.replaceChildren(text('p','尚未匯入：'+message));
    const actions=text('div','');actions.className='dialog-actions material-fix-actions';const fix=text('button','📋 複製修正訊息給 AI');fix.type='button';fix.onclick=async()=>{const prompt=window.BlanktimeLearningCore.buildFixPrompt(message,currentPromptOptions().courseTitle);try{await navigator.clipboard.writeText(prompt);$('package-transfer-status').textContent='修正訊息已複製，貼回原AI對話後重新帶回完整教材即可。';}catch{const fallback=text('pre',prompt);fallback.className='material-fix-text';actions.replaceChildren(fix,fallback);$('package-transfer-status').textContent='瀏覽器未允許複製，請選取下方修正訊息手動複製。';}};actions.append(fix);host.append(actions);
  }
  function checkSize(raw){if(new TextEncoder().encode(raw).byteLength>5*1024*1024)throw Error('教材內容請小於 5 MB；較大的課程請分章整理。');}
  $('package-text').addEventListener('input',()=>{transferId++;invalidate();});
  async function readPackageFile(file){
    invalidate();const token=++transferId,owner=store.owner,target=$('material-target').value;if(!file)return;
    try{if(!/\.(json|txt)$/i.test(file.name))throw Error('請選擇 AI 產出的 .json 或 .txt 教材檔案。');if(file.size>5*1024*1024)throw Error('教材包請小於 5 MB；較大的課程請分章整理。');const raw=await file.text();if(token!==transferId||owner!==store.owner||target!==$('material-target').value)return;checkSize(raw);$('package-text').value=raw;$('package-transfer-status').textContent='已讀取「'+file.name+'」，請核對下方教材預覽。';$('package-check').click();}
    catch(e){if(token===transferId){invalidate();showImportFailure('檔案讀取失敗：'+e.message);}}
  }
  $('package-file').onchange=()=>readPackageFile($('package-file').files[0]);
  const dropzone=$('package-dropzone');dropzone.onclick=()=>$('package-file').click();
  dropzone.addEventListener('dragover',e=>{e.preventDefault();dropzone.classList.add('is-dragover');});
  dropzone.addEventListener('dragleave',()=>dropzone.classList.remove('is-dragover'));
  dropzone.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();dropzone.classList.remove('is-dragover');const files=e.dataTransfer?.files;if(files?.length!==1){invalidate();showImportFailure('一次請放入一份教材檔案，確認加入後再放下一批。');return;}readPackageFile(files[0]);});
  $('package-paste').onclick=async()=>{
    invalidate();const token=++transferId,owner=store.owner,target=$('material-target').value;let raw;
    try{raw=await navigator.clipboard.readText();}
    catch{if(token!==transferId)return;$('package-manual-details').open=true;$('package-text').focus();$('package-transfer-status').textContent='瀏覽器未允許讀取剪貼簿。請在文字框按 Ctrl+V（Mac 用 ⌘V）貼上，再按「預覽匯入內容」。';return;}
    if(token!==transferId||owner!==store.owner||target!==$('material-target').value)return;
    try{checkSize(raw);$('package-text').value=raw;$('package-transfer-status').textContent='已貼上AI內容，請核對下方教材預覽。';$('package-check').click();}catch(e){showImportFailure(e.message);}
  };
  $('material-import-dialog').addEventListener('close',event=>{if(event.currentTarget.open)return;transferId++;invalidate();});
  function modeTarget(){
    const id=$('material-target').value,existing=data.library().courses[id],field=$('material-import-mode-field'),mode=$('material-import-mode');
    field.hidden=!existing;if(!existing||!['replace','merge'].includes(mode.value))mode.value='replace';return {id,existing,mode:existing?mode.value:'replace'};
  }
  function prepare(){
    const input=$('package-text').value;checkSize(input);const pkg=window.BlanktimeLearningCore.normalizePackage(window.BlanktimeLearningCore.extractPackageJson(input)),counts=window.BlanktimeValidate(pkg);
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
      if(result.mode!=='merge')host.append(text('p','即將為「'+(row?.title||pkg.title)+'」加入 '+counts.chapters+' 章（共 '+counts.concepts+' 個觀念）。'+(result.basePackage?'本輪為整份取代，請先核對章節清單與上方警告。':'確認前不會變更其他課程；加入後即可開始學習。')));
      if(result.mode==='merge'){
        const kept=result.summary.removedConceptIds.length===0?'原有章節與學習進度完整保留。':'其他章節與仍存在觀念的進度保留；本章移除內容會依下方摘要清理。';host.append(text('p','即將為「'+(row?.title||pkg.title)+'」新增 '+result.summary.addedChapters.length+' 章／更新 '+result.summary.updatedChapters.length+' 章（本批共 '+result.incoming.lessons.reduce((n,l)=>n+l.concepts.length,0)+' 個觀念）。'+kept));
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
      invalidate();showImportFailure(e.message);const host=$('package-preview');
      const target=modeTarget();if(target.existing&&target.mode==='replace'){
        host.append(text('p','若要保留其他章節並加入這一章，請明確改用合併模式。整份取代的識別碼與刪章保護仍然有效。'));
        const change=text('button','改用「合併新增／更新章節」模式預覽');change.type='button';change.onclick=()=>{$('material-import-mode').value='merge';$('material-import-mode').dataset.userChosen='true';preview();};host.append(change);
      }
    }
  }
  $('package-check').onclick=preview;
  $('material-target').addEventListener('change',()=>{transferId++;refreshPrompt(true);const mode=$('material-import-mode');if(mode.dataset.userChosen!=='true'&&data.library().courses[$('material-target').value])mode.value='merge';modeTarget();if($('package-text').value.trim())preview();else invalidate();});
  $('material-import-mode').addEventListener('change',()=>{transferId++;$('material-import-mode').dataset.userChosen='true';if($('package-text').value.trim())preview();else invalidate();});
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
    }catch(e){invalidate();showImportFailure(e.message+'。請重新預覽，原教材仍保留。');}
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
  // buildStudyPrompt centralizes 兩階段, prerequisiteIds and examShortcut requirements across entry points.
  $('copy-prompt').onclick=async()=>{
    const prompt=refreshPrompt();if(!prompt){$('prompt-status').textContent=$('study-prompt-preview').textContent;return false;}
    try{await navigator.clipboard.writeText(prompt);$('prompt-status').textContent='已複製專屬指令，貼到AI對話即可；有參考教材時再附上檔案。';return true;}
    catch{$('study-prompt-details').open=true;$('prompt-status').textContent='瀏覽器未允許自動複製，請從下方預覽手動複製指令。';window.BlanktimeLearningUI.toast('請到「加入教材 → 預覽指令與格式參考」手動複製。');return false;}
  };
  for(const id of ['prompt-track','prompt-source','prompt-action','prompt-rewrite-chapter'])$(id).addEventListener('change',()=>refreshPrompt());$('prompt-goal').addEventListener('input',()=>refreshPrompt());
  window.BlanktimeMaterialWizard=Object.freeze({refreshPrompt,useCourse(id=''){
    const select=$('material-target');select.replaceChildren();const first=text('option','獨立教材（不指定課程）');first.value='';select.append(first);const rows=window.BlanktimeLearningUI.catalog();for(const row of rows){const o=text('option',row.title);o.value=row.courseId;select.append(o);}select.value=rows.some(row=>row.courseId===id)?id:'';const mode=$('material-import-mode');mode.value=data.library().courses[select.value]?'merge':'replace';mode.dataset.userChosen='false';select.dispatchEvent(new Event('change'));return refreshPrompt(true);
  }});
  refreshPrompt();window.addEventListener('blanktime:library-refresh',()=>refreshPrompt());
  window.addEventListener('storage', e => { if(e.key?.startsWith('blanktime:learning:progress:')) renderStudy(); });
  window.addEventListener('blanktime:course-selected',()=>{refreshCourses();status('目前課程：'+(window.BlanktimeLearningUI?.catalog().find(r=>r.courseId===data.activeId())?.title||data.active()?.title||''));});
  window.addEventListener('blanktime:planner-updated',renderStudy);
  window.addEventListener('blanktime:study', () => { try {renderStudy();} catch(e){status(e.message);} });
  window.addEventListener('blanktime:library-refresh', () => { try { refreshCourses(); } catch(e) { status(e.message); } });
  try {refreshCourses();} catch(e) {status('無法讀取本機資料：' + e.message);}
})();
