(async()=>{
 'use strict';
 if(!['127.0.0.1','localhost'].includes(location.hostname))return;
 const result=document.getElementById('result'),frame=document.getElementById('app'),w=frame.contentWindow;
 const wait=(ms=35)=>new Promise(r=>setTimeout(r,ms));
 const until=async(fn,message)=>{for(let i=0;i<125;i++){if(fn())return;await wait();}throw Error(message);};
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 let store,restore,peer;
 try{
  await until(()=>w.BlanktimeStudySession&&w.BlanktimeSettings,'主站未就緒');
  const d=w.document,$=id=>d.getElementById(id),P=w.BlanktimePlanner,Q=w.BlanktimePlannerCore,D=w.BlanktimeData,U=w.BlanktimeLearningUI;store=w.BlanktimeStore;
  const go=page=>d.querySelector('[data-page="'+page+'"]').click(),click=(host,label)=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()===label).click();
  const pkg=await(await fetch('../skills/blanktime-study-coach/examples/minimal-package.json')).json();
  pkg.courseId='qa-focus-study';const id=pkg.courseId,concept=pkg.lessons[0].concepts[0],timerKey='window-seat-pomodoro-v1';
  const keys=['blanktime:library:v1','blanktime:planner:v1','blanktime:recent-courses:v1','blanktime:active-course:v1','blanktime:focus-target:v1','blanktime:view:v1',timerKey,'blanktime:study-meta:'+id,'blanktime:mastery:'+id,'blanktime:learning:progress:'+id,'blanktime:learning:progress:'+id+':last'];
  restore=keys.map(key=>[key,store.getItem(key)]);
  const now=Date.now(),day=Q.dateKey(new Date(now)),future=Q.addDays(day,2),past=Q.addDays(day,-2);
  const initial=Q.blank();
  initial.studyCourses=[{id:'qa-blank',title:'正式空白課程',code:'QA201',updatedAt:1}];
  initial.events=['舊考試甲','舊考試乙'].map((title,i)=>({id:'qa-past-'+i,title,type:'exam',source:'user',date:past,start:'10:00',end:'11:00',includeCalendar:false,includeMatrix:true,importance:95}));
  store.setItem('blanktime:planner:v1',JSON.stringify(initial),'remote');
  await until(()=>P.read().events.every(e=>e.completed),'匯入舊考試未自動完成');
  go('calendar');
  if(P.readMonth()!==past.slice(0,7))$('month-prev').click();
  const legacyCell=d.querySelector('#month-grid [aria-label^="'+past+'"]');
  assert(legacyCell?.textContent.includes('舊考試甲'),'舊考試未在月曆格子顯示');
  legacyCell.click();$('detail-important').click();
  assert($('selected-agenda').textContent.includes('舊考試甲'),'舊考試未在重要事項清單顯示');
  assert(P.read().events.every(e=>e.includeCalendar===false),'顯示舊考試時不應重寫原旗標');
  D.importPackage(pkg);go('study');
  assert($('study-demo').hidden&&d.querySelectorAll('.study-health-card').length===1&&d.querySelectorAll('.study-empty-row').length===1,'未顯示有教材的課程列與「還沒有教材」合併列');
  assert($('study-live').textContent.includes('QA201')&&$('study-live').textContent.includes('專注累積 0 次'),'健康卡缺課號或統計');
  d.querySelector('.study-health-card[data-course-id="'+id+'"] .study-health-title').click();
  assert(U.visibleCourseId()===id&&!$('learning-course-hub').hidden,'健康卡不能前往課程');
  go('focus');const pom=$('pomodoro-frame');
  await until(()=>pom.contentWindow.BlanktimePomodoro&&store.getItem(timerKey),'番茄鐘尚未完成初始化');
  const timer=pom.contentWindow,scenario=JSON.parse(store.getItem(timerKey));
  scenario.timer={id:'qa-tagged-focus',phase:'focus',status:'running',total:600000,remaining:600000,end:Date.now()+1000};scenario.prefs.muted=true;
  store.setItem(timerKey,JSON.stringify(scenario),'remote');go('today');
  await until(()=>P.read().timerTags?.['qa-tagged-focus']?.courseId===id,'完成專注未依開始時的課程寫入標籤');
  assert(timer.BlanktimePomodoro.snapshot().phase==='break','原版番茄鐘未切成休息');
  const rest=JSON.parse(store.getItem(timerKey));rest.timer={id:'qa-break',phase:'break',status:'running',total:60000,remaining:60000,end:Date.now()+50};
  store.setItem(timerKey,JSON.stringify(rest),'remote');
  await until(()=>timer.BlanktimePomodoro.snapshot().phase==='focus'&&JSON.parse(store.getItem('blanktime:focus-target:v1')).courseId===null,'離課休息結束未解除綁定');
  go('study');assert(d.querySelector('.study-health-card[data-course-id="'+id+'"]').textContent.includes('專注累積 1 次'),'健康卡未收到專注統計');
  go('today');$('summary-completed').click();
  const completed=[...d.querySelectorAll('.completed-event')];
  assert(completed.length===2&&Math.abs(completed[0].getBoundingClientRect().left-completed[1].getBoundingClientRect().left)<.5,'完成清單左右未對齊');
  $('completed-items-close').click();P.showEventDetails('qa-past-0');click($('event-detail-dialog'),'標為未完成');$('event-detail-close').click();
  store.setItem('blanktime:planner:v1',JSON.stringify({...P.read(),reminderPrefs:{updatedAt:2}}),'remote');
  await wait();assert(P.read().events.find(e=>e.id==='qa-past-0').manualIncomplete&&!P.read().events.find(e=>e.id==='qa-past-0').completed,'手動未完成被自動覆寫');
  $('today-new-event').click();const f=$('event-form'),fields=f.elements;
  assert(fields.includeCalendar.checked&&fields.includeMatrix.checked,'首頁新增事項未預設顯示於行事曆與四象限');
  const selectType=type=>{fields.type.value=type;fields.type.dispatchEvent(new w.Event('change'));};
  for(const type of ['exam','assignment','report']){
    selectType(type);
    assert(fields.includeCalendar.checked&&fields.includeCalendar.disabled,'類別 '+type+' 未固定勾選行事曆');
    assert($('include-calendar-label').textContent.includes('固定顯示'),'固定顯示缺少標籤說明');
  }
  for(const type of ['task','meeting']){
    selectType(type);
    assert(!fields.includeCalendar.disabled,'類別 '+type+' 未恢復手動勾選');
    fields.includeCalendar.click();assert(!fields.includeCalendar.checked,'無法手動取消顯示');
  }
  selectType('exam');fields.includeCalendar.checked=false;fields.title.value='未來考試 QA';fields.date.value=future;fields.start.value='10:00';fields.end.value='12:00';f.requestSubmit();
  await until(()=>!$('event-dialog').open,'考試未儲存');
  const saved=P.read().events.find(e=>e.title==='未來考試 QA');assert(saved?.includeCalendar&&!saved.completed,'未來考試狀態或行事曆標記不正確');
  go('calendar');
  for(let i=0;i<2&&P.readMonth()<future.slice(0,7);i++)$('month-next').click();
  const cell=d.querySelector('#month-grid [aria-label^="'+future+'"]');assert(cell?.textContent.includes(saved.title),'月曆找不到首頁新增考試');cell.click();
  assert($('selected-agenda').textContent.includes(saved.title),'行事曆日期詳情未即時更新');
  peer=document.createElement('iframe');peer.hidden=true;peer.src='../index.html';document.body.append(peer);
  await until(()=>peer.contentWindow.BlanktimePlanner,'第二分頁模擬未就緒');
  P.mutate(next=>{const e=next.events.find(e=>e.id===saved.id);e.title='跨分頁考試 QA';e.updatedAt=Date.now();});
  await until(()=>peer.contentWindow.BlanktimePlanner.read().events.some(e=>e.title==='跨分頁考試 QA'),'第二分頁未收到 storage 更新');
  d.querySelector('[data-view="week"]').click();frame.style.width='390px';
  await until(()=>d.querySelector('.weekly-grid.is-single-day'),'手機未預設單日工作表');
  const pills=[...d.querySelectorAll('.week-day-pill')];assert(pills.length===7&&pills.map(e=>e.firstChild.textContent).join('')==='日一二三四五六','日期膠囊順序不正確');
  pills[2].click();assert(d.querySelectorAll('.weekly-grid .tt-day').length===1&&d.querySelector('.tt-day').dataset.weekday==='2','單日切換未更新時間軸');
  assert($('course-list').scrollWidth<=$('course-list').clientWidth+1,'單日工作表需要橫向捲動');
  $('week-new-event').click();assert(fields.date.value===d.querySelector('.tt-day').dataset.weekDate&&fields.includeCalendar.checked,'工作表新增事項未沿用所選日');$('event-close').click();
  $('week-seven-days').click();assert(d.querySelectorAll('.weekly-grid .tt-day').length===7&&$('course-list').scrollWidth>$('course-list').clientWidth,'手機未切回整週表');
  $('week-single-day').click();$('week-today').click();assert(d.querySelector('.week-day-pill.is-today.is-selected'),'回本週未選今天');
  go('materials');D.openConcept(id,concept.id);
  const form=d.querySelector('#lesson-content form'),opts=[...form.querySelectorAll('input[name="answer"]')],selected=opts.findIndex(e=>Number(e.value)===concept.quiz.answer),wrong=(selected+1)%opts.length;
  const marks=()=>[...form.querySelectorAll('.option-mark')];
  assert(marks().every(e=>!e.textContent),'初次作答提前顯示勾叉');
  opts[wrong].click();form.requestSubmit();
  assert(marks()[wrong].textContent==='✕'&&marks()[selected].textContent==='✓','答錯未同時標示錯項與正解');
  opts[selected].click();assert(marks().every(e=>!e.textContent),'改選未清除標記');form.requestSubmit();
  assert(marks()[selected].textContent==='✓'&&marks().filter(e=>e.textContent).length===1,'答對的標記不正確');
  U.openHub(id);click($('learning-hub-header'),'3 分鐘快刷 5 題');
  assert($('mock-exam-body').textContent.includes('第 1 / 1 題')&&!$('mock-exam-body').querySelector('.option-mark'),'快刷未直接開卷或提前顯示答案');
  const controls=d.querySelector('.mock-sticky-actions'),dialog=$('mock-exam-dialog');
  assert(w.getComputedStyle(controls).position==='sticky'&&[...controls.children].every(b=>b.getBoundingClientRect().height>=44),'手機答題操作列定位或觸控尺寸錯誤');
  const last=dialog.querySelector('.mock-option:last-of-type');last.scrollIntoView({block:'center'});await wait();
  assert(last.getBoundingClientRect().bottom<=controls.getBoundingClientRect().top+1,'操作列遮住最後一個選項');
  const first=dialog.querySelector('input[type="radio"]');first.click();click(dialog,'提交考卷');
  assert(dialog.querySelector('.quiz-result-badge')&&dialog.querySelector('.mock-review-option.is-correct .option-mark').textContent==='✓','檢討勾叉不存在');
  for(const theme of w.BlanktimeThemes.themes){
   w.BlanktimeThemes.apply(d,theme.id);
   for(const width of [1200,390]){
    frame.style.width=width+'px';await wait();
    assert(d.documentElement.scrollWidth<=w.innerWidth&&dialog.scrollWidth<=dialog.clientWidth+1,'整頁或彈窗溢出 '+theme.id+' '+width);
    const mark=dialog.querySelector('.is-correct .option-mark');
    assert(w.getComputedStyle(mark).color!==w.getComputedStyle(mark.parentElement).color,'主題未突出答對標記 '+theme.id);
   }
  }
  $('mock-exam-close').click();
  assert(!w.performance.getEntriesByType('resource').some(r=>/^https?:/.test(r.name)&&new URL(r.name).origin!==location.origin),'離線預覽發出外部請求');
  result.textContent='PASS：專注歸屬與階段切換／健康卡／手機單日及整週／快刷操作列與勾叉／考試自動完成及對齊／首頁新考試與雙分頁同步／七主題桌面與390px。';
 }catch(e){console.error(e);result.textContent='FAIL：'+e.message;}
 finally{peer?.remove();if(restore)store.batch(restore,'internal');}
})();
