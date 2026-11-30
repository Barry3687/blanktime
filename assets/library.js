(() => {
  'use strict';
  const store = window.BlanktimeStore || localStorage;
  const $ = id => document.getElementById(id), data = window.BlanktimeData;
  let pending = null, pendingContext = null;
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
    const input=$('package-text').value,pkg=JSON.parse(input.replace(/^\uFEFF/,'')),counts=window.BlanktimeValidate(pkg);
    const target=modeTarget(),targetId=target.id,lib=data.library(),schedule=window.BlanktimePlanner.read(),core=window.BlanktimeLearningCore;
    if(target.mode==='merge'){
      const summary=core.mergeChapters(target.existing,pkg,{validatePackage:window.BlanktimeValidate}),clean=core.removeConceptPlans(schedule,targetId,summary.removedConceptIds);
      const removed=new Set(summary.removedConceptIds);
      return {pkg:summary.mergedPkg,incoming:pkg,input,counts:window.BlanktimeValidate(summary.mergedPkg),targetId,mode:'merge',baseRevision:target.existing.revision,basePackage:target.existing,summary,removedPlans:clean.removedEventIds.length,removedProgress:data.progress(targetId).filter(id=>removed.has(id)).length};
    }
    const result=core.prepareMaterialImport(pkg,lib,schedule,targetId);if(result.pkg.courseId!==pkg.courseId)window.BlanktimeValidate(result.pkg);
    return {...result,input,counts,mode:'replace',baseRevision:target.existing?.revision??null,basePackage:target.existing||null};
  }
  function preview(){
    invalidate();
    try{
      const result=prepare(),pkg=result.pkg,counts=result.counts;
      pending=pkg;pendingContext={input:result.input,targetId:result.targetId,mode:result.mode,owner:store.owner,baseRevision:result.baseRevision,basePackage:JSON.stringify(result.basePackage)};
      const host=$('package-preview'),row=window.BlanktimeLearningCore.catalog(window.BlanktimePlanner.read(),data.library().courses).find(r=>r.courseId===result.targetId);
      host.append(text('h3',row?.title||pkg.title),text('p',`版本 ${pkg.revision} · ${counts.chapters} 章 · ${counts.concepts} 個觀念`));
      if(result.mode==='merge'){
        host.append(text('p',`合併至「${row?.title||pkg.title}」・保留識別碼 ${pkg.courseId}・v${result.baseRevision} → v${pkg.revision}`));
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
        host.append(text('p','若要保留其他章節並加入這一章，請明確改用合併模式。整份匯入的版本與識別碼保護仍然有效。'));
        const change=text('button','改用「合併新增／更新章節」模式預覽');change.type='button';change.onclick=()=>{$('material-import-mode').value='merge';preview();};host.append(change);
      }
    }
  }
  $('package-check').onclick=preview;
  $('material-target').addEventListener('change',()=>{modeTarget();if($('package-text').value.trim())preview();else invalidate();});
  $('material-import-mode').addEventListener('change',()=>{if($('package-text').value.trim())preview();else invalidate();});
  $('package-confirm').onclick=()=>{
    if(!pending||!pendingContext)return;
    if(store.owner!==pendingContext.owner){invalidate();$('package-preview').textContent='帳號已變更，請重新預覽後再匯入。';return;}
    try{
      const fresh=prepare();
      if(fresh.input!==pendingContext.input||fresh.targetId!==pendingContext.targetId||fresh.mode!==pendingContext.mode||fresh.baseRevision!==pendingContext.baseRevision||JSON.stringify(fresh.basePackage)!==pendingContext.basePackage||!window.BlanktimeValue.equal(fresh.pkg,pending)){
        preview();$('package-preview').append(text('p','教材、目標課程、匯入模式或版本已變更，請核對更新後的預覽，再按一次確認匯入。'));return;
      }
      const merged=pendingContext.mode==='merge',target=pendingContext.targetId;
      if(merged)data.mergePackageChapters(target,fresh.incoming);else data.importPackage(pending,target);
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
    const prompt = '先執行強制兩階段工作流：階段一依來源優先序掃描，先列整學期總目錄表（建議courseId、固定ch01/ch02章節ID與章名、逐課觀念、期中/期末考期、已讀頁次與缺漏），請我核對並指定這輪先精寫哪1章；未確認禁止產出20～100課的單句模板JSON。階段二只精寫指定1章約3～10課的完整教材包，沿用chapterId與conceptId，不重吐其他已完成章。單章prerequisiteIds僅指本章存在的較早conceptId，跨章先備寫concept.prerequisites文字。每課須達零基礎可獨立學懂的家教深度，禁止1～2句口號縮水，例題逐步列式代入；takeaway、直覺比喻與key框各有分工絕不重貼同句；solution完整推導不得複製examShortcut速解。沒SVG小節順編不跳號；星號、上標、單位完整放在LaTeX內，例如$\\mathrm{cm}^{-3}$、$R_C^*$，禁止$R_C$*等混寫。逐章匯入請選已有教材的目標課程，明確選「合併新增／原地更新章節」並核對預覽；預設整份匯入仍嚴格檢查版本與ID。請依《考古題導向的漸進式精熟教學法》整理我的教材，教授筆記／投影片 ＞ 歷屆考古題 ＞ 原文書。從零開始、一次只教一個核心觀念，主動減壓；title 保持乾淨課名。輸出 blanktime.study-package/v1 JSON。每課清楚goal副標與先備，依五步節奏：①直覺理解 → ②必要的黑底白線SVG → ③核心原理與table對照／list類比 → ④公式來源、符號單位與適用／不適用條件 → ⑤帶數字短例題與box(variant:shortcut)考場速解法；box另有key核心框與note提醒，內容使用text/formula/items，table至少一欄一列、可附caption，來源頁碼集中lesson.sources與concept.sources，禁止捏造考古題 → 一道四選一變化題（以7分制分開核對選項正確與獨立推導，含solution、examShortcut與四選項explanations，可選practice無選項短題含referenceSteps）→ nextPreview。sections保留教學順序，僅collapsible:true收合。文字可用**粗體**與換行，所有數學符號用$...$或LaTeX。禁止來源與編寫狀態審計段、每段重複origin、空泛模板和教材指定的基礎知識佔位句。看圖更清楚才加安全黑底白線SVG（diagram kind:svg，svg/alt/caption、正數viewBox、≤40960 UTF-8 bytes）：#0D0E12黑底、#F4F4F6主線、#8C92A4輔助、#58A6FF方向，必要時低飽和結構色塊與清楚標籤；禁止script、foreignObject、事件、style、外連，僅同圖defs marker可url(#id)。先有課程再放教材，指定目標課程保留正式課名與既有期限。Skill與完整安全規則：'+new URL('skills/blanktime-study-coach/SKILL.md',location.href).href+'；完整新範例：'+new URL('skills/blanktime-study-coach/examples/chalkboard-package.json',location.href).href;

    try { await navigator.clipboard.writeText(prompt); $('prompt-status').textContent = '已複製，貼到 ChatGPT／Gemini 並附上教材即可。'; }
    catch { $('prompt-status').textContent = prompt; }
  };
  window.addEventListener('storage', e => { if(e.key?.startsWith('blanktime:learning:progress:')) renderStudy(); });
  window.addEventListener('blanktime:course-selected',()=>{refreshCourses();status('目前課程：'+(window.BlanktimeLearningUI?.catalog().find(r=>r.courseId===data.activeId())?.title||data.active()?.title||''));});
  window.addEventListener('blanktime:planner-updated',renderStudy);
  window.addEventListener('blanktime:study', () => { try {renderStudy();} catch(e){status(e.message);} });
  window.addEventListener('blanktime:library-refresh', () => { try { refreshCourses(); } catch(e) { status(e.message); } });
  try {refreshCourses();} catch(e) {status('無法讀取本機資料：' + e.message);}
})();
