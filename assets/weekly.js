(() => {
 'use strict';
 const $=id=>document.getElementById(id),P=window.BlanktimePlannerCore,S=window.BlanktimeStore,C=window.BlanktimeLearningCore,D=window.BlanktimeData;
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(text,fn,cls)=>{const e=node('button',text,cls);e.type='button';e.onclick=fn;return e;};
 const dueText=e=>'截止 '+new Date(e.deadline).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const labels={task:'待辦',exam:'考試',assignment:'作業',report:'報告',meeting:'重要事項',study:'讀書',rest:'休息',flex:'彈性時間',class:'課程',holiday:'假日'};
 let preview=null,mode='full',owner=S.owner;try{mode=S.getItem('blanktime:weekly-mode:v1')==='fixed'?'fixed':'full';}catch{}
 const app=()=>window.BlanktimePlanner;
 const mobile=matchMedia('(max-width:760px)'),dayNames=['日','一','二','三','四','五','六'];
 let singleDay=true,pickedDate=null,weekSeen=null;
 function pickView(value){singleDay=value;render();}
 $('week-single-day').onclick=()=>pickView(true);
 $('week-seven-days').onclick=()=>pickView(false);
 mobile.addEventListener('change',render);
 $('week-today').addEventListener('click',()=>{pickedDate=P.dateKey(new Date());weekSeen=app().readWeek();render();requestNowScroll();});
 // Secondary worksheet tools live in the 排程工具 dropdown on every width, mirroring the month view's 匯入與匯出.
 const moreTools=$('weekly-more-tools'),moreToggle=$('week-more-toggle');
 function setMoreTools(open){moreTools.classList.toggle('is-open',open);moreToggle.setAttribute('aria-expanded',String(open));}
 function paintMoreToggle(){moreToggle.textContent='排程工具';moreToggle.removeAttribute('aria-label');}
 moreToggle.onclick=()=>setMoreTools(!moreTools.classList.contains('is-open'));
 moreTools.addEventListener('click',e=>{if(e.target.closest('button'))setMoreTools(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&moreTools.classList.contains('is-open')){setMoreTools(false);moreToggle.focus();}});
 document.addEventListener('click',e=>{if(moreTools.classList.contains('is-open')&&!moreTools.contains(e.target)&&!moreToggle.contains(e.target))setMoreTools(false);});
 for(const el of document.querySelectorAll('[data-page],[data-view]'))el.addEventListener('click',()=>setMoreTools(false));
 // Bring the now line into view only when the person arrives at today, never during edits.
 function scrollToNowIfNeeded(){
  const week=document.querySelector('[data-calendar="week"]'),line=document.querySelector('#course-list .wk-now');
  if(!week||week.hidden||!week.getClientRects().length||!(mobile.matches&&singleDay)||pickedDate!==P.dateKey(new Date())||!line)return;
  // Scroll only inside the worksheet box so the day pills and toolbar stay on screen.
  const host=$('course-list'),offset=line.getBoundingClientRect().top-host.getBoundingClientRect().top+host.scrollTop;
  host.scrollTop=Math.max(0,offset-host.clientHeight/3);
 }
 $('week-jump-now').onclick=()=>{const today=P.dateKey(new Date()),from=app().readWeek();if(pickedDate===today&&today>=from&&today<=P.addDays(from,6))scrollToNowIfNeeded();else $('week-today').click();};
 function requestNowScroll(){requestAnimationFrame(scrollToNowIfNeeded);}
 for(const el of document.querySelectorAll('[data-view="week"],[data-page="calendar"]'))el.addEventListener('click',requestNowScroll);

 function clear(message=''){preview=null;$('weekly-preview-tools').hidden=true;$('weekly-warnings').replaceChildren();if(message)$('weekly-status').textContent=message;}
 function choose(value){if(value==='fixed'&&preview)clear('已切換固定課表，未套用的預覽已取消。');mode=value;try{S.setItem('blanktime:weekly-mode:v1',value);}catch{}render();}
 function openItem(e){if(e.source==='course'||e.rescheduledFrom){if(mode==='fixed'&&e.source==='course'){const id=e.fixedCourseId||e.id.slice(0,e.id.lastIndexOf('@'));window.BlanktimeCourses.open(id);}else window.BlanktimeCourses.openEvent(e);}else if(e.source==='deadline')app().editDeadline(e.courseId);else app().showEventDetails(e.id);}
 function classCard(e){const b=button('',()=>openItem(e),'tt-course'),heading=node('div',undefined,'tt-course-heading'),meta=node('div',undefined,'tt-course-meta');heading.append(node('strong',e.title));const code=P.normalizeCourseCode(e.code);if(code)heading.append(node('span',code,'tt-code'));if(e.professor)meta.append(node('span',e.professor,'tt-professor'));if(e.room)meta.append(node('span',e.room,'tt-room'));meta.append(node('span',e.start+'–'+e.end,'tt-time'));b.append(heading,meta);b.dataset.fixedCourseId=e.fixedCourseId||e.id.slice(0,e.id.lastIndexOf('@'));b.title=P.courseSummary(e);b.setAttribute('aria-label',b.title+'；查看課程詳細內容');return b;}
 function eventCard(e){const box=node('div',undefined,'wk-event bt-'+e.type+(P.status(e)==='未完成'?' is-unfinished':'')+(e.completed?' is-completed':'')+(e._preview?' wk-preview':'')+(!e._preview&&e.start&&e.end&&!e.deadlineOnly&&P.day(e.date).getTime()+P.dayEnd(P.minutes(e.start),e.end)*60000<=Date.now()?' is-past':''));box.dataset.eventId=e.id;const head=node('div',undefined,'wk-event-head'),title=node('strong');const meta=node('span',undefined,'wk-event-meta'),badge=e._preview?null:P.statusBadge(e);if(badge)meta.append(node('span',badge.label,'bt-status-badge is-'+badge.kind));meta.append(node('span',e.deadlineOnly?dueText(e):e.start?e.start+'–'+e.end:e.deadline?dueText(e):'全天／未指定時段','wk-event-time'));head.append(node('small',(e._preview?'預覽・':'')+(labels[e.type]||e.type)),meta);if(window.BlanktimeMathText)window.BlanktimeMathText.text(title,e.title);else title.textContent=e.title;box.append(head,title);box.title=[e.title,e.note,P.status(e)||'待處理'].filter(Boolean).join('・');box.setAttribute('aria-label',box.title);
  if(!e._preview){window.BlanktimeEventInteractions.bind(box,()=>openItem(e));}return box;}
 // Mouse drag-and-drop: a not-yet-started, unfinished own or planned event can move to any free time in the grid
 // (5-minute steps, any visible day). Touch keeps its long-press menu; fixed classes keep their reschedule dialog.
 function canDrag(e){if(e._preview||e.completed||e.deadlineOnly||e.rescheduledFrom||!['user','plan'].includes(e.source)||['holiday','class','exam'].includes(e.type)||!e.start||!e.end)return false;
  const a=P.minutes(e.start),b=P.minutes(e.end);return b>a&&P.day(e.date).getTime()+a*60000>Date.now();}
 function dragMove(card,e,{grid,startMin,endMin,timed}){
  const U=P.TIMETABLE_HOUR,length=P.minutes(e.end)-P.minutes(e.start);let drag=null,suppress=false;
  // A deadline equal to the event's own start was derived from it, so it moves along; a real deadline must not be passed.
  const ownDeadline=!!e.deadline&&Date.parse(e.deadline)===P.day(e.date).getTime()+P.minutes(e.start)*60000;
  card.classList.add('is-draggable');card.title=(card.title?card.title+'\n':'')+'可用滑鼠拖曳到其他空檔';
  const columnAt=(x,y)=>[...grid.querySelectorAll('.tt-day')].find(c=>{const r=c.getBoundingClientRect();return x>=r.left&&x<r.right&&y>=r.top-U&&y<r.bottom+U;});
  const check=(date,start)=>{const end=start+length;if(start<startMin||end>endMin)return '超出時間軸';if(P.day(date).getTime()+start*60000<=Date.now())return '時間已過';if(e.deadline&&!ownDeadline&&P.day(date).getTime()+end*60000>Date.parse(e.deadline))return '會超過截止時間';
   const clash=timed.find(x=>x.date===date&&x.item.id!==e.id&&P.minutes(x.item.start)<end&&P.minutes(x.item.end)>start);return clash?'與「'+clash.item.title.slice(0,20)+'」衝突':'';};
  card.addEventListener('pointerdown',ev=>{if(ev.pointerType!=='mouse'||ev.button!==0)return;const r=card.getBoundingClientRect();drag={x:ev.clientX,y:ev.clientY,dy:ev.clientY-r.top,moving:false,id:ev.pointerId};});
  card.addEventListener('pointermove',ev=>{if(!drag||ev.pointerId!==drag.id)return;
   if(!drag.moving){if(Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<6)return;drag.moving=true;card.setPointerCapture(ev.pointerId);card.classList.add('is-dragging');drag.tip=node('span','','wk-drag-tip');card.append(drag.tip);drag.home={parent:card.parentElement,style:card.getAttribute('style')};}
   const col=columnAt(ev.clientX,ev.clientY);if(!col)return;if(card.parentElement!==col)col.append(card);
   const top=ev.clientY-col.getBoundingClientRect().top-drag.dy,start=Math.round((startMin+top*60/U)/5)*5,date=col.dataset.weekDate;
   Object.assign(card.style,{top:(start-startMin)*U/60+'px',left:'0',width:'100%'});
   drag.target={date,start};drag.problem=check(date,start);card.classList.toggle('is-drop-invalid',!!drag.problem);
   drag.tip.textContent=date.slice(5).replace('-','/')+' '+P.time(start)+'–'+P.time(start+length)+(drag.problem?'・無法放這裡：'+drag.problem:'');});
  const finish=ev=>{const d=drag;drag=null;if(!d||!d.moving)return;suppress=true;setTimeout(()=>{suppress=false;},0);
   const back=()=>{d.tip.remove();card.classList.remove('is-dragging','is-drop-invalid');if(card.parentElement!==d.home.parent)d.home.parent.append(card);card.setAttribute('style',d.home.style);};
   if(ev.type==='pointercancel'||!d.target||d.problem){back();if(d.problem)$('weekly-status').textContent='未移動：'+d.problem+'。';return;}
   const {date,start}=d.target;if(date===e.date&&P.time(start)===e.start){back();return;}
   try{const state=app().read(),before=JSON.stringify(state),row=state.events.find(x=>x.id===e.id);if(!row)throw Error('事項已被移除');
    row.date=date;row.start=P.time(start);row.end=P.time(start+length);if(ownDeadline)row.deadline=new Date(P.day(date).getTime()+start*60000).toISOString();
    row.updatedAt=Math.max(Date.now(),(row.updatedAt||0)+1);P.validate(state);app().replace(state);
    const message='已移到 '+date.slice(5).replace('-','/')+' '+row.start+'–'+row.end+'。';$('weekly-status').textContent=message;
    window.BlanktimeLearningUI?.toast?.(message,{undo:()=>{try{const now=JSON.parse(before),cur=app().read(),old=now.events.find(x=>x.id===e.id),i=cur.events.findIndex(x=>x.id===e.id);if(old&&i>=0){cur.events[i]={...old,updatedAt:Math.max(Date.now(),(cur.events[i].updatedAt||0)+1)};app().replace(cur);}}catch(error){$('weekly-status').textContent='無法復原：'+error.message;}}});
   }catch(error){back();$('weekly-status').textContent='未移動：'+error.message;}};
  card.addEventListener('pointerup',finish);card.addEventListener('pointercancel',finish);
  card.addEventListener('click',ev=>{if(suppress){ev.preventDefault();ev.stopImmediatePropagation();}},true);
 }
 let weekUndo=null;
 function paintWeekUndo(){if(weekUndo&&(weekUndo.owner!==S.owner||!P.clearPlanEvents(app().read(),{ids:weekUndo.ids,now:Date.now()}).removedCount))weekUndo=null;$('week-undo-added').hidden=!weekUndo;}
 function render(){if(!app())return;paintWeekUndo();const state=app().read(),from=app().readWeek(),today=P.dateKey(new Date()),signature=JSON.stringify(state);for(const year of new Set([Number(from.slice(0,4)),Number(P.addDays(from,6).slice(0,4))]))window.BlanktimeHolidays?.sync(year);
  if(owner!==S.owner){owner=S.owner;mode=S.getItem('blanktime:weekly-mode:v1')==='fixed'?'fixed':'full';clear();}
  if(preview&&(preview.base!==signature||preview.owner!==S.owner||preview.week!==from))clear('行程、帳號或週期已改變，預覽已取消；請重新產生。');
  for(const [id,value] of [['week-full','full'],['week-fixed','fixed']])$(id).setAttribute('aria-pressed',String(mode===value));paintMoreToggle();$('week-auto').disabled=mode==='fixed';$('week-ai').disabled=mode==='fixed';
  const one=mobile.matches&&singleDay,nav=$('week-day-picker');
  // The grid grows with the daily routine: never shorter than 08:00–22:00, never past midnight.
  const startHour=Math.max(0,Math.min(8,Math.floor((state.prefs?.dayStart??540)/60))),endHour=Math.max(22,Math.min(24,Math.ceil(Math.min(1440,state.prefs?.dayEnd??1320)/60))),startMin=startHour*60,endMin=endHour*60,totalHours=endHour-startHour,hh=h=>String(h).padStart(2,'0')+':00';
  if(weekSeen!==from||!pickedDate){weekSeen=from;pickedDate=today>=from&&today<=P.addDays(from,6)?today:app().readWeekDate();}
  const days=dayNames.map((_,day)=>day),courses=Object.fromEntries(C.catalog(state,D.library().courses).map(r=>[r.courseId,r]));
  const itemRows=days.map(day=>{
    const date=P.addDays(from,day);
    const row=mode==='fixed'?state.courses.filter(c=>c.weekday===day).map(c=>({...c,fixedCourseId:c.id,date,type:'class',source:'course'})):P.fullForDay(state,date,courses).map(e=>({...e,date}));
    return [...row,...(mode==='full'&&preview?preview.plan.events.filter(e=>e.date===date).map(e=>({...e,_preview:true})):[])];
  });
  $('week-single-day').setAttribute('aria-pressed',String(singleDay));$('week-seven-days').setAttribute('aria-pressed',String(!singleDay));
  nav.hidden=!one;
  { const minuteNow=new Date().getHours()*60+new Date().getMinutes();$('week-jump-now').hidden=!one||minuteNow<startMin||minuteNow>=endMin;$('week-range-note').textContent='週日～週六・'+hh(startHour)+'–'+(endHour===24?'24:00':hh(endHour)); }
  if(one){
    nav.replaceChildren(...days.map(day=>{
      const date=P.addDays(from,day),selected=date===pickedDate;
      const b=button('',()=>{const back=pickedDate!==date&&date===today;pickedDate=date;render();nav.querySelector('.is-selected')?.focus({preventScroll:true});if(back)requestNowScroll();},'week-day-pill'+(date===today?' is-today':'')+(selected?' is-selected':''));
      b.setAttribute('aria-pressed',String(selected));if(date===today)b.setAttribute('aria-current','date');
      b.setAttribute('aria-label','週'+dayNames[day]+' '+date+'，'+itemRows[day].length+' 筆行程');
      b.append(node('span',dayNames[day]),node('strong',String(Number(date.slice(-2)))),node('small',itemRows[day].length+' 項'));
      return b;
    }));
  }
  const visible=one?[P.day(pickedDate).getDay()]:days,column=day=>one?2:day+2;
  const host=$('course-list');host.replaceChildren();host.classList.toggle('is-single-day-scroll',one);host.setAttribute('aria-label',one?'單日工作表':'每週工作表，可在此區內橫向捲動');const grid=node('div',undefined,'timetable weekly-grid'+(one?' is-single-day':''));grid.style.setProperty('--tt-hour',P.TIMETABLE_HOUR+'px');grid.style.setProperty('--tt-hours',String(totalHours));grid.setAttribute('role','group');grid.setAttribute('aria-label',mode==='fixed'?'每週固定課表':'每週工作表');grid.append(node('div','時間','tt-corner'));
  for(const day of visible){const date=P.addDays(from,day),head=node('div',undefined,'tt-heading'+([0,6].includes(day)?' weekend':'')+(date===today?' is-today':''));head.style.gridColumn=column(day);head.append(node('strong','週'+['日','一','二','三','四','五','六'][day]),node('span',String(Number(date.slice(8))),'tt-date'));head.title=date;for(const mark of BlanktimeInsightsCore.calendarLabels(state,date))head.append(node('small',mark.title,'date-badge '+(mark.source==='academic'?'is-academic':'is-holiday')));grid.append(head);}
  const layout=P.weeklyLayout(visible.flatMap(day=>itemRows[day]),startMin,endMin);const outsideCorner=node('div','全天／期限','wk-outside-corner');grid.append(outsideCorner);
  for(const day of visible){const date=P.addDays(from,day),box=node('div',undefined,'wk-outside'+([0,6].includes(day)?' weekend':''));box.style.gridColumn=column(day);for(const e of layout.outside.filter(x=>x.date===date)){const item=eventCard(e);box.append(item);}if(!box.children.length)box.append(node('small','—'));grid.append(box);}
  const scale=node('div',undefined,'tt-scale');for(let h=startHour;h<=endHour;h++){const tick=node('span',hh(h));tick.style.top=(h-startHour)*P.TIMETABLE_HOUR+'px';scale.append(tick);}grid.append(scale);
  for(const day of visible){const date=P.addDays(from,day),col=node('div',undefined,'tt-day'+([0,6].includes(day)?' weekend':''));col.style.gridColumn=column(day);col.dataset.weekDate=date;col.dataset.weekday=day;
   const entries=layout.timed.filter(x=>x.date===date);for(let h=startHour;h<endHour;h++){const U=P.TIMETABLE_HOUR,hourStart=h*60,hourEnd=(h+1)*60;const busy=entries.map(x=>[Math.max(hourStart,P.minutes(x.item.start)),Math.min(hourEnd,P.minutes(x.item.end))]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]),merged=[];for(const r of busy){const last=merged[merged.length-1];if(last&&r[0]<=last[1])last[1]=Math.max(last[1],r[1]);else merged.push([...r]);}const gaps=[];let cursor=hourStart;for(const [a,b] of merged){if(a>cursor)gaps.push([cursor,a]);cursor=Math.max(cursor,b);}if(cursor<hourEnd)gaps.push([cursor,hourEnd]);for(const [gStart,gEnd] of gaps){if(gEnd-gStart<15||gStart>=1435)continue;const start=P.time(gStart),end=gEnd>=1440?'23:55':P.time(gEnd);if(P.minutes(end)<=gStart)continue;const blank=button('＋',()=>{if(mode==='fixed')app().editCourse({weekday:day,start,end});else app().editEvent({date,start,end,type:'task',source:'user',includeCalendar:true,includeMatrix:true});},'wk-empty');blank.style.top=(gStart-startMin)*U/60+'px';blank.style.height=(gEnd-gStart)*U/60+'px';blank.setAttribute('aria-label',(mode==='fixed'?'新增固定課程：':'新增事項：')+date+' '+start+'–'+end);col.append(blank);}}
   for(const position of entries){const e=position.item,card=e.source==='course'?classCard(e):eventCard(e);Object.assign(card.style,{top:position.top+'px',height:position.height+'px',left:position.lane/position.lanes*100+'%',width:100/position.lanes+'%'});col.append(card);if(mode==='full'&&canDrag(e))dragMove(card,e,{grid,startMin,endMin,timed:layout.timed});}
   grid.append(col);
  }
  // One line across every visible day column; the dot marks today's column.
  const now=new Date(),minute=now.getHours()*60+now.getMinutes(),todayIndex=visible.findIndex(day=>P.addDays(from,day)===today);
  if((mode==='full'||one)&&todayIndex>=0&&minute>=startMin&&minute<endMin){
   const line=node('div',undefined,'wk-now'),at=todayIndex/visible.length*100+'%',dot=node('span',undefined,'wk-now-dot'),label=node('span','現在 '+P.time(minute),'wk-now-label');
   line.style.top=(minute-startMin)*P.TIMETABLE_HOUR/60+'px';line.setAttribute('aria-hidden','true');dot.style.left=at;label.style.left=at;line.append(dot,label);grid.append(line);
  }
  host.append(grid);
  const nextDate=P.addDays(from,7),spill=[...(state.prefs.dayEnd>1440?P.forDay(state,nextDate).filter(e=>e.start&&P.minutes(e.start)<state.prefs.dayEnd-1440):[]),...(preview?.plan.events.filter(e=>e.date===nextDate).map(e=>({...e,_preview:true}))||[])];if(mode==='full'&&spill.length&&(!one||visible.includes(6))){const box=node('section',undefined,'weekly-spill');box.append(node('h4','週六作息延伸至隔日凌晨'));for(const e of spill){const card=eventCard(e);card.prepend(node('span',e.date));box.append(card);}host.append(box);}
  window.BlanktimeMathText?.typeset(host);

 }
 function tasks(state){const out=P.eventTasks(state);for(const pkg of Object.values(D.library().courses))out.push(...C.courseTasks(pkg,D.progress(pkg.courseId),JSON.parse(S.getItem('blanktime:mastery:'+pkg.courseId)||'{}'),state));return out;}
 $('week-new-event').onclick=()=>{const from=app().readWeek(),to=P.addDays(from,6),today=P.dateKey(new Date());choose('full');app().editEvent({date:mobile.matches&&singleDay&&pickedDate?pickedDate:today>=from&&today<=to?today:from,type:'task',source:'user',includeCalendar:true,includeMatrix:true});};
 $('week-full').onclick=()=>choose('full');$('week-fixed').onclick=()=>choose('fixed');
 $('week-auto').onclick=()=>{clear();try{const state=app().read(),week=app().readWeek(),today=P.dateKey(new Date()),last=P.addDays(week,6),from=week<today?today:week;if(from>last)throw Error('這一週已結束；請切換本週或未來週。');const days=Math.round((P.day(last)-P.day(from))/86400000)+1,plan=P.createPlan(state,tasks(state),from,days,Date.now(),null,{preservePlans:true});preview={plan,week,base:JSON.stringify(state),owner:S.owner};$('week-confirm').disabled=!plan.events.length;$('weekly-preview-tools').hidden=false;const warnings=$('weekly-warnings');warnings.replaceChildren();const M=window.BlanktimeMathText;for(const p of plan.pending){const line='待安排：'+p.title+'・尚需 '+p.minutes+' 分鐘。'+p.reason;warnings.append(M?M.text(node('p'),line):node('p',line));}for(const text of plan.warnings)warnings.append(node('p',text));if(plan.reservedFlex?.length)warnings.append(node('p','保留空白彈性時間（不建立卡片）：'+plan.reservedFlex.map(f=>f.date.slice(5)+' '+f.start+'–'+f.end+(f.existing?'（既有）':'')).join('、'),'plan-flex-note'));M?.typeset(warnings);$('weekly-status').textContent='已產生 '+plan.events.filter(e=>e.type==='study').length+' 個讀書時段；既有行程全部保留。';render();}catch(e){$('weekly-status').textContent=e.message;}};
 $('week-cancel').onclick=()=>{clear('預覽已取消，行事曆未變更。');render();};
 $('week-confirm').onclick=()=>{const draft=preview;if(!draft)return;try{const state=app().read(),now=Date.now();if(draft.owner!==S.owner||draft.week!==app().readWeek()||draft.base!==JSON.stringify(state))throw Error('行程或帳號已改變，請重新預覽。');if(draft.plan.events.some(e=>P.day(e.date).getTime()+P.minutes(e.start)*60000<now))throw Error('預覽中的時段已開始，請重新產生。');const drop=new Set(draft.plan.replacedIds||[]),removed=state.events.filter(e=>drop.has(e.id));state.events=state.events.filter(e=>!drop.has(e.id));if(removed.length)state.tombstones=[...new Set([...(state.tombstones||[]),...removed.map(e=>e.id)])];const added=[];for(const e of draft.plan.events){const id=crypto.randomUUID();added.push(id);state.events.push({...e,id,updatedAt:now});}P.validate(state);app().replace(state);weekUndo=added.length?{owner:S.owner,ids:added,restore:removed}:null;clear('已加入工作表，既有行程與完成／未完成紀錄保留。');render();}catch(e){clear(e.message);render();}};
 $('week-ai').onclick=async()=>{const state=app().read(),from=app().readWeek(),lib=D.library().courses;const payload=C.buildAiSchedulePayload({schedule:state,packages:lib,progress:id=>D.progress(id),mastery:id=>JSON.parse(S.getItem('blanktime:mastery:'+id)||'{}'),from,order:'chapter'});const message=C.buildAiSchedulePrompt(payload,new URL('skills/blanktime-weekly-planner/SKILL.md',location.href).href);$('weekly-copy-text').value=message;try{await navigator.clipboard.writeText(message);$('weekly-copy-area').hidden=true;$('weekly-status').textContent='已複製本週空格與排程指令，貼至 ChatGPT／Gemini 即可。';}catch{$('weekly-copy-area').hidden=false;$('weekly-status').textContent='剪貼簿受限，請從下方文字區手動複製。';}};
 $('week-undo-added').onclick=async()=>{if(!weekUndo)return;const back=weekUndo.restore||[],n=await app().clearPlan({ids:weekUndo.ids},{title:'撤銷剛加入的規劃？',accept:'確認撤銷'});if(n!==null){if(back.length){const state=app().read(),now=Date.now();for(const e of back)if(!P.retainPlan(e,now)&&P.day(e.date).getTime()+P.minutes(e.start)*60000>now)state.events.push({...e,id:crypto.randomUUID(),updatedAt:now});app().replace(state);}weekUndo=null;}render();};
 $('week-clear-plan').onclick=async()=>{const from=app().readWeek(),prefs=app().read().prefs;await app().clearPlan({from,to:P.addDays(from,6+(prefs.dayEnd>1440?1:0)),endAt:P.day(P.addDays(from,6)).getTime()+prefs.dayEnd*60000});render();};
 window.BlanktimeWeekly={render,scrollToNow:scrollToNowIfNeeded,cancel:()=>{clear();render();}};
})();
