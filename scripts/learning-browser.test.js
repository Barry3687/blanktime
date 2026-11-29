/* The test harness frame hosts the unchanged normal entry; the app learning area has no iframe. */
(async()=>{
 'use strict';
 const result=document.getElementById('result'),frame=document.getElementById('app');
 if(!['127.0.0.1','localhost'].includes(location.hostname)){result.textContent='僅於本機執行，避免變更正式帳號資料。';return;}
 const assert=(v,m)=>{if(!v)throw Error(m);};const wait=()=>new Promise(r=>setTimeout(r,40));
 for(let i=0;i<200&&!frame.contentWindow.BlanktimeSettings;i++)await wait();
 const w=frame.contentWindow,d=w.document,S=w.BlanktimeStore,D=w.BlanktimeData,U=w.BlanktimeLearningUI;
 const id='qa-native-suite',keys=['blanktime:library:v1','blanktime:active-course:v1','blanktime:planner:v1','blanktime:recent-courses:v1','blanktime:learning:progress:'+id,'blanktime:learning:progress:'+id+':last','blanktime:mastery:'+id];const saved=keys.map(k=>[k,S.getItem(k)]);
 let complete=false;
 try{
  assert(U,'正常入口未啟動');assert(!d.getElementById('learning-frame'),'學習 iframe 尚未移除');
  const pkg=await (await fetch('fixtures/math-package.json')).json();pkg.courseId=id;pkg.title='原生介面自編驗收';D.importPackage(pkg);U.home();d.querySelector('[data-page=materials]').click();
  const card=d.querySelector('.learning-course-card[data-course-id="'+id+'"]');assert(card,'未產生課程卡片');card.click();assert(!d.getElementById('learning-course-hub').hidden,'卡片未開課程專屬頁');assert(d.getElementById('hub-chapters').textContent.includes('熟悉度'),'缺少章節熟悉度');d.querySelector('#learning-hub-header .bt-primary').click();
  const article=d.getElementById('lesson-content'),heading=article.querySelector('h1');assert(heading,'文字未同步立即渲染');assert(!d.querySelector('#learning-reader .progress-panel'),'左下進度區未移除');assert(d.querySelector('#reader-recent [data-course-id="'+id+'"]'),'最近課程未更新');assert(!d.getElementById('learning-reader').hidden,'未開啟閱讀視圖');
  w.dispatchEvent(new w.Event('blanktime:library-refresh'));assert(article.querySelector('h1')===heading,'同步重建了目前觀念');assert(!d.getElementById('learning-reader').hidden,'同步踢回首頁');
  d.querySelector('[data-page=today]').click();d.querySelector('[data-page=materials]').click();assert(article.querySelector('h1')===heading,'切分頁重建了觀念');
  await w.ensureLocalMathJax();for(let i=0;i<100&&!article.querySelector('mjx-container svg');i++)await wait();assert(article.querySelector('mjx-container svg'),'本機公式未排版');
  article.querySelector('input[value="0"]').click();article.querySelector('form').requestSubmit();for(let i=0;i<100&&article.querySelectorAll('.solution mjx-container svg').length<4;i++)await wait();assert(!article.querySelector('.solution').hidden,'答錯未即時列解析');assert(article.querySelectorAll('.solution mjx-container svg').length===4,'解析公式未排版');
  article.querySelector('input[value="1"]').click();article.querySelector('form').requestSubmit();assert(article.querySelector('.feedback').textContent.includes('答對'),'答對未即時列解析');
  article.querySelector('.lesson-controls button:last-child').click();assert(D.progress(id).includes('ch01-c01'),'理解進度未寫入');
  d.getElementById('learning-back').click();assert(!d.getElementById('learning-course-hub').hidden,'返回課程專屬頁失敗');d.getElementById('hub-home').click();assert(!d.getElementById('learning-overview').hidden,'返回所有課程失敗');assert(d.querySelector('.learning-home-sidebar'),'首頁缺少左側欄');D.openConcept(id,'ch01-c01');assert(!d.getElementById('learning-reader').hidden,'排程直達失敗');
  w.BlanktimePlanner.setDeadline(id,'2026-12-20T10:00:00+08:00');U.home();assert(d.querySelector('.learning-course-card[data-course-id="'+id+'"]').textContent.includes('2026'),'卡片未顯示期限');
  for(const theme of w.BlanktimeThemes.themes){w.BlanktimeThemes.apply(d,theme.id);for(const width of [1200,390]){frame.style.width=width+'px';await wait();assert(d.documentElement.scrollWidth<=w.innerWidth,'主題 '+theme.id+' '+width+'px 溢出');U.openHub(id);await wait();assert(d.documentElement.scrollWidth<=w.innerWidth,'課程專屬頁 '+theme.id+' '+width+'px 溢出');U.openCourse(id);await wait();assert(d.documentElement.scrollWidth<=w.innerWidth,'閱讀 '+theme.id+' '+width+'px 溢出');U.home();}}
  U.importMaterial();assert(d.getElementById('material-import-dialog').open,'加入教材視窗失敗');d.getElementById('material-import-close').click();
  U.details(id);assert(d.getElementById('material-course-body').textContent.includes('熟悉度'),'課程詳細資訊缺失');d.getElementById('material-course-close').click();
  const removal=U.removeCourse(id);const ask=d.querySelector('dialog.bt-confirm');assert(ask?.open,'刪除未經主題確認');[...ask.querySelectorAll('button')].find(b=>b.textContent==='移至垃圾桶').click();await removal;assert(D.library().trash[id],'課程未進垃圾桶');assert(D.progress(id).includes('ch01-c01'),'垃圾桶未保留進度');D.lifecycle(id,'restore');assert(D.library().courses[id],'還原失敗');
  // Import through the real dialog and verify every field, same-code slots and proportional layout.
  w.BlanktimePlanner.replace(w.BlanktimePlannerCore.blank()); // Original guest schedule is restored in finally.
  d.querySelector('[data-page=calendar]').click();d.getElementById('planner-import').click();
  const table=await (await fetch('fixtures/timetable-package.json')).json();for(const c of table.courses)c.id+='-'+w.crypto.randomUUID();d.getElementById('planner-import-text').value=JSON.stringify(table);d.getElementById('planner-import-check').click();
  const importPreview=d.getElementById('planner-import-preview').textContent;
  for(const part of ['CS3012','課表驗收：程式設計','測試教授','測試教室203','09:00–10:00'])assert(importPreview.includes(part),'匯入預覽缺少 '+part);
  d.getElementById('planner-import-confirm').click();
  const first=d.querySelector('[data-fixed-course-id="'+table.courses[0].id+'"]');assert(first,'課表色塊未呈現課號');
  assert(first.querySelector('.tt-professor').textContent==='測試教授','教授未顯示或帶前綴');assert(first.querySelector('.tt-room').textContent==='測試教室203','地點未顯示或帶前綴');assert(first.querySelector('.tt-time').textContent==='09:00–10:00','時間未顯示');
  assert(parseFloat(w.getComputedStyle(first.querySelector('strong')).fontSize)>=15,'課名字體過小');assert(first.style.height==='60px','每小時格高不一致');
  first.click();assert(d.getElementById('course-detail-info').textContent.includes('CS3012'),'課程詳情未顯示課號');d.getElementById('course-detail-close').click();
  for(const theme of w.BlanktimeThemes.themes){w.BlanktimeThemes.apply(d,theme.id);frame.style.width='390px';await wait();assert(d.documentElement.scrollWidth<=w.innerWidth,'課表主題 '+theme.id+' 整頁溢出');const current=d.querySelector('[data-fixed-course-id="'+table.courses[0].id+'"]');assert(current&&w.getComputedStyle(current).overflowY==='auto','窄欄長內容無法捲動查看');}
  d.querySelector('[data-page=study]').click();const beforePlan=JSON.stringify(w.BlanktimePlanner.read());d.getElementById('plan-generate').click();assert(!d.getElementById('plan-cancel').hidden,'未顯示取消預覽');d.getElementById('plan-cancel').click();assert(d.getElementById('plan-preview').hidden&&!d.getElementById('plan-preview').textContent,'取消未清空預覽');assert(JSON.stringify(w.BlanktimePlanner.read())===beforePlan,'取消修改了行事曆');
  assert(!d.getElementById('priority-plot').contains(d.getElementById('priority-empty')),'四象限空狀態仍在格內');
  const timerDoc=d.getElementById('pomodoro-frame').contentDocument;assert(timerDoc.querySelector('#start')&&!timerDoc.querySelector('#pause'),'番茄鐘未合併控制按鈕');
  // New course hub and all linked event paths run through the normal entry.
  const P=w.BlanktimePlannerCore,planner=w.BlanktimePlanner,now=Date.now(),today=P.dateKey(new Date(now)),tomorrow=P.addDays(today,1),yesterday=P.addDays(today,-1);
  S.removeItem('blanktime:learning:progress:'+id);S.removeItem('blanktime:learning:progress:'+id+':last');
  const schedule=P.blank();schedule.courses=[{id:'qa-hub-class',title:'合併時段固定課程',linkedCourseId:id,code:'QA1001',professor:'自編教授',room:'測試教室',weekday:P.day(tomorrow).getDay(),start:'15:00',end:'18:00',from:today,to:P.addDays(today,10),exceptions:[]}];
  const slot=(id,title,date,start,end,extra={})=>({id,title,date,start,end,source:'plan',type:'study',importance:0,courseId:'other-course',...extra});
  schedule.events=[slot('qa-other','他科已排時段',tomorrow,'09:00','10:00'),slot('qa-past','過去本科紀錄',yesterday,'10:00','11:00',{courseId:id}),slot('qa-manual','本科手動未完成',tomorrow,'11:00','12:00',{courseId:id,manualIncomplete:true}),slot('qa-replace','本科舊建議',tomorrow,'19:00','20:00',{courseId:id})];planner.replace(schedule);U.home();d.querySelector('[data-page=materials]').click();
  const beforeHub=JSON.stringify(planner.read());d.querySelector('.learning-course-card[data-course-id="'+id+'"]').click();assert(!d.getElementById('learning-course-hub').hidden,'沒有第二層課程頁');assert(JSON.stringify(planner.read())===beforeHub,'進課程頁不應自動寫入排程');
  d.getElementById('hub-new-event').click();const ef=d.getElementById('event-form');ef.elements.title.value='驗收期中考';ef.elements.date.value=tomorrow;ef.elements.start.value='15:00';ef.elements.end.value='18:00';ef.elements.note.value='第1至3章';ef.requestSubmit();
  let exam=planner.read().events.find(e=>e.title==='驗收期中考');assert(exam?.courseId===id&&exam.note==='第1至3章','考試課程與備註未寫入');assert(!!exam.deadline,'考試未自動填截止');
  assert(d.getElementById('hub-events').textContent.includes('第1至3章'),'課程頁未同步範圍');assert(d.querySelector('.learning-course-card[data-course-id="'+id+'"]').textContent.includes('驗收期中考'),'外層倒數未更新');assert(d.getElementById('upcoming').textContent.includes('驗收期中考'),'即將到期未更新');assert(d.getElementById('priority-plot').textContent.includes('驗收期中考'),'四象限未更新');
  assert(!d.getElementById('hub-plan-apply').hidden,'未自動產生可套用建議');assert(!planner.read().events.some(e=>e.taskId===id+':ch01-c01'),'預覽已偷寫行事曆');d.getElementById('hub-plan-apply').click();
  const applied=planner.read();for(const keep of ['qa-other','qa-past','qa-manual'])assert(applied.events.some(e=>e.id===keep),'誤刪 '+keep);assert(!applied.events.some(e=>e.id==='qa-replace'),'未取代本科未開始自動排程');assert(applied.events.some(e=>e.type==='study'&&e.conceptId==='ch01-c01'&&e.courseId===id),'未套用對應觀念');
  const effective=P.courseDeadline(applied,id);assert(effective.event?.id===exam.id,'未使用最近關聯考試期限');
  d.querySelector('[data-page=today]').click();d.getElementById('daily-date').value=tomorrow;d.getElementById('daily-date').dispatchEvent(new w.Event('change'));
  const group=[...d.querySelectorAll('#today-agenda .bt-event-group')].find(e=>e.textContent.includes('驗收期中考'));assert(group,'同起訖事項沒有合併');assert(group.parentElement.querySelectorAll('time').length===1,'合併時段重複顯示time');assert(group.querySelectorAll('.bt-event-item').length===2,'合併卡片缺少子項');
  const userCard=group.querySelector('[data-event-id="'+exam.id+'"]');assert(!userCard.querySelector('button'),'使用者卡片仍有外露操作');userCard.click();assert(d.getElementById('event-detail-dialog').open,'滑鼠未開事項詳情');assert(d.getElementById('event-detail-body').textContent.includes('第1至3章'),'詳情缺少範圍');
  [...d.getElementById('event-detail-actions').querySelectorAll('button')].find(e=>e.textContent==='完成').click();assert(planner.read().events.find(e=>e.id===exam.id).completed,'完成未存入');assert(d.getElementById('event-detail-actions').textContent.includes('標為未完成'),'完成狀態按鈕未切換');d.getElementById('event-detail-close').click();
  const currentGroup=[...d.querySelectorAll('#today-agenda .bt-event-group')].find(e=>e.textContent.includes('驗收期中考'));currentGroup.querySelector('.bt-class').click();assert(d.getElementById('course-detail-dialog').open,'固定課子項未獨立開詳情');d.getElementById('course-detail-close').click();
  // The actual pointer controller receives touch events in the browser; no CUA evaluation mutation is used.
  let touchCard=d.querySelector('#today-agenda [data-event-id="'+exam.id+'"]');
  touchCard.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:10,clientY:10}));touchCard.dispatchEvent(new w.PointerEvent('pointermove',{bubbles:true,pointerType:'touch',clientX:25,clientY:10}));await new Promise(r=>setTimeout(r,520));assert(!d.getElementById('event-detail-dialog').open,'移動超過10px未取消');
  touchCard.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:10,clientY:10}));await new Promise(r=>setTimeout(r,520));assert(d.getElementById('event-detail-dialog').open,'480ms長按未開詳情');touchCard.dispatchEvent(new w.PointerEvent('pointerup',{bubbles:true,pointerType:'touch'}));d.getElementById('event-detail-close').click();touchCard.click();assert(!d.getElementById('event-detail-dialog').open,'長按後合成click未抑制');
  planner.showEventDetails(exam.id);[...d.getElementById('event-detail-actions').querySelectorAll('button')].find(e=>e.textContent==='編輯').click();assert(d.getElementById('event-dialog').open,'詳情編輯未開表單');ef.elements.note.value='第1至4章';ef.requestSubmit();assert(planner.read().events.find(e=>e.id===exam.id).note==='第1至4章','編輯遺失備註');
  planner.showEventDetails(exam.id);[...d.getElementById('event-detail-actions').querySelectorAll('button')].find(e=>e.textContent==='刪除').click();let confirm=d.querySelector('dialog.bt-confirm');assert(confirm?.open,'刪除未用自訂確認');[...confirm.querySelectorAll('button')].find(e=>e.textContent==='移除').click();for(let i=0;i<100&&!planner.read().tombstones.includes(exam.id);i++)await wait();assert(planner.read().tombstones.includes(exam.id),'刪除未寫tombstone：'+d.getElementById('planner-status').textContent);assert(!planner.read().events.some(e=>e.id===exam.id),'刪除未移除事項');
  assert(d.querySelectorAll('iframe').length===1&&d.querySelector('iframe').id==='pomodoro-frame','番茄鐘架構改動');complete=true;
 }catch(e){result.textContent='FAIL: '+e.message;console.error(e);}
 finally{U?.home();S.batch(saved);w.dispatchEvent(new w.Event('blanktime:library-refresh'));}
 if(complete)result.textContent='PASS：三層課程、關聯考試與備註雙向更新、單科預覽與安全套用、事項詳情與480ms長按、同時段合併、原生總覽／觀念、同步與分頁保留 DOM、本地公式與答對錯即時解析、直達、7 主題 × 桌面／390px、期限、彈窗、30 天垃圾桶與還原、五項課表資訊與匯入；測試資料已還原。';
})();
