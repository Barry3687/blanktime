(() => {
  'use strict';
  const store = window.BlanktimeStore || localStorage;
  const $ = id => document.getElementById(id), data = window.BlanktimeData;
  let pending = null;
  const text = (tag, value) => { const n = document.createElement(tag); n.textContent = value; return n; };
  function status(message) { window.BlanktimeLearningUI.toast(message); }
  function refreshCourses() {
    const courses = Object.values(data.library().courses);
    if (!courses.some(p => p.courseId === data.activeId()) && courses.length) data.select(courses[0].courseId);
    renderStudy();
    window.BlanktimeLearningUI.refresh();
  }
  function reloadLearning() { window.BlanktimeLearningUI.home(); }
  function invalidate() { pending = null; $('package-confirm').hidden = true; $('package-preview').replaceChildren(); }
  $('package-text').addEventListener('input', invalidate);
  $('package-file').onchange = async () => {
    invalidate();
    const file = $('package-file').files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { $('package-preview').textContent = '教材包請小於 5 MB；較大的課程請分章整理。'; return; }
    try { $('package-text').value = await file.text(); $('package-check').click(); }
    catch (e) { $('package-preview').textContent = '檔案讀取失敗：' + e.message; }
  };
  $('package-check').onclick = () => {
    invalidate();
    try {
      const pkg = JSON.parse($('package-text').value.replace(/^\uFEFF/, ''));
      const result = window.BlanktimeValidate(pkg);
      const current = data.library().courses[pkg.courseId];
      if (current && pkg.revision < current.revision) throw Error('版本較舊，請使用最新教材包。');
      if (current && pkg.revision === current.revision && !window.BlanktimeValue.equal(pkg,current)) throw Error('相同版本有內容衝突，請提高 revision 後再匯入。');
      pending = pkg;
      $('package-preview').append(text('h3', pkg.title), text('p', `版本 ${pkg.revision} · ${result.chapters} 章 · ${result.concepts} 個觀念`));
      const list = document.createElement('ul');
      pkg.lessons.forEach(l => list.append(text('li', `${l.title} · ${l.concepts.length} 個觀念`)));
      $('package-preview').append(list);
      for (const warning of pkg.warnings) $('package-preview').append(text('p', '待核對：' + warning));
      $('package-confirm').hidden = false;
    } catch (e) { $('package-preview').textContent = '尚未匯入：' + e.message; }
  };
  $('package-confirm').onclick = () => {
    if (!pending) return;
    try {
      data.importPackage(pending,$('material-target').value); data.select(pending.courseId);
      $('package-text').value='';$('package-file').value='';invalidate(); refreshCourses(); reloadLearning(); $('material-import-dialog').close();
      status('教材已匯入。可以開始學習，讀書計畫也會顯示章節。');
    } catch (e) { $('package-preview').textContent = '未完成匯入：' + e.message + '。原教材仍保留。'; }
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
    const prompt = '請依《考古題導向的漸進式精熟教學法》整理我的教材，教授筆記／投影片 ＞ 歷屆考古題 ＞ 原文書。從零開始、一次只教一個核心觀念，主動減壓；title 保持乾淨課名。輸出 blanktime.study-package/v1 JSON。每課清楚goal副標與先備，依五步節奏：①直覺理解 → ②必要的黑底白線SVG → ③核心原理與table對照／list類比 → ④公式來源、符號單位與適用／不適用條件 → ⑤帶數字短例題與box(variant:shortcut)考場速解法；box另有key核心框與note提醒，內容使用text/formula/items，table至少一欄一列、可附caption，來源頁碼集中lesson.sources與concept.sources，禁止捏造考古題 → 一道四選一變化題（以7分制分開核對選項正確與獨立推導，含solution、examShortcut與四選項explanations，可選practice無選項短題含referenceSteps）→ nextPreview。sections保留教學順序，僅collapsible:true收合。文字可用**粗體**與換行，所有數學符號用$...$或LaTeX。禁止來源與編寫狀態審計段、每段重複origin、空泛模板和教材指定的基礎知識佔位句。看圖更清楚才加安全黑底白線SVG（diagram kind:svg，svg/alt/caption、正數viewBox、≤40960 UTF-8 bytes）：#0D0E12黑底、#F4F4F6主線、#8C92A4輔助、#58A6FF方向，必要時低飽和結構色塊與清楚標籤；禁止script、foreignObject、事件、style、外連，僅同圖defs marker可url(#id)。先有課程再放教材，指定目標課程保留正式課名與既有期限。Skill與完整安全規則：'+new URL('skills/blanktime-study-coach/SKILL.md',location.href).href+'；完整新範例：'+new URL('skills/blanktime-study-coach/examples/chalkboard-package.json',location.href).href;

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
