(() => {
  'use strict';
  const store = window.BlanktimeStore || localStorage;
  const $ = id => document.getElementById(id), data = window.BlanktimeData;
  let fileName="",fileInput="",useFileName=true,importFiles=[];
  let pending = null, pendingContext = null, confirming = false;
  const text = (tag, value) => { const n = document.createElement(tag); n.textContent = value; return n; };
  function status(message) { window.BlanktimeLearningUI.toast(message); }
  function refreshCourses() {
    const courses = Object.values(data.library().courses);
    if (!courses.some(p => p.courseId === data.activeId()) && courses.length) data.select(courses[0].courseId);
    window.BlanktimeLearningUI.refresh();
  }
  function reloadLearning() { window.BlanktimeLearningUI.home(); }
  function invalidate() { $('package-use-filename-field').hidden=true; pending = null; pendingContext = null; $('package-confirm').hidden = true; $('package-preview').replaceChildren(); }
  let transferId=0,promptSignature='',updateCourse='';const updatePicked=new Set();
  function currentPromptOptions(){
    const id=$('material-target').value,row=window.BlanktimeLearningUI.catalog().find(r=>r.courseId===id),pkg=data.library().courses[id]||null;
    const base=location.href||(location.origin+location.pathname);
    return {courseTitle:row?.title||pkg?.title||'',courseId:id,existingPkg:pkg,track:$('prompt-track').value||'stem',hasSource:$('prompt-source').value!=='none',source:$('prompt-source').value||'provided',videoUrls:$('prompt-videos').value||'',action:$('prompt-action').value||'roadmap',rewriteChapterId:$('prompt-rewrite-chapter').value,goalText:$('prompt-goal').value||'',pace:$('prompt-pace').value||'auto',updateChapterIds:[...updatePicked],skillUrl:new URL('skills/blanktime-study-coach/SKILL.md',base).href,exampleUrl:new URL('skills/blanktime-study-coach/examples/teaching-style-package.json',base).href};
  }
  function renderUpdateChapters(chapters){
    const list=$('prompt-update-chapters');list.replaceChildren();
    for(const chapter of chapters){const label=text('label',''),box=document.createElement('input');label.className='prompt-chapter-option';box.type='checkbox';box.value=chapter.id;box.checked=updatePicked.has(chapter.id);
      box.addEventListener('change',()=>{if(box.checked)updatePicked.add(chapter.id);else updatePicked.delete(chapter.id);refreshPrompt();});
      label.append(box,text('span',chapter.title),text('span',(chapter.concepts||[]).length+' 課'));list.append(label);}
  }
  function refreshPrompt(force=false){
    const core=window.BlanktimeLearningCore,options=currentPromptOptions(),chapters=options.existingPkg?.lessons||[],signature=JSON.stringify([options.courseId,chapters.map(c=>[c.id,c.title])]),action=$('prompt-action');
    if(force||signature!==promptSignature){
      const oldAction=action.value,oldChapter=$('prompt-rewrite-chapter').value;promptSignature=signature;action.replaceChildren();
      let prefix='';try{prefix=core.nextChapterPrefix(options.existingPkg);}catch{prefix='章號已滿，請另建課程';}
      const choices=chapters.length?[['next','繼續新增下一批章節（從 '+prefix+' 起）'],['update','更新現有課程（新講義／勘誤，可多章）'],['rewrite','深化／重寫既有某一章'],['roadmap','擴充後續學習總目錄'],['regenerate','教材全部重新生成（保留可沿用的進度）']]:[['roadmap','規劃整套學習總目錄'],['next','直接從第 1 章開始寫']];
      for(const [value,label] of choices){const o=text('option',label);o.value=value;action.append(o);}action.value=!force&&choices.some(c=>c[0]===oldAction)?oldAction:choices[0][0];
      const select=$('prompt-rewrite-chapter');select.replaceChildren();for(const chapter of chapters){const o=text('option',chapter.title);o.value=chapter.id;select.append(o);}select.value=chapters.some(c=>c.id===oldChapter)?oldChapter:chapters[0]?.id||'';
      // 更新範圍可勾一章或多章；換課程就清空，同課程重畫只保留仍存在的章。
      if(updateCourse!==options.courseId){updatePicked.clear();updateCourse=options.courseId;}
      for(const id of [...updatePicked])if(!chapters.some(c=>c.id===id))updatePicked.delete(id);
      renderUpdateChapters(chapters);
    }
    const count=chapters.length;$('prompt-course-status').textContent=(options.courseTitle?'「'+options.courseTitle+'」・':'')+(count?'已有 '+count+' 章，新教材可安全接續加入。':'目前 0 章，可以先規劃完整學習路線。');
    $('prompt-rewrite-field').hidden=action.value!=='rewrite';
    const updating=action.value==='update';$('prompt-update-field').hidden=!updating;$('prompt-update-summary').textContent='已選 '+updatePicked.size+' / '+count+' 章';
    // 單章重寫或只更新一章不分批，產出方式用不到就收起來。
    $('prompt-pace-field').hidden=action.value==='rewrite'||updating&&updatePicked.size<=1;
    // Source-specific tips; video batches run every 20 minutes, one material file each.
    const source=$('prompt-source').value,hint=({video:'先把影片整理成播放清單，貼一個網址就好；建議用 Gemini 開啟。AI 會先劃分章節，再決定每章看哪幾部影片；讀不到逐字稿時會自己用工具讀。',physical:'原文書只要拍最前面的目錄頁；老師自編教材可以只拍目錄，或一頁一頁拍內容（越完整越貼近老師講法）。用手機「掃描文件」存成一份 PDF 上傳最方便。'})[source]||'';
    $('prompt-source-hint').textContent=hint;$('prompt-source-hint').hidden=!hint;$('prompt-videos-field').hidden=source!=='video';
    const autoOption=$('prompt-pace').querySelector?.('option[value="auto"]');if(autoOption)autoOption.textContent='自動排程：每 '+(source==='video'?20:10)+' 分鐘一批';$('prompt-goal').placeholder=({stem:'例：從零理解基本電路與公式應用',language:'例：零基礎學日文五十音與基本問候',skill:'例：零基礎學木吉他基礎和弦與 4/4 拍刷法',general:'例：從零學 Python，能寫出記帳小工具'})[options.track];if(action.value==='regenerate')$('prompt-goal').placeholder='寫下為什麼重做，例：內容太淺、要改成考試導向、換新課本';if(action.value==='update')$('prompt-goal').placeholder='寫下要更新什麼，例：老師改版第3章講義、第5章公式有誤、期中多考第2章後半';
    try{const prompt=core.buildStudyPrompt(currentPromptOptions());$('study-prompt-preview').textContent=prompt;$('copy-prompt').disabled=false;return prompt;}
    catch(e){$('study-prompt-preview').textContent=e.message;$('copy-prompt').disabled=true;return null;}
  }
  function showImportFailure(message){
    const host=$('package-preview');host.replaceChildren(text('p','尚未匯入：'+message));
    const actions=text('div','');actions.className='dialog-actions material-fix-actions';const fix=text('button','📋 複製修正訊息給 AI');fix.type='button';fix.onclick=async()=>{const prompt=window.BlanktimeLearningCore.buildFixPrompt(message,currentPromptOptions().courseTitle);try{await navigator.clipboard.writeText(prompt);$('package-transfer-status').textContent='修正訊息已複製，貼回原AI對話後重新帶回完整教材即可。';}catch{const fallback=text('pre',prompt);fallback.className='material-fix-text';actions.replaceChildren(fix,fallback);$('package-transfer-status').textContent='瀏覽器未允許複製，請選取下方修正訊息手動複製。';}};actions.append(fix);host.append(actions);
  }
  function checkSize(raw){if(new TextEncoder().encode(raw).byteLength>5*1024*1024)throw Error('教材內容請小於 5 MB；較大的課程請分章整理。');}
  $('package-text').addEventListener('input',()=>{transferId++;fileName='';importFiles=[];invalidate();});
  $('package-text').addEventListener('paste',()=>{const token=transferId;setTimeout(()=>{if(token+1>=transferId&&$('package-text').value.trim())$('package-check').click();},0);});
  // 可一次選多份 .json／.txt，或 .zip（展開其中的教材檔）；多份會合成同一門課的一份教材再預覽。
  async function readPackageFiles(list){
    setWizardMode('import');invalidate();fileName='';importFiles=[];const token=++transferId,owner=store.owner,target=$('material-target').value,picked=[...(list||[])];if(!picked.length)return;
    try{
      const files=await window.BlanktimePackageFiles.readFiles(picked);if(token!==transferId||owner!==store.owner||target!==$('material-target').value)return;
      if(files.length===1){const [{name,text:raw}]=files;checkSize(raw);fileName=name;fileInput=raw;useFileName=true;$('package-text').value=raw;$('package-transfer-status').textContent='已讀取「'+name+'」，請核對下方教材預覽。';$('package-check').click();return;}
      const combined=JSON.stringify(window.BlanktimePackageFiles.combine(files,window.BlanktimeLearningCore,false),null,2);
      importFiles=files;fileInput=combined;useFileName=true;$('package-text').value=combined;$('package-transfer-status').textContent='已讀取 '+files.length+' 份教材（'+files.map(f=>f.name).join('、')+'），請核對下方合併預覽。';$('package-check').click();
    }
    catch(e){if(token===transferId){invalidate();showImportFailure('檔案讀取失敗：'+e.message);}}
  }
  // Two tabs: import an existing file (default) or build a prompt for an AI chat.
  let wizardMode='import';
  function setWizardMode(mode){
    wizardMode=mode==='ai'?'ai':'import';
    $('material-import-panel').hidden=wizardMode!=='import';$('material-ai-section').hidden=wizardMode!=='ai';
    for(const [id,value] of [['material-mode-import','import'],['material-mode-ai','ai']]){const tab=$(id),on=wizardMode===value;tab.setAttribute('aria-selected',String(on));tab.setAttribute('tabindex',on?'0':'-1');}
    return wizardMode;
  }
  $('material-mode-import').onclick=()=>setWizardMode('import');
  $('material-mode-ai').onclick=()=>setWizardMode('ai');
  for(const id of ['material-mode-import','material-mode-ai'])$(id).addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'import':e.key==='End'?'ai':wizardMode==='import'?'ai':'import';setWizardMode(next);$(next==='ai'?'material-mode-ai':'material-mode-import').focus();});
  $('material-go-import').onclick=()=>{setWizardMode('import');$('package-dropzone').focus();};
  setWizardMode('import');
  $('package-file').onchange=()=>readPackageFiles($('package-file').files);
  const dropzone=$('package-dropzone');dropzone.onclick=()=>$('package-file').click();
  dropzone.addEventListener('dragover',e=>{e.preventDefault();dropzone.classList.add('is-dragover');});
  dropzone.addEventListener('dragleave',()=>dropzone.classList.remove('is-dragover'));
  dropzone.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();dropzone.classList.remove('is-dragover');readPackageFiles(e.dataTransfer?.files);});
  $('package-paste').onclick=async()=>{
    setWizardMode('import');invalidate();fileName='';importFiles=[];const token=++transferId,owner=store.owner,target=$('material-target').value;let raw;
    try{raw=await navigator.clipboard.readText();}
    catch{if(token!==transferId)return;$('package-manual-details').open=true;$('package-text').focus();$('package-transfer-status').textContent='瀏覽器未允許讀取剪貼簿。請在文字框按 Ctrl+V（Mac 用 ⌘V）貼上，再按「預覽匯入內容」。';return;}
    if(token!==transferId||owner!==store.owner||target!==$('material-target').value)return;
    try{checkSize(raw);$('package-text').value=raw;$('package-transfer-status').textContent='已貼上AI內容，請核對下方教材預覽。';$('package-check').click();}catch(e){showImportFailure(e.message);}
  };
  $('material-import-dialog').addEventListener('close',event=>{if(event.currentTarget.open)return;transferId++;fileName='';importFiles=[];invalidate();});
  function modeTarget(){
    const id=$('material-target').value,existing=data.library().courses[id],field=$('material-import-mode-field'),mode=$('material-import-mode');
    field.hidden=!existing;if(!existing||!['replace','merge'].includes(mode.value))mode.value='replace';return {id,existing,mode:existing?mode.value:'replace'};
  }
  function prepare(){
    const input=$('package-text').value,multi=importFiles.length>1&&input===fileInput;if(!multi)checkSize(input);
    const M=window.BlanktimeLearningCore,original=multi?window.BlanktimePackageFiles.combine(importFiles,M,false):M.normalizePackage(M.extractPackageJson(input));
    const named=multi?importFiles.filter(f=>M.chapterFilename(f.name)):[],name=multi?(named.length?named.length+' 份檔名':''):input===fileInput&&original.lessons?.length===1?M.chapterFilename(fileName):'';
    const nameField=$('package-use-filename-field');
    nameField.hidden=!name;$('package-filename-title').textContent=name;$('package-use-filename').checked=useFileName;
    const pkg=!(name&&useFileName)?original:multi?window.BlanktimePackageFiles.combine(importFiles,M,true):M.useChapterFilename(original,fileName),counts=window.BlanktimeValidate(pkg);
    const target=modeTarget(),targetId=target.id,lib=data.library(),schedule=window.BlanktimePlanner.read(),core=window.BlanktimeLearningCore;
    if(target.mode==='merge'){
      const summary=core.mergeChapters(target.existing,pkg,{validatePackage:window.BlanktimeValidate}),clean=core.removeConceptPlans(schedule,targetId,summary.removedConceptIds);
      const removed=new Set(summary.removedConceptIds);
      return {pkg:summary.mergedPkg,incoming:pkg,input,counts:window.BlanktimeValidate(summary.mergedPkg),targetId,mode:'merge',baseRevision:target.existing.revision,basePackage:target.existing,summary,removedPlans:clean.removedEventIds.length,removedProgress:data.progress(targetId).filter(id=>removed.has(id)).length,keptProgress:data.progress(targetId).filter(id=>summary.resetConceptIds.includes(id)).length};
    }
    const result=core.prepareMaterialImport(pkg,lib,schedule,targetId);if(result.pkg.courseId!==pkg.courseId)window.BlanktimeValidate(result.pkg);
    const base=target.existing||lib.courses[result.pkg.courseId]||null,incomingLessonIds=new Set(result.pkg.lessons.map(l=>l.id));
    return {...result,input,counts,mode:'replace',baseRevision:base?.revision??null,basePackage:base,droppedChapters:base?base.lessons.filter(l=>!incomingLessonIds.has(l.id)):[]};
  }
  $('package-use-filename').onchange=e=>{useFileName=e.target.checked;preview();};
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
        if(result.summary.resetChapters.length)host.append(text('p',`內容有變的章保留 ${result.keptProgress} 個已理解觀念與其複習排程。`));
        else if(result.summary.updatedChapters.length)host.append(text('p','更新的章節內容與原本相同，理解進度不變。'));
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
  $('package-check').onclick=()=>{setWizardMode('import');return preview();};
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
      $('package-text').value='';$('package-file').value='';importFiles=[];invalidate();refreshCourses();if(merged)window.BlanktimeLearningUI.openHub(target);else reloadLearning();$('material-import-dialog').close();
      status(merged?'章節已合併，其他章節與既有學習記錄仍保留。':'教材已匯入。可以開始學習，讀書計畫也會顯示章節。');
    }catch(e){invalidate();showImportFailure(e.message+'。請重新預覽，原教材仍保留。');}
  };
  // buildStudyPrompt centralizes 兩階段, prerequisiteIds and examShortcut requirements across entry points.
  $('copy-prompt').onclick=async()=>{
    const prompt=refreshPrompt();if(!prompt){$('prompt-status').textContent=$('study-prompt-preview').textContent;return false;}
    try{await navigator.clipboard.writeText(prompt);$('prompt-status').textContent='已複製專屬指令，貼到AI對話即可；有參考教材時再附上檔案。';return true;}
    catch{$('study-prompt-details').open=true;$('prompt-status').textContent='瀏覽器未允許自動複製，請從下方預覽手動複製指令。';window.BlanktimeLearningUI.toast('請到「加入教材 → 預覽指令與格式參考」手動複製。');return false;}
  };
  const pickAll=on=>{updatePicked.clear();if(on)for(const c of currentPromptOptions().existingPkg?.lessons||[])updatePicked.add(c.id);renderUpdateChapters(currentPromptOptions().existingPkg?.lessons||[]);refreshPrompt();};
  $('prompt-update-all').addEventListener('click',()=>pickAll(true));$('prompt-update-none').addEventListener('click',()=>pickAll(false));
  for(const id of ['prompt-track','prompt-source','prompt-action','prompt-pace','prompt-rewrite-chapter'])$(id).addEventListener('change',()=>refreshPrompt());$('prompt-goal').addEventListener('input',()=>refreshPrompt());$('prompt-videos').addEventListener('input',()=>refreshPrompt());
  window.BlanktimeMaterialWizard=Object.freeze({refreshPrompt,setMode:setWizardMode,mode:()=>wizardMode,useCourse(id=''){
    const select=$('material-target');select.replaceChildren();const first=text('option','獨立教材（不指定課程）');first.value='';select.append(first);const rows=window.BlanktimeLearningUI.catalog();for(const row of rows){const o=text('option',row.title);o.value=row.courseId;select.append(o);}select.value=rows.some(row=>row.courseId===id)?id:'';const mode=$('material-import-mode');mode.value=data.library().courses[select.value]?'merge':'replace';mode.dataset.userChosen='false';select.dispatchEvent(new Event('change'));return refreshPrompt(true);
  }});
  refreshPrompt();window.addEventListener('blanktime:library-refresh',()=>refreshPrompt());
  window.addEventListener('blanktime:course-selected',()=>{refreshCourses();status('目前課程：'+(window.BlanktimeLearningUI?.catalog().find(r=>r.courseId===data.activeId())?.title||data.active()?.title||''));});
  window.addEventListener('blanktime:library-refresh', () => { try { refreshCourses(); } catch(e) { status(e.message); } });
  try {refreshCourses();} catch(e) {status('無法讀取本機資料：' + e.message);}
})();
