(async()=>{
  'use strict';
  const result=document.getElementById('result'),frame=document.getElementById('app');
  if(!['127.0.0.1','localhost'].includes(location.hostname)){result.textContent='只允許本機測試。';return;}
  const wait=()=>new Promise(r=>setTimeout(r,30));
  const assert=(v,m)=>{if(!v)throw Error(m);};
  async function until(fn,message){for(let i=0;i<140;i++){if(fn())return;await wait();}throw Error(message);}
  const w=frame.contentWindow;
  await until(()=>frame.contentDocument.readyState==='complete'&&w.BlanktimePlanner,'主站尚未載入');
  const d=w.document,$=id=>d.getElementById(id),A=w.BlanktimePlanner,D=w.BlanktimeData,U=w.BlanktimeLearningUI,S=w.BlanktimeStore,P=w.BlanktimePlannerCore;
  const id='qa-interface-review',schedule='blanktime:planner:v1';
  const keys=[schedule,'blanktime:library:v1','blanktime:active-course:v1','blanktime:view:v1','blanktime:study-meta:'+id,'blanktime:learning:progress:'+id+':last','blanktime:learning:progress:'+id,'blanktime:mastery:'+id,'blanktime:recent-courses:v1'];
  const saved=keys.map(key=>[key,S.getItem(key)]),theme=d.documentElement.dataset.theme;
  const page=name=>d.querySelector('[data-page="'+name+'"]').click(),tool=$('calendar-tools-toggle'),menu=$('calendar-tools-menu');
  const openTools=()=>{if(menu.hidden)tool.click();};
  const btn=(host,label)=>[...host.querySelectorAll('button')].find(b=>b.textContent===label);
  let copied='',copyFails=false;
  const originalClipboard=Object.getOwnPropertyDescriptor(w.navigator,'clipboard');
  Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{writeText:async text=>{if(copyFails)throw Error('clipboard off');copied=text;}}});
  const originalClick=w.HTMLAnchorElement.prototype.click,downloads=[];
  try{
    page('calendar');d.querySelector('[data-view=month]').click();
    const box2=el=>el.getBoundingClientRect(),mid=r=>r.top+r.height/2;
    const pair=(row,left,right,label)=>{const R=box2(row),a=box2(left),b=box2(right);assert(Math.abs(a.left-R.left)<2&&Math.abs(R.right-b.right)<2&&Math.abs(mid(a)-mid(b))<4,label+'左右未對齊');};
    frame.style.width='1200px';frame.style.height='900px';await wait();
    d.querySelector('[data-page=study]').click();await wait();$('plan-time-edit').click();await wait();assert(!$('plan-time-fields').hidden&&$('plan-time-edit').getAttribute('aria-expanded')==='true','讀書計畫時間欄位無法展開');{const tops=['plan-from','plan-day-start','plan-day-end','plan-max'].map(x=>$(x).getBoundingClientRect().top);assert(tops.every(t=>t>0),'讀書計畫時間欄位展開後仍不可見');assert(Math.max(...tops)-Math.min(...tops)<2,'讀書計畫四欄頂部未對齊：'+tops.map(Math.round).join(','));}$('plan-time-edit').click();await wait();assert($('plan-time-fields').hidden,'讀書計畫時間欄位無法收合');d.querySelector('[data-page=calendar]').click();await wait();
    const calHead=d.querySelector('.calendar-head'),headBottom=()=>box2(calHead).bottom;
    {const R=box2(calHead),t=box2(d.querySelector('.calendar-title')),a=box2(d.querySelector('.calendar-actions'));assert(Math.abs(t.left-R.left)<2&&Math.abs(R.right-a.right)<2,'行事曆頁首左右未對齊');}
    assert(!$('month-controls').hidden&&!$('calendar-main-actions').hidden&&$('week-title').hidden,'月曆檢視頁首內容錯誤');const monthBottom=headBottom();
    d.querySelector('[data-view=week]').click();await wait();
    assert($('month-controls').hidden&&$('calendar-main-actions').hidden&&!$('week-title').hidden&&!$('week-prev').closest('[data-cal-only]').hidden&&Math.abs(headBottom()-monthBottom)<2,'週檢視頁首未切換或高度跳動');
    assert(w.getComputedStyle($('weekly-more-tools')).display==='none'&&w.getComputedStyle($('week-more-toggle')).display!=='none'&&Math.abs(box2($('week-new-event')).top-box2($('week-more-toggle')).top)<2&&box2($('week-new-event')).left<box2($('week-more-toggle')).left,'週檢視主要動作未與月曆同位（新增事項＋排程工具選單）');
    {const now=new Date(),minute=now.getHours()*60+now.getMinutes(),days=[...d.querySelectorAll('.weekly-grid .tt-day')],line=d.querySelector('.wk-now');
     if(days.length===7&&days.some(day=>day.dataset.weekDate===w.BlanktimePlannerCore.dateKey(now))&&minute>=480&&minute<1320){const span=box2(days[6]).right-box2(days[0]).left;assert(line&&Math.abs(box2(line).width-span)<3&&box2(line).width>box2(days[0]).width*6,'桌面現在時間線未橫跨 7 天');}}
    d.querySelector('[data-view=month]').click();
    frame.style.width='390px';frame.style.height='760px';await wait();
    assert(d.querySelector('.calendar-title').getBoundingClientRect().height<=80,'手機行事曆標題（頁名＋月份）超過兩列');
    const month=$('month-grid').getBoundingClientRect();
    assert(month.top>0&&month.top+42<w.innerHeight,'手機首屏看不到月曆格子');
    assert(menu.hidden&&tool.getAttribute('aria-expanded')==='false','工具選單未預設收合');
    openTools();let box=menu.getBoundingClientRect();
    assert(!menu.hidden&&box.left>=0&&box.right<=w.innerWidth,'手機工具選單超出視窗');
    $('calendar-ics-scope').value='important';$('calendar-ics-scope').dispatchEvent(new w.Event('change',{bubbles:true}));
    assert(!menu.hidden,'更改匯出範圍關閉了選單');
    $('calendar-month').click();assert(menu.hidden,'點外部未關閉');
    openTools();tool.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    assert(menu.hidden&&d.activeElement===tool,'Esc 未關閉或未還原焦點');
    for(const [button,dialog] of [['new-course','course-dialog'],['planner-import','planner-import-dialog'],['calendar-ics-import','ics-import-dialog'],['calendar-settings-open','calendar-settings-dialog']]){
      openTools();$(button).click();assert($(dialog).open&&menu.hidden,'工具未觸發 '+button);$(dialog).close();
    }
    w.HTMLAnchorElement.prototype.click=function(){downloads.push(this.download);};
    for(const button of ['calendar-ics','calendar-todos']){openTools();$(button).click();assert(menu.hidden,'下載未關閉選單');}
    w.HTMLAnchorElement.prototype.click=originalClick;
    assert(downloads.length===2&&downloads.every(name=>name.endsWith('.ics')),'匯出控制未觸發下載');
    assert(tool.textContent==='匯入與匯出'&&menu.getAttribute('aria-label')==='行程表匯入與匯出','行事曆選單未改名');
    {page('study');const panel=d.querySelector('[data-panel=study]'),first=[...panel.children].find(x=>x.matches('details,section,div:not(.bt-intro):not(.bt-page-head)'));
     assert(first?.matches('.planner-details')&&first.querySelector('summary').textContent==='安排本週（到星期六）的讀書時間','讀書計畫最上方不是排程區');
     const aiTool=$('plan-ai-tools-toggle'),aiMenu=$('plan-ai-tools-menu');assert(aiMenu.hidden&&aiTool.getAttribute('aria-expanded')==='false'&&aiTool.getAttribute('aria-controls')==='plan-ai-tools-menu'&&aiTool.getBoundingClientRect().height>=44&&aiMenu.getAttribute('role')==='group','AI 選單預設狀態錯誤');
     aiTool.click();assert(!aiMenu.hidden&&aiTool.getAttribute('aria-expanded')==='true'&&[...aiMenu.querySelectorAll('button')].map(b=>b.id).join()==='plan-ai-copy,plan-ai-export,plan-ai-import','AI 選單未展開');
     aiTool.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert(aiMenu.hidden&&d.activeElement===aiTool,'AI 選單 Esc 未收合');
     aiTool.click();panel.querySelector('h2').click();assert(aiMenu.hidden,'AI 選單點外部未收合');
     aiTool.click();$('plan-ai-copy').click();await until(()=>copied.includes('考前完成可行性評估'),'未複製 AI 考前排程指令');assert(aiMenu.hidden&&copied.includes('blanktime-weekly-planner/SKILL.md')&&copied.includes('"maxSameCourseDailyMinutes":180'),'AI 指令內容不完整');
     copyFails=true;aiTool.click();$('plan-ai-copy').click();await until(()=>!$('plan-ai-copy-area').hidden,'剪貼簿受限時未顯示手動複製');assert($('plan-ai-copy-text').value.includes('考前完成可行性評估'),'手動複製框無內容');copyFails=false;
     const blobs=[],originalUrl=w.URL.createObjectURL;w.URL.createObjectURL=blob=>{blobs.push(blob);return originalUrl.call(w.URL,blob);};w.HTMLAnchorElement.prototype.click=function(){downloads.push(this.download);};
     aiTool.click();$('plan-ai-export').click();w.HTMLAnchorElement.prototype.click=originalClick;w.URL.createObjectURL=originalUrl;
     assert(/^blanktime-schedule-progress-\d{4}-\d{2}-\d{2}\.json$/.test(downloads.at(-1))&&blobs.length===1,'未匯出進度 JSON');const exported=JSON.parse(await blobs[0].text());
     assert(exported.format==='blanktime.ai-schedule-input/v1'&&exported._usage&&Array.isArray(exported.courses)&&Array.isArray(exported.freeSlots)&&exported.freeSlots.length===7&&exported.rules.maxSameCourseRunMinutes===120,'匯出 JSON 內容不完整');
     aiTool.click();$('plan-ai-import').click();assert($('planner-import-dialog').open&&aiMenu.hidden,'未開啟行程表匯入精靈');$('planner-import-dialog').close();
     for(const width of [1200,390]){frame.style.width=width+'px';await wait();aiTool.click();const r=aiMenu.getBoundingClientRect();assert(r.left>=0&&r.right<=w.innerWidth+1&&d.documentElement.scrollWidth<=w.innerWidth,'AI 選單溢出 '+width);aiTool.click();}
     frame.style.width='390px';await wait();page('calendar');}
    openTools();d.querySelector('[data-view=week]').click();
    assert($('month-controls').hidden&&$('calendar-main-actions').hidden&&menu.hidden&&!d.querySelector('[data-calendar=week]').hidden,'週檢視工具列失效');
    d.querySelector('[data-view=month]').click();
    const form=$('event-form'),more=$('event-more-settings');
    $('new-event').click();assert(!more.open,'新增事項預設展開更多');
    more.open=true;await wait();{const note=form.elements.note.getBoundingClientRect().height,out=$('importance-value').getBoundingClientRect().height;assert(note>=72,'備註框被壓成 '+note+'px');assert(out<36,'重要程度數值被撐高為 '+out+'px');}more.open=false;
    const courseField=$('event-course-field');
    assert(more.contains(courseField),'一般待辦的課程欄仍外露');
    for(const category of ['exam','assignment','report','task']){
      form.elements.type.value=category;form.elements.type.dispatchEvent(new w.Event('change',{bubbles:true}));
      assert((category==='task'?more:$('event-basic-fields')).contains(courseField),'類別切換未更新課程欄 '+category);
    }
    const heights=['start','end'].map(key=>form.elements[key].getBoundingClientRect().height);
    assert(heights[0]>=44&&Math.abs(heights[0]-heights[1])<2,'起訖時間欄位高度不一致');
    form.elements.title.value='進階欄位驗收';
    form.elements.estimate.value='9999';form.requestSubmit();
    assert(more.open,'進階欄位無效時未自動展開');
    $('event-dialog').close();
    A.editEvent({id:'qa-advanced',title:'已有備註',type:'task',date:P.dateKey(new Date()),note:'需核對範圍'});
    assert(more.open,'有備註的事項沒有自動展開');
    $('event-dialog').close();
    A.editEvent({id:'qa-default',title:'預設期限',type:'exam',date:'2026-12-10',start:'09:05',deadline:new Date('2026-12-10T09:05').toISOString()});
    assert(!more.open,'預設截止時間誤判為自訂');
    $('event-dialog').close();
    {const basic=$('event-basic-fields'),inBasic=id=>basic.contains($(id)),inMore=id=>more.contains($(id)),setType=type=>{form.elements.type.value=type;form.elements.type.dispatchEvent(new w.Event('change',{bubbles:true}));};
     $('new-event').click();
     for(const type of ['assignment','report']){setType(type);assert(inBasic('event-deadline-field')&&inBasic('event-course-field')&&inMore('event-date-field')&&inMore('event-start-field')&&inMore('event-end-field')&&$('event-deadline-label').textContent==='截止時間','作業／報告欄位位置錯誤 '+type);}
     assert(/T23:59$/.test(form.elements.deadline.value),'新作業未預填 23:59 截止時間');
     setType('exam');assert(['event-course-field','event-date-field','event-start-field','event-end-field'].every(inBasic)&&inMore('event-deadline-field')&&$('event-date-label').textContent==='考試日期'&&!form.elements.deadline.value,'考試欄位位置錯誤或殘留自動截止時間');
     setType('task');assert(inMore('event-course-field')&&inBasic('event-date-field')&&inMore('event-deadline-field'),'待辦欄位位置錯誤');
     setType('assignment');form.elements.title.value='截止同步作業';form.elements.deadline.value='2031-03-05T18:30';form.elements.deadline.dispatchEvent(new w.Event('input',{bubbles:true}));
     assert(form.elements.date.value==='2031-03-05'&&!more.open,'截止時間未同步日期或誤展開');
     form.requestSubmit();const saved=w.BlanktimePlanner.read().events.find(e=>e.title==='截止同步作業');
     assert(!$('event-dialog').open&&saved?.date==='2031-03-05'&&saved.type==='assignment'&&new Date(saved.deadline).getHours()===18,'作業截止時間未成功儲存');
     A.editEvent(saved);assert(!more.open&&inBasic('event-deadline-field'),'既有作業編輯時誤展開更多設定');$('event-dialog').close();
     A.editEvent({...saved,id:'qa-slot',start:'10:00',end:'11:00'});assert(more.open,'作業帶入執行時段時未展開更多設定');$('event-dialog').close();}
    page('study');assert(!$('study-demo').querySelector('ul')&&$('study-demo').textContent.includes('尚未建立'),'仍有範例假章節');
    assert($('study-statistics').hidden&&!$('study-demo').hidden&&[...$('study-demo').querySelectorAll('button')].map(b=>b.textContent).join('|')==='新增課程|加入教材','讀書計畫空狀態仍顯示 0 值統計或缺行動鈕');
    $('study-demo-course').click();assert($('study-course-dialog').open,'空狀態新增課程未開啟視窗');$('study-course-dialog').close();
    $('study-demo-material').click();assert(!d.querySelector('[data-panel=materials]').hidden&&$('material-import-dialog').open,'空狀態加入教材未開啟匯入');$('material-import-dialog').close();
    page('materials');assert($('learning-add').textContent==='加入教材'&&$('hub-add').textContent==='加入教材'&&!$('learning-new-course')&&$('learning-new-course-head'),'側欄按鈕失去用途或仍重複');
    const pkg=await(await fetch('../skills/blanktime-study-coach/examples/chalkboard-package.json')).json();
    pkg.courseId=id;pkg.title='複習測試課程';
    D.importPackage(pkg);
    const chapter=pkg.lessons[0],concept=chapter.concepts[0];
    page('study');{const before=(a,b)=>!!(a.compareDocumentPosition(b)&w.Node.DOCUMENT_POSITION_FOLLOWING);assert(!$('study-statistics').hidden&&$('study-demo').hidden&&before(d.querySelector('[data-panel=study] .planner-details'),$('study-live'))&&before($('study-statistics'),$('study-live')),'讀書計畫順序應為排程、進度表頭、各課進度');
     assert(!d.querySelector('.study-health-card[data-course-id="'+id+'"] .study-chapter-list'),'健康卡不應顯示章節細項');
     S.setItem('blanktime:mastery:'+id,JSON.stringify({[chapter.id]:'B'}));w.dispatchEvent(new w.Event('blanktime:study'));
     U.openHub(id);assert(d.querySelector('#hub-chapters select[aria-label$="熟悉度"]').value==='B','課程頁熟悉度未同步');}page('materials');
    D.updateStudyMeta(id,meta=>({...meta,folders:{exam:{name:'期中資料夾',order:0,updatedAt:1}},chapterFolders:{[chapter.id]:{folderId:'exam',updatedAt:1}}}));
    U.openHub(id);
    btn($('hub-chapters'),'🎯 整章題目複習').click();
    await until(()=>copied.includes('複習測試課程'),'沒有複製整章複習指令');
    assert(copied.includes(chapter.title)&&copied.includes(concept.title)&&copied.includes('先不要公布答案')&&!copied.includes('<svg'),'整章複習指令缺少資料或包含 SVG');
    await until(()=>!$('library-status').hidden,'未顯示複製提示');
    const toast=$('library-status').getBoundingClientRect(),style=w.getComputedStyle($('library-status'));
    assert(Math.abs(d.documentElement.clientWidth-toast.right-20)<1&&style.transform==='none'&&style.bottom==='20px','Toast 未貼齊右下角');
    btn($('hub-chapters'),'🎯 整資料夾題目複習').click();
    await until(()=>copied.includes('期中資料夾'),'沒有複製資料夾複習指令');
    copyFails=true;btn($('hub-chapters'),'🎯 整章題目複習').click();
    await until(()=>$('chapter-review-copy-dialog').open,'剪貼簿受限時未開啟手動複製');
    assert($('chapter-review-copy-text').value.includes(concept.title),'手動複製框無內容');
    $('chapter-review-copy-dialog').close();copyFails=false;
    {S.setItem('blanktime:learning:progress:'+id,JSON.stringify([concept.id]));const exam=$('mock-exam-dialog'),body=$('mock-exam-body'),prompt=()=>d.querySelector('dialog.bt-confirm[open]');
     // Options are shuffled and typeset by MathJax (label text no longer holds the raw TeX), so pin Math.random to keep the original order and pick a wrong index.
     const answerWrong=async()=>{const random=w.Math.random;w.Math.random=()=>0.999;
      try{w.BlanktimeStudySession.openExam(id,'neighbors');[...body.querySelectorAll('button')].find(b=>b.textContent==='開始模擬考').click();}finally{w.Math.random=random;}
      assert(body.querySelector('.mock-review-reason')===null||body.querySelector('.mock-review-reason').textContent,'作答頁提前複習原因格式錯誤');
      body.querySelectorAll('input[type="radio"]')[(concept.quiz.answer+1)%4].click();
      [...body.querySelectorAll('button')].find(b=>b.textContent==='提交考卷').click();await until(()=>prompt(),'答錯後未跳出回看觀念詢問視窗');};
     await answerWrong();const ask=prompt();assert(ask.querySelector('h2').textContent==='有 1 題答錯，要先回看對應觀念嗎？'&&ask.textContent.includes(concept.title)&&[...ask.querySelectorAll('.planner-inline button')].map(b=>b.textContent).join('|')==='先不要|立即回看觀念','詢問視窗文案或按鈕不符');
     assert(!d.querySelector('dialog:not(.bt-confirm)[open]:not(#mock-exam-dialog)'),'詢問時開啟了其他視窗');
     btn(ask,'先不要').click();await wait();assert(!prompt()&&exam.open&&body.textContent.includes('正確答案')&&btn(body,'前往原觀念複習'),'先不要未留在檢討頁');
     $('mock-exam-close').click();
     await answerWrong();exam.close();await until(()=>!prompt(),'關閉模擬考後詢問視窗殘留');
     await answerWrong();const score=body.querySelector('h3').textContent;exam.scrollTop=60;const kept=exam.scrollTop;btn(prompt(),'立即回看觀念').click();
     const bar=$('mock-return-bar');await until(()=>!exam.open&&!bar.hidden,'立即回看觀念未顯示觀念與返回條');assert(!exam.open&&!$('learning-reader').hidden&&!bar.hidden&&bar.getAttribute('role')==='region'&&$('mock-return-text').textContent==='正在複習檢討中（得分 0 / 1）'&&$('lesson-content').querySelector('h1'),'立即回看觀念未顯示觀念與返回條');
     for(const width of [1200,390]){frame.style.width=width+'px';await wait();assert(d.documentElement.scrollWidth<=w.innerWidth&&$('mock-return-resume').getBoundingClientRect().height>=44,'返回條溢出或按鈕過小 '+width);}
     $('mock-return-resume').click();await wait();await wait();assert(exam.open&&bar.hidden&&body.querySelector('h3').textContent===score&&body.textContent.includes('正確答案')&&Math.abs(exam.scrollTop-kept)<=1&&!prompt(),'回到這輪複習未還原檢討頁');
     btn(body,'前往原觀念複習').click();await wait();assert(!exam.open&&!bar.hidden,'檢討卡前往觀念未顯示返回條');$('mock-return-end').click();assert(bar.hidden,'結束返回未隱藏返回條');}
    U.openConcept(id,concept.id);
    const lesson=$('lesson-content'),actions=lesson.querySelector('.quiz-copy-actions'),mode=actions.querySelector('select');
    assert(actions.querySelectorAll('button').length===1&&mode.options.length===3&&!actions.textContent.includes('考前精簡複習'),'逐課求助仍重複');
    mode.value='help';actions.querySelector('button').click();
    await until(()=>copied.includes('中間觀念'),'下拉選單未套用求助模式');
    const filter=$('concept-filter');
    assert(!filter.classList.contains('action-button')&&w.getComputedStyle(filter).borderTopLeftRadius==='999px','未使用輕量開關樣式');
    filter.click();assert(filter.getAttribute('aria-pressed')==='true','開關狀態未更新');
    for(const width of [1200,390]){
      frame.style.width=width+'px';await wait();
      for(const {id:palette} of w.BlanktimeThemes.themes){
        w.BlanktimeThemes.apply(d,palette);assert(d.documentElement.scrollWidth<=w.innerWidth,'閱讀頁溢出 '+palette+' '+width);
        page('calendar');openTools();
        box=menu.getBoundingClientRect();
        assert(box.left>=0&&box.right<=w.innerWidth&&d.documentElement.scrollWidth<=w.innerWidth,'行事曆溢出 '+palette+' '+width);
        page('materials');
      }
    }
    result.textContent='PASS：讀書計畫空狀態與區塊順序、答錯回看觀念詢問與回到這輪複習、手機首屏月曆、選單關閉與各項操作、進階事項展開與欄高、右下提示、真實空狀態、問 AI 與整章／資料夾複習、剪貼簿備援、七套佈景桌面與 390px。';
  }finally{
    w.HTMLAnchorElement.prototype.click=originalClick;
    if(originalClipboard)Object.defineProperty(w.navigator,'clipboard',originalClipboard);else delete w.navigator.clipboard;
    U.home();S.batch(saved);w.BlanktimeThemes.apply(d,theme);
  }
})().catch(error=>{document.getElementById('result').textContent='FAIL：'+error.message;console.error(error);});
