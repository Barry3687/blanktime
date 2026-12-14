(() => {
 'use strict';
 const $=id=>document.getElementById(id),S=window.BlanktimeStore,D=window.BlanktimeData,P=window.BlanktimePlannerCore,I=window.BlanktimeInsightsCore;
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const go=page=>document.querySelector('[data-page="'+page+'"]').click();
 const bar=(value,max,label)=>{const e=document.createElement('progress');e.max=max||1;e.value=value;e.setAttribute('aria-label',label);return e;};
 const json=(key,fallback)=>{try{return JSON.parse(S.getItem(key)||'null')||fallback;}catch{return fallback;}};
 function action(text,fn){const b=node('button',text);b.type='button';b.onclick=fn;return b;}
 let preview=null;
 function renderGuide(schedule,now){
  const host=$('daily-study-guide'),catalogRows=BlanktimeLearningUI.catalog(),packages=D.library().courses;
  const guide=BlanktimeLearningCore.buildDailyStudyGuide({catalogRows,packages,getProgress:id=>D.progress(id),getMastery:id=>json('blanktime:mastery:'+id,{}),getMeta:D.studyMeta,schedule,now});
  const signature=JSON.stringify(schedule);
  if(preview&&(preview.signature!==signature||preview.owner!==S.owner||preview.date!==guide.date||preview.studyBase!==JSON.stringify(guide.learn)))preview=null;
  const due=BlanktimeRemindersCore.urgentDeadline([...schedule.events,...P.deadlineEvents(schedule,Object.fromEntries(catalogRows.map(row=>[row.courseId,row])))],now);
  const urgent=$('urgent-deadline'),open=$('urgent-deadline-open');urgent.hidden=!due;
  if(due){
   const left=due.at-now,when=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(due.at);
   open.textContent=(left>=3600000?Math.ceil(left/3600000)+' 小時':Math.ceil(left/60000)+' 分鐘')+'後到期：'+due.event.title+'（'+when+'）';
   open.onclick=()=>due.event.source==='deadline'?(go('materials'),BlanktimeLearningUI.openHub(due.event.courseId)):BlanktimePlanner.showEventDetails(due.event.id);
  }
  host.hidden=!guide.review.length&&!guide.learn.length;if(host.hidden){host.replaceChildren();return;}
  const review=node('section',undefined,'statistics-panel'),learn=node('section',undefined,'statistics-panel');
  review.append(node('h4','待複習'));
  for(const row of guide.review){
   const panel=node('div',undefined,'daily-study-course');panel.append(node('strong',row.title),node('span','到期 '+row.due+' 題，錯題 '+row.wrong+' 題，約 '+row.minutes+' 分鐘'));
   panel.append(action('開始複習',()=>BlanktimeStudySession.openExam(row.id,row.due?'due':'mistakes')),action('3 分鐘快刷 5 題',()=>BlanktimeStudySession.openExam(row.id,'quick5')));
   if(row.due&&row.wrong)panel.append(action('練習錯題',()=>BlanktimeStudySession.openExam(row.id,'mistakes')));
   review.append(panel);
  }
  if(!guide.review.length)review.append(node('p','今天沒有待複習的觀念。'));
  learn.append(node('h4','待學習'));
  const tasks=[];
  for(const row of guide.learn){
   const panel=node('div',undefined,'daily-study-course');
   const status=row.days===null?'平穩自學':row.days===0?'期限已到':'距期限 '+row.days+' 天';
   panel.append(node('strong',row.title),node('span',status+'，今日建議 '+row.recommended.length+' / '+row.quota+' 課'));
   for(const task of row.recommended){
    const time=task.event?'，已排 '+task.event.start+'–'+task.event.end:'';
    const pick=action('',()=>{const done=D.progress(row.id),ids=task.conceptIds?.length?task.conceptIds:[task.conceptId];D.openConcept(row.id,ids.find(id=>!done.includes(id))||ids[0],{exact:true});});window.BlanktimeMathText?window.BlanktimeMathText.text(pick,task.title+time):pick.textContent=task.title+time;panel.append(pick);
    if(!task.event)tasks.push(task);
   }
   learn.append(panel);
  }
  if(!guide.learn.length)learn.append(node('p','目前沒有待理解的觀念。'));
  if(guide.pending)learn.append(node('p','今日時間已滿，其餘順延至後續天數。'));
  if(tasks.length&&!preview)learn.append(action('預覽排入今日空格',()=>{
   const plan=P.createPlan(schedule,tasks,guide.date,1,Date.now(),null,{preservePlans:true});
   preview={signature,owner:S.owner,date:guide.date,plan,studyBase:JSON.stringify(guide.learn)};render();
  }));
  if(preview){
   const plan=preview.plan;
   for(const event of plan.events)learn.append(node('p','預覽 · '+event.date+' '+event.start+'–'+event.end+' '+event.title));
   for(const f of plan.reservedFlex||[])learn.append(node('p','保留空白彈性時間 · '+f.date+' '+f.start+'–'+f.end+(f.existing?'（沿用既有彈性時段）':'（不建立卡片）')));
   for(const item of plan.pending)learn.append(node('p','待安排 · '+item.title+'（'+item.reason+'）'));
   for(const warning of plan.warnings)learn.append(node('p',warning));
   const row=node('div',undefined,'dialog-actions');
   if(plan.events.some(e=>e.type==='study'))row.append(action('確認加入今日行程',()=>{
    const current=BlanktimePlanner.read();
    if(!preview||JSON.stringify(current)!==preview.signature||S.owner!==preview.owner||plan.events.some(e=>e.type!=='rest'&&P.day(e.date).getTime()+P.minutes(e.start)*60000<Date.now())){
     preview=null;render();BlanktimeLearningUI.toast('行程已變更或時段已開始，請重新預覽。');return;
    }
    preview=null;
    BlanktimePlanner.replace({...current,events:[...current.events,...plan.events.map(e=>({...e,id:crypto.randomUUID()}))]});
    BlanktimeLearningUI.toast('已加入今日行程。');
   }));
   row.append(action('取消預覽',()=>{preview=null;render();}));learn.append(row);
  }
  // 頁首樣式：標題「今天要學的」，待複習題數放右側；沒有待複習時不另列空白清單。
  const head=node('div',undefined,'bt-section-head'),dueCount=guide.review.reduce((n,row)=>n+(row.due||0),0);head.append(node('h3','今天要學的'),node('span','待複習 '+dueCount,'bt-section-meta'));
  host.replaceChildren(head,...(guide.review.length?[review]:[]),learn);window.BlanktimeMathText?.typeset(host);
 }
 function renderHealth(rows,counts,now,schedule){
  const host=$('study-live');$('study-demo').hidden=rows.length>0;
  const packages=D.library().courses;
  const withPkg=[],withoutPkg=[];
  for(const row of rows)(packages[row.courseId]?withPkg:withoutPkg).push(row);
  const items=[];
  if(withPkg.length){
   const header=node('div',undefined,'study-table-header');
   header.setAttribute('aria-hidden','true');
   header.append(node('span','課程'),node('span','觀念理解'),node('span','章節熟悉度'),node('span','錯題與複習'),node('span','近 7 天專注','is-right'));
   items.push(header);
  }
  for(const row of withPkg){
   const id=row.courseId,card=node('article',undefined,'study-health-card study-table-row'),code=[...new Set(row.classes.map(c=>c.code).filter(Boolean))];
   const summary=row.total?Math.round(row.done/row.total*100):0,meta=D.studyMeta(id),grades=json('blanktime:mastery:'+id,{}),pkg=packages[id];
   const focus=Object.hasOwn(counts,id)?counts[id]:{all:0,week:0};
   card.dataset.courseId=id;
   const courseCell=node('div',undefined,'study-cell study-cell-course');
   const title=node('button',undefined,'study-health-title');title.type='button';title.title='進入課程頁';
   window.BlanktimeMathText?window.BlanktimeMathText.text(title,row.title):title.textContent=row.title;
   title.addEventListener('click',()=>{go('materials');BlanktimeLearningUI.openHub(id);});
   const heading=node('h3');heading.append(title);courseCell.append(heading);
   const subParts=[];
   if(code.length)subParts.push(code.join('、'));
   if(row.at)subParts.push(row.deadlineTitle+'，'+row.countdown);
   if(subParts.length)courseCell.append(node('p',subParts.join('，'),'study-course-sub'));
   const progressCell=node('div',undefined,'study-cell study-cell-progress');progressCell.dataset.label='觀念理解';
   const wrap=node('div',undefined,'study-progress-wrap'),num=node('span',undefined,'study-progress-num');
   num.append(String(row.done),node('span','/'+row.total,'study-progress-total'));
   wrap.append(bar(row.done,row.total,row.title+'已理解 '+row.done+' / '+row.total+'，'+summary+'%'),num);
   progressCell.append(wrap);
   const masteryCell=node('div',undefined,'study-cell study-cell-mastery');masteryCell.dataset.label='章節熟悉度';
   const masteryVal=node('span',undefined,'study-mastery-val');
   const weak=row.chapters.filter(c=>['C','F'].includes(c.mastery)).length;
   const unrated=row.chapters.filter(c=>['未評估',''].includes(c.mastery)).length;
   if(weak&&unrated)masteryVal.append(node('span','弱章 '+weak,'is-warn'),'，未評估 '+unrated+' 章');
   else if(weak)masteryVal.append(node('span','弱章 '+weak+' 章','is-warn'));
   else if(unrated)masteryVal.append('未評估 '+unrated+' 章');
   else masteryVal.append(node('span',row.chapters.length?'弱章 0 章':'尚無章節','bt-muted'));
   masteryCell.append(masteryVal);
   const reviewCell=node('div',undefined,'study-cell study-cell-review');reviewCell.dataset.label='錯題與複習';
   const wrong=Object.values(meta.mistakes||{}).filter(m=>m.active).length;
   const due=BlanktimeLearningCore.dueReviews(pkg,D.progress(id),grades,meta,now,{examDaysLeft:BlanktimeLearningCore.examDaysRemaining(schedule,id,now)}).length;
   reviewCell.append(node('span','錯題 '+wrong+'，待複習 '+due));
   const focusCell=node('div',undefined,'study-cell study-cell-focus');focusCell.dataset.label='近 7 天專注';
   const focusVal=node('div',undefined,'study-focus-val');
   const weekEl=node('span',undefined,'study-focus-week');weekEl.append(String(focus.week),node('span',' 次','study-focus-unit'));
   focusVal.append(weekEl);
   focusVal.append(node('span','專注累積 '+focus.all+' 次','study-focus-all'));
   focusCell.append(focusVal);
   card.append(courseCell,progressCell,masteryCell,reviewCell,focusCell);
   items.push(card);
  }
  if(withoutPkg.length){
   const emptyRow=node('div',undefined,'study-empty-row');
   const names=node('span',undefined,'study-empty-courses');
   withoutPkg.forEach((row,i)=>{
    if(i)names.append(node('span','、','study-empty-sep'));
    const btn=node('button',undefined,'study-health-title');btn.type='button';btn.title='進入課程頁';btn.dataset.courseId=row.courseId;
    window.BlanktimeMathText?window.BlanktimeMathText.text(btn,row.title):btn.textContent=row.title;
    btn.addEventListener('click',()=>{go('materials');BlanktimeLearningUI.openHub(row.courseId);});
    names.append(btn);
    // 課號跟在課名後（小字），與有教材的列一致，搜尋與辨識不漏資訊。
    const codes=[...new Set(row.classes.map(c=>c.code).filter(Boolean))];if(codes.length)names.append(node('span','（'+codes.join('、')+'）','study-empty-code'));
   });
   const hint=node('span','還沒有教材，放入後才會出現在這裡','study-empty-hint');
   const add=node('button','＋ 放入教材','bt-text-button study-import-link');add.type='button';
   add.addEventListener('click',()=>{go('materials');BlanktimeLearningUI.importMaterial();});
   emptyRow.append(names,hint,add);
   items.push(emptyRow);
  }
  host.replaceChildren(...items);
  window.BlanktimeMathText?.typeset(host);
 }
 function render(){
  if(!window.BlanktimePlanner)return;const schedule=BlanktimePlanner.read(),daily=BlanktimePlanner.readDaily(),now=Date.now(),date=P.dateKey(new Date(now));
  renderGuide(schedule,now);
  const stats=I.learningStats(D.library().courses,id=>D.progress(id),id=>json('blanktime:mastery:'+id,{}),schedule,now);
  const items=P.forDay(schedule,daily).filter(e=>['task','assignment','report','exam','meeting','study'].includes(e.type)),finished=items.filter(e=>e.completed).length;
  $('today-stat-done').replaceChildren(String(finished),node('span','/'+items.length,'today-stat-total'));$('summary-agenda').replaceChildren(node('small',daily===date?'今日行程進度':'所選日期行程進度'),node('strong',items.length?'已完成 '+finished+' / '+items.length+' 項':'今日尚無待辦'));
  const due=[...schedule.events.filter(e=>!e.completed&&['exam','assignment','report'].includes(e.type)),...P.deadlineEvents(schedule,Object.fromEntries(BlanktimeLearningUI.catalog().map(c=>[c.courseId,c])))].sort((a,b)=>Date.parse(P.eventDeadline(a))-Date.parse(P.eventDeadline(b)))[0];
  $('summary-deadline').replaceChildren(node('small','最近考試／作業'),node('strong',due?.title||'尚無到期項目'));$('summary-deadline').classList.toggle('is-urgent',!!due&&Date.parse(P.eventDeadline(due))-now<=3*86400000);if(due)$('summary-deadline').append(node('span',BlanktimePlanner.deadlineLabel(P.eventDeadline(due))));$('summary-deadline').disabled=!due;$('summary-deadline').onclick=()=>{if(!due)return;if(due.source==='deadline'){go('materials');BlanktimeLearningUI.openHub(due.courseId);}else BlanktimePlanner.showEventDetails(due.id);};
  const completed=I.completedEvents(schedule,now),latest=completed.latest;
  $('summary-completed').replaceChildren(node('small','過去完成的事項'),node('strong',completed.total?'已完成 '+completed.total+' 項':'尚無已完成事項'),node('span',latest?'最近：'+latest.title+'（'+Number(latest.date.slice(5,7))+'/'+Number(latest.date.slice(8,10))+'）· 近 7 天 '+completed.weekCount+' 項':'完成事項後會集中記錄在這裡'));
  if($('completed-items-dialog').open)renderCompleted();

  const records=json('window-seat-pomodoro-v1',{}).records||[],courseCounts=I.courseFocusCounts(records,schedule.timerTags,now),count=I.timerCounts(records,date,now);renderHealth(stats.rows,courseCounts,now,schedule);$('summary-timer').replaceChildren(node('small','今日番茄鐘'),node('strong','今日完成 '+count.today+' 次專注'),node('span','近 7 天 '+count.week+' 次'));$('summary-timer').onclick=()=>go('focus');$('today-stat-focus').textContent=String(count.today);
  const soon=!!due&&Date.parse(P.eventDeadline(due))-now<=3*86400000;summaryLine=(items.length?(daily===date?'今日進度 ':'當日進度 ')+finished+'/'+items.length:(daily===date?'今日尚無待辦':'當日尚無待辦'))+' · 專注 '+count.today+' 次'+(soon?' · 近期有到期':'');paintSummaryToggle();
  // 各課進度表頭：.bt-section-head（標題＋提示），跨課程章節熟悉度保留於無障礙摘要供螢幕閱讀器與測試使用。
  const host=$('study-statistics');host.hidden=stats.rows.length===0;
  const head=node('div',undefined,'bt-section-head');head.append(node('h2','各課進度'),node('span','點課名調整逐章熟悉度','bt-section-meta'));
  const segments=node('div',undefined,'mastery-distribution'),legend=node('div',undefined,'mastery-legend'),total=Object.values(stats.grades).reduce((a,b)=>a+b,0);
  for(const [i,[grade,n]] of Object.entries(stats.grades).entries()){const segment=node('span',undefined,'mastery-grade grade-'+i);segment.style.flexGrow=n;segment.style.display=n?'':'none';segment.title=grade+'：'+n+' 章';segments.append(segment);legend.append(node('span',grade+' '+n+' 章','grade-label grade-'+i));}
  segments.setAttribute('role','img');segments.setAttribute('aria-label','章節熟悉度：'+Object.entries(stats.grades).map(([g,n])=>g+' '+n+' 章').join('、'));
  const mastery=node('div',undefined,'study-mastery bt-visually-hidden');mastery.append(node('span','章節熟悉度','bt-muted'),segments,legend);if(!total)mastery.append(node('span','目前沒有章節資料','bt-muted'));
  host.replaceChildren(head,mastery);
  // 第 ③ 步下方：本週已規劃／已完成，安排完就看得到成果。
  const hours=$('plan-week-hours');if(hours){const md=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10)),hr=m=>(m%60?(m/60).toFixed(1):m/60)+' 小時';hours.textContent=stats.planned||stats.finished?'本週（'+md(stats.from)+'～'+md(stats.to)+'）已規劃 '+hr(stats.planned)+'，已完成 '+hr(stats.finished)+'（'+(stats.planned?Math.round(stats.finished/stats.planned*100):0)+'%）':'本週還沒有排入讀書時段。';}
 }
 function renderCompleted(){
  const data=I.completedEvents(BlanktimePlanner.read()),filter=$('completed-items-filter').value,types={task:'一般事項',assignment:'作業',report:'報告',exam:'考試',meeting:'會議',study:'讀書時段'};
  const items=data.items.filter(e=>filter==='all'||filter==='academic'&&['exam','assignment','report'].includes(e.type)||filter==='general'&&['task','meeting'].includes(e.type)||filter==='study'&&e.type==='study'),host=$('completed-items-list');host.replaceChildren();$('completed-items-count').textContent='共 '+items.length+' 項（全部 '+data.total+' 項）';
  for(const e of items){const b=node('button',undefined,'completed-event'+(e.type==='exam'?' is-exam':['assignment','report'].includes(e.type)?' is-task':e.type==='study'?' is-study':''));b.type='button';b.dataset.eventId=e.id;const title=node('strong');window.BlanktimeMathText?window.BlanktimeMathText.text(title,e.title):title.textContent=e.title;b.append(title,node('span',e.date+(e.start?' · '+e.start+(e.end?'–'+e.end:''):'')+' · '+types[e.type]));if(e.note)b.append(node('span',e.note,'completed-note'));b.onclick=()=>BlanktimePlanner.showEventDetails(e.id);host.append(b);}
  if(!items.length)host.append(node('p',data.total?'這個分類尚無已完成事項。':'尚無已完成事項。完成作業、考試或讀書時段後會記錄在這裡。','bt-muted'));
  window.BlanktimeMathText?.typeset(host);
 }
 $('summary-completed').onclick=()=>{renderCompleted();if(!$('completed-items-dialog').open)$('completed-items-dialog').showModal();};$('completed-items-close').onclick=()=>$('completed-items-dialog').close();$('completed-items-filter').onchange=renderCompleted;
 function calendarSettings(){const f=$('calendar-settings-form'),state=BlanktimePlanner.read();f.reset();for(const key of Object.keys(I.markNames))f.elements[key].value=state.academicMarks?.[key]||'';f.elements.showTaiwanHolidays.checked=state.calendarPrefs?.showTaiwanHolidays!==false;f.elements.autoSync.checked=state.calendarPrefs?.autoSync!==false;holidayStatus();$('calendar-settings-error').textContent='';if($('settings-dialog').open)$('settings-dialog').close();$('calendar-settings-dialog').showModal();}
 $('calendar-settings-open').onclick=calendarSettings;$('calendar-settings-close').onclick=()=>$('calendar-settings-dialog').close();
 $('calendar-settings-form').onsubmit=e=>{e.preventDefault();try{const next=BlanktimePlanner.read(),f=e.currentTarget.elements;next.academicMarks={updatedAt:Date.now()};for(const key of Object.keys(I.markNames))next.academicMarks[key]=f[key].value;next.calendarPrefs={showTaiwanHolidays:f.showTaiwanHolidays.checked,autoSync:f.autoSync.checked,updatedAt:Date.now()};P.validate(next);BlanktimePlanner.replace(next);$('calendar-settings-dialog').close();}catch(error){$('calendar-settings-error').textContent=error.message;}};
 const shortcut=node('button','寒暑假與節日設定');shortcut.type='button';shortcut.onclick=calendarSettings;document.querySelector('[data-settings-panel="preferences"] .dialog-actions')?.append(shortcut);
 function holidayStatus(message=''){const year=Number(BlanktimePlanner.readMonth().slice(0,4)),e=BlanktimeHolidays.entry(year);$('holiday-sync-status').textContent=message||(e?year+'・'+e.source+'・'+new Date(e.at).toLocaleString('zh-TW'):year+'・使用內建離線基本節日；線上尚未公告或無法連線時保留此資料。');}
 $('holiday-sync-now').onclick=async()=>{const b=$('holiday-sync-now');b.disabled=true;holidayStatus('同步中…');try{const f=$('calendar-settings-form').elements;if(!f.autoSync.checked){holidayStatus('自動同步已關閉；儲存後套用。');return;}const r=await BlanktimeHolidays.sync(Number(BlanktimePlanner.readMonth().slice(0,4)),true);holidayStatus(r?'':'目前無法取得線上資料，已保留離線年表。');}finally{b.disabled=false;}};
 // Phones fold the four summary cards into one line so the day's agenda is on the first screen.
 let summaryLine='';
 function paintSummaryToggle(){const open=$('today-summary').classList.contains('is-mobile-open');$('today-summary-toggle').setAttribute('aria-expanded',String(open));$('today-summary-toggle').replaceChildren(node('span',summaryLine,'today-summary-line'),node('span',open?'收合 ▴':'展開摘要 ▾','today-summary-hint'));}
 $('today-summary-toggle').onclick=()=>{$('today-summary').classList.toggle('is-mobile-open');paintSummaryToggle();};
 $('study-demo-course').onclick=()=>$('learning-new-course-head').click();
 $('study-demo-material').onclick=()=>{go('materials');BlanktimeLearningUI.importMaterial();};
 window.BlanktimeInsights={render};render();
 setInterval(()=>renderGuide(BlanktimePlanner.read(),Date.now()),60000);
 window.addEventListener('blanktime:study',render);window.addEventListener('blanktime:planner-updated',render);window.addEventListener('storage',e=>{if(e.key==='blanktime:planner:v1')render();});window.addEventListener('blanktime:store-change',e=>{if(/^(blanktime:library:|blanktime:learning:|blanktime:mastery:|blanktime:study-meta:|blanktime:planner:v1|window-seat-pomodoro-v1)/.test(e.detail.key))render();});
})();
