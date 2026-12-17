(() => {
  'use strict';
  const core=window.BlanktimePlannerCore,store=window.BlanktimeStore,$=id=>document.getElementById(id),KEY='blanktime:planner:v1';
  const labels={task:'待辦',assignment:'作業',report:'報告',exam:'考試',meeting:'重要事項',study:'讀書',class:'固定課表',rest:'休息',flex:'彈性時間',holiday:'節日／假日'};
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  // Titles may hold $...$; render them as text nodes, then let the local MathJax typeset the host (stale runs are skipped).
  const mathRuns=new WeakMap();
  function mathText(node,text){node.replaceChildren();if(window.BlanktimeStudyTools?.inline)window.BlanktimeStudyTools.inline(node,String(text??''));else node.textContent=String(text??'');return node;}
  function typesetMath(host){if(!host)return;const run=(mathRuns.get(host)||0)+1;mathRuns.set(host,run);if(!window.BlanktimeStudyTools?.hasMath(host.textContent)||typeof ensureLocalMathJax!=='function')return;
    ensureLocalMathJax().then(()=>{if(mathRuns.get(host)!==run||!host.isConnected)return;window.MathJax.typesetClear?.([host]);return window.MathJax.typesetPromise([host]);}).catch(()=>{});}
  window.BlanktimeMathText={text:mathText,typeset:typesetMath};
  const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b;};
  let state,selected=core.dateKey(new Date()),month=selected.slice(0,7),preview=null,daily=core.dateKey(new Date()),detailFull=false,weekCursor=selected;
  function load(){try{state=core.validate(JSON.parse(store.getItem(KEY)||'null')||core.blank());}catch(e){state=core.blank();$('planner-status').textContent='原行程資料無法讀取，請先備份再修正：'+e.message;}}
  // Remember only the ids added by the latest confirmed plan, scoped to the current account.
  let planUndo=null;
  // Hide undo once nothing in that batch can still be removed (cleared, deleted, done or already started).
  function paintPlanUndo(){if(planUndo&&(planUndo.owner!==store.owner||!state||!core.clearPlanEvents(state,{ids:planUndo.ids,now:Date.now()}).removedCount))planUndo=null;const b=$('plan-undo-added');if(b)b.hidden=!planUndo;}
  async function clearPlan(options,{title='清除本週自動排程？',accept='確認清除'}={}){
    const say=text=>{$('planner-status').textContent=text;window.BlanktimeLearningUI?.toast?.(text);};
    const now=Date.now();let result;try{result=core.clearPlanEvents(state,{...options,now});}catch(e){say('無法清除：'+e.message);return null;}
    if(!result.removedCount){say('沒有尚未開始的自動排程可清除；固定課表、手動事項、已完成與已開始／已過期未完成紀錄都保留。');return 0;}
    const owner=store.owner;
    if(!await window.BlanktimeDialogs.ask('將移除共 '+result.removedCount+' 筆尚未開始的自動排程（讀書 '+result.studyCount+' 筆、休息／彈性 '+result.restFlexCount+' 筆）；固定課表、手動事項、已完成與已開始／已過期未完成紀錄皆會保留。',{title,accept,danger:true}))return null;
    if(owner!==store.owner){say('帳號已切換，未清除任何排程。');return null;}
    try{const fresh=core.clearPlanEvents(state,{...options,now:Date.now()});if(!fresh.removedCount){say('沒有尚未開始的自動排程可清除。');return 0;}save(fresh.state);say('已移除 '+fresh.removedCount+' 筆尚未開始的自動排程（讀書 '+fresh.studyCount+' 筆、休息／彈性 '+fresh.restFlexCount+' 筆）。');return fresh.removedCount;}catch(e){say('未清除：'+e.message);return null;}
  }
  function clearPreview(){preview=null;$('plan-confirm').hidden=true;$('plan-cancel').hidden=true;$('plan-preview').replaceChildren();$('plan-preview').hidden=true;}
  $('plan-cancel').onclick=clearPreview;
  function save(next,source='local'){core.validate(next);const previous=state;state=next;try{store.setItem(KEY,JSON.stringify(next),source);}catch(e){state=previous;throw e;}clearPreview();render();window.dispatchEvent(new Event('blanktime:planner-updated'));}
  // 臨時有事：move one study slot to the next free whole-hour gap after a themed confirmation.
  // Offer a toast 復原 for an edit that just saved; refuse if anything changed since.
  function offerUndo(message,beforeText){
    const toast=window.BlanktimeLearningUI?.toast,snap={owner:store.owner,before:beforeText,after:JSON.stringify(state)};
    $('planner-status').textContent=message;if(!toast)return;
    toast(message,{undo:()=>{
      const say=text=>{$('planner-status').textContent=text;toast(text);};
      if(store.owner!==snap.owner||JSON.stringify(state)!==snap.after){say('行程已有其他更新，無法直接復原。');return;}
      try{save(core.restoreSnapshot(JSON.parse(snap.before),state,Date.now()));say('已復原。');}catch(error){say('無法復原：'+error.message);}
    }});
  }
  // First unfinished concept of a (possibly multi-concept) study slot; falls back to the first one.
  // Lists each concept a study slot covers and whether it is understood, and says
  // why the slot did not auto-complete (missing concept, manual 未完成, or not all done).
  function studyConceptStatus(e){
    const box=el('div',undefined,'study-concepts'),ids=core.eventConceptIds(e);
    if(!ids.length){box.append(el('p','這個讀書時段沒有連結觀念，所以不會隨答對驗證題自動完成，請手動按「完成」。','bt-muted'));return box;}
    let done=[],pkg=null;try{done=window.BlanktimeData?.progress?.(e.courseId)||[];pkg=window.BlanktimeData?.library?.().courses?.[e.courseId]||null;}catch{}
    const where=new Map();(pkg?.lessons||[]).forEach((lesson,i)=>(lesson.concepts||[]).forEach((c,j)=>where.set(c.id,{label:'第'+(i+1)+'章第'+(j+1)+'課',title:c.title})));
    box.append(el('p','包含觀念：'));const list=el('ul');let missing=0,pending=0;
    for(const id of ids){const w=where.get(id),ok=done.includes(id);if(!w)missing++;else if(!ok)pending++;
      const li=el('li');mathText(li,(w?w.label+' '+w.title:'（找不到觀念 '+id+'）')+' — '+(!w?'教材中已不存在':ok?'✓ 已理解':'尚未答對驗證題'));list.append(li);}
    box.append(list);
    if(!e.completed){const why=missing?'有觀念在教材中已找不到（教材可能重新匯入或重寫過章節），所以無法自動完成；確認讀完後請手動按「完成」。':e.manualIncomplete?'你曾手動標為「未完成」，所以不會自動改回完成；確認讀完後請按「完成」。':pending?'還有觀念尚未答對驗證題，全部答對後才會自動完成。':'觀念都已理解，按「完成」即可。';box.append(el('p',why,'bt-muted'));}
    return box;
  }
  function studyTarget(e){const ids=core.eventConceptIds(e);if(!ids.length)return null;let done=[];try{done=window.BlanktimeData?.progress?.(e.courseId)||[];}catch{}return ids.find(id=>!done.includes(id))||ids[0];}
  async function moveStudy(id){
    const say=text=>{$('planner-status').textContent=text;window.BlanktimeLearningUI?.toast?.(text);};
    const base=JSON.stringify(state);let result;
    try{result=core.rescheduleStudySlot(state,id,Date.now());}catch(error){say('無法移動：'+error.message);return;}
    if(!result.ok){say('無法移動：'+result.reason);return;}
    const slot=s=>s.date+' '+s.start+'–'+s.end;
    let warn='';
    // Warn when the moved lesson would now come after later lessons of the same course.
    try{const old=state.events.find(e=>e.id===id),mineIds=old?core.eventConceptIds(old):[],pkg=old?.courseId&&mineIds.length?window.BlanktimeData?.library?.().courses?.[old.courseId]:null;
      if(pkg?.lessons){const order=new Map();pkg.lessons.forEach((lesson,li)=>(lesson.concepts||[]).forEach((c,ci)=>order.set(c.id,{rank:order.size,label:'第'+(li+1)+'章第'+(ci+1)+'課'})));const ranked=ids=>ids.map(cid=>order.get(cid)).filter(Boolean).sort((a,b)=>a.rank-b.rank);const mineRows=ranked(mineIds),mine=mineRows[0];
        if(mine){const last=mineRows[mineRows.length-1].rank,at=core.day(result.newSlot.date).getTime()+core.minutes(result.newSlot.start)*60000;const later=result.nextState.events.filter(e=>e.id!==id&&e.type==='study'&&!e.completed&&e.start&&e.courseId===old.courseId&&core.day(e.date).getTime()+core.minutes(e.start)*60000<at).map(e=>ranked(core.eventConceptIds(e))[0]).filter(x=>x&&x.rank>last).sort((a,b)=>a.rank-b.rank);
          if(later.length)warn=' ⚠ 注意：移動後本課（'+mine.label+'）將排在「'+[...new Set(later.map(x=>x.label))].slice(0,3).join('、')+'」等後續課次之後，建議視需要一併調整順序。';}}}catch{}
    const ok=await window.BlanktimeDialogs.ask('原時間：'+slot(result.oldSlot)+'；新時間：'+slot(result.newSlot)+'；原因：'+result.reason+' 其餘行程、課表、已完成紀錄與休息／彈性時間都會保留。'+warn,{title:'移到下一個空檔？',accept:'確認移動'});
    if(!ok)return;
    if(JSON.stringify(state)!==base){say('行程已變更，請重新按「移到下一個空檔」。');return;}
    try{save(result.nextState);offerUndo('已移到 '+slot(result.newSlot)+'。',base);}catch(error){say('未移動：'+error.message);}
  }
  function update(fn){try{const next=JSON.parse(JSON.stringify(state));fn(next);save(next);$('planner-status').textContent='已儲存。';return true;}catch(e){$('planner-status').textContent='未儲存：'+e.message;return false;}}
  async function remove(id){if(!await BlanktimeDialogs.ask('確定移除這個事項或固定課表？',{accept:'移除',danger:true}))return false;const before=JSON.stringify(state);const ok=update(next=>{const related=next.events.filter(e=>e.id===id||e.rescheduledFrom?.courseId===id);next.events=next.events.filter(e=>!related.includes(e));next.tombstones.push(...related.map(e=>e.id));next.courses=next.courses.filter(e=>e.id!==id);next.tombstones=[...new Set([...next.tombstones,id])];});if(ok)offerUndo('已移除。',before);return ok;}
  function timeLabel(e){if(e.deadlineOnly)return '截止 '+new Date(e.deadline).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false});return e.start?`${e.start}–${e.end}`:e.type==='holiday'?'全天':state.events.some(x=>x.source==='plan'&&x.taskId===e.id&&!x.completed)?'已有排程':'待安排';}
  function eventCard(e){
    const card=el('div',undefined,`bt-event bt-${e.type}${e.completed?' is-completed':''}`);card.dataset.eventId=e.id;const head=el('div',undefined,'bt-event-head'),badge=core.statusBadge(e);head.append(el('small',labels[e.type]));if(badge){const tag=el('span',badge.label,'bt-status-badge is-'+badge.kind);head.append(tag);}card.append(head,mathText(el('strong'),e.title));
    const status=core.status(e);if(status==='未完成')card.classList.add('is-unfinished');
    if(e.note)card.append(el('p',e.note,'event-note'));
    if(e.type==='class'&&e.start&&core.minutes(e.end)-core.minutes(e.start)>=120){const hours=el('div',undefined,'bt-hours');for(let t=core.minutes(e.start);t<core.minutes(e.end);t+=60)hours.append(el('span',`${core.time(t)}–${core.time(Math.min(t+60,core.minutes(e.end)))}`));card.append(hours);}
    if(e.type==='class'){card.tabIndex=0;card.setAttribute('role','button');card.onclick=()=>window.BlanktimeCourses.openEvent(e);card.onkeydown=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();window.BlanktimeCourses.openEvent(e);}};}
    else if(e.source==='deadline'){card.tabIndex=0;card.setAttribute('role','button');card.onclick=()=>editDeadline(e.courseId);card.onkeydown=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();editDeadline(e.courseId);}};}
    else window.BlanktimeEventInteractions.bind(card,()=>showEventDetails(e.id));
    card.setAttribute('aria-label',e.title+'・'+(status||'待處理')+'・查看詳細內容');
    if(e.type==='study'){
      const actions=el('div',undefined,'planner-inline');
      for(const completed of [true,false]){const b=button(completed?'完成':'未完成',()=>{try{const before=JSON.stringify(state);save(core.markStudy(state,e.id,completed,Date.now()));offerUndo(completed?'已標記完成。':'已標為未完成。',before);}catch(error){$('planner-status').textContent=error.message;}});b.setAttribute('aria-pressed',String(completed?!!e.completed:!e.completed&&core.status(e)==='未完成'));actions.append(b);}
      if(e.courseId&&studyTarget(e))actions.append(button('前往此觀念 →',()=>{try{window.BlanktimeData.openConcept(e.courseId,studyTarget(e),{exact:true});}catch(error){$('planner-status').textContent=error.message;}}));
      if(!e.completed&&e.start&&e.end)actions.append(button('移到下一個空檔',()=>moveStudy(e.id)));card.append(actions);
    }
    return card;
  }
  function agenda(host,date,importantOnly=false){
    host.replaceChildren();const courses=Object.fromEntries(window.BlanktimeLearningCore.catalog(state,window.BlanktimeData.library().courses).map(c=>[c.courseId,c])),rows=importantOnly?core.calendarForDay(state,date,courses):core.fullForDay(state,date,courses);

    if(!rows.length&&importantOnly)host.append(el('p','這一天沒有重要事項。可切換完整時間表查看。','bt-empty'));
    if(!rows.length&&!importantOnly){
      const item=el('li','','bt-empty-item'),actions=el('div','','dialog-actions'),add=el('button','新增事項'),load=el('button','匯入課表');
      add.type=load.type='button';add.onclick=()=>openEvent({date});load.onclick=()=>$('planner-import').click();
      actions.append(add,load);item.append(el('p','這一天還沒有安排。你可以新增事項或匯入固定課表。','bt-empty'),actions);host.append(item);
    }
    let nowShown=false;const minute=new Date().getHours()*60+new Date().getMinutes(),isToday=date===core.dateKey(new Date());
    // 今天頁的時間表（rich）：兩筆之間的空檔列「留白」、已過的列淡化、標出下一個，未完成的列直接給「標為完成／改期」。
    const rich=host.id==='today-agenda'&&!importantOnly;let prevEnd=null,nextMarked=false;
    for(const group of core.groupAgenda(rows)){
      const timedHead=group.items[0],timed=!!(group.start&&group.end&&!timedHead.deadlineOnly),gs=timed?core.minutes(group.start):null,ge=timed?core.dayEnd(gs,group.end):null;
      if(rich&&timed&&prevEnd!==null&&gs-prevEnd>=30&&!(isToday&&minute>=prevEnd&&minute<gs))host.append(blankRow('留白 '+duration(gs-prevEnd)));
      const e=group.items[0];if(isToday&&!importantOnly&&!nowShown&&e.start&&core.minutes(e.start)>minute){host.append(el('li','現在 '+core.time(minute),'now-line'));nowShown=true;}
      const li=el('li'),box=group.items.length>1?el('div',undefined,'bt-event-group'):null,stamp=el('time',timeLabel(e));li.append(stamp);
      if(rich&&timed){stamp.replaceChildren(group.start,el('span','–'+group.end,'agenda-time-end'));if(isToday&&ge<=minute)li.classList.add('is-past');}
      for(const item of group.items){const card=eventCard(item);if(box)card.classList.add('bt-event-item');if(rich)agendaActions(card,item);(box||li).append(card);}
      if(rich&&isToday&&timed&&!nextMarked&&gs>minute&&group.items.some(x=>!x.completed)){(box||li.querySelector('.bt-event')).prepend(el('small','下一個','agenda-next-tag'));nextMarked=true;}
      if(timed)prevEnd=Math.max(prevEnd??0,ge);
      if(box)li.append(box);
      if(isToday&&!importantOnly&&!e.deadlineOnly&&group.start&&core.minutes(group.start)<=minute&&core.minutes(group.end)>minute){(box||li.querySelector('.bt-event')).classList.add('is-current');(box||li.querySelector('.bt-event')).prepend(el('span','現在 '+core.time(minute),'bt-now'));nowShown=true;}host.append(li);
    }
    if(isToday&&!importantOnly&&!nowShown)host.append(el('li','現在 '+core.time(minute),'now-line'));
    if(rich&&prevEnd!==null&&prevEnd<1440)host.append(blankRow(core.time(prevEnd)+' 之後留白'));
    typesetMath(host);
  }
  const blankRow=text=>el('li',text,'agenda-blank');
  function duration(m){const h=m/60;return m>=60?(Number.isInteger(h)?h:h.toFixed(1))+' 小時':m+' 分鐘';}
  // 只有使用者自己的事項能在列上直接完成／改期；固定課表與課程期限照舊點進詳細內容。
  const canComplete=e=>!['class','holiday','rest','flex'].includes(e.type)&&e.source!=='course'&&e.source!=='deadline'&&state.events.some(x=>x.id===e.id);
  function markDone(e){
    const before=JSON.stringify(state);
    try{if(e.type==='study')save(core.markStudy(state,e.id,true,Date.now()));
      else if(!update(next=>{const row=next.events.find(x=>x.id===e.id);if(!row)throw Error('事項已被移除');row.completed=true;row.manualIncomplete=false;row.updatedAt=Math.max(Date.now(),(row.updatedAt||0)+1);}))return;
      offerUndo('已標記完成。',before);}catch(error){$('planner-status').textContent=error.message;}
  }
  function agendaActions(card,e){
    if(e.type==='study'||!canComplete(e)||core.status(e)!=='未完成')return;
    const row=el('div',undefined,'agenda-row-actions'),done=button('標為完成',()=>markDone(e)),later=button('改期',()=>openEvent(state.events.find(x=>x.id===e.id)));
    later.className='bt-text-button';for(const b of [done,later])b.addEventListener('click',ev=>ev.stopPropagation());
    row.append(done,later);card.append(row);
  }
  let detailId=null;
  const QUADRANTS=['排程推進','立即處理','有空再做','儘快收尾'];
  const capacity=()=>state?.prefs?.maxStudyMinutes||240;
  const priorityOf=e=>core.priority(e,Date.now(),capacity());
  function urgencyNote(e,p){
    if(!Number.isFinite(p.hours))return '未設定截止時間，緊急度最低。';
    const work=p.workHours>0?'預估工作 '+e.estimate+' 分鐘（以每天讀書上限 '+capacity()+' 分鐘估，約需 '+(p.workHours/24).toFixed(1)+' 天）':'預估工作 0 分鐘';
    return '緊急度 '+Math.round(p.urgency)+'：'+deadlineLabel(core.eventDeadline(e))+'，'+work+(p.slack<=0&&p.hours>0?'，時間已不夠完成。':'。');
  }
  function priorityControls(e,p){
    const box=el('div',undefined,'detail-priority'),q=(p.urgency>=50?1:0)+(p.importance<50?2:0);
    box.append(el('p','目前象限：'+QUADRANTS[q]+'（'+(p.importance>=50?'重要':'較不重要')+'／'+(p.urgency>=50?'緊急':'較不緊急')+'）'));
    if(core.matrix({events:[e]}).length){
      const row=el('div',undefined,'importance-control detail-importance'),value=e.importance??50;row.setAttribute('role','group');row.setAttribute('aria-label','調整重要程度');
      row.append(el('span','重要程度 '+value,'detail-importance-value'));
      for(const [label,level] of core.IMPORTANCE_LEVELS){const b=button(label+' '+level,()=>{if(update(next=>{const r=next.events.find(x=>x.id===e.id);if(!r)throw Error('事項已被移除');r.importance=level;r.updatedAt=Math.max(Date.now(),(r.updatedAt||0)+1);}))showEventDetails(e.id);});b.setAttribute('aria-pressed',String(value===level));row.append(b);}
      box.append(row);
      if(Number.isFinite(e.gradeWeight))box.append(el('p','占總成績 '+e.gradeWeight+'%（換算建議重要程度 '+core.gradeWeightImportance(e.gradeWeight)+'）','bt-muted'));
      box.append(el('p','上下＝重要程度（點上方等級立即生效）；左右＝緊急度。兩者都可到首頁「調整位置」拖動。','bt-muted'));
    }
    box.append(el('p',urgencyNote(e,p),'bt-muted'));
    if(Number.isFinite(e.urgencyOverride)){box.append(el('p',p.manualUrgency?'緊急度目前為手動設定 '+e.urgencyOverride+'（自動計算為 '+Math.round(p.computedUrgency)+'；快到期時會自動改回自動計算）。':'手動緊急度 '+e.urgencyOverride+' 已因快到期改回自動計算。','bt-muted'));box.append(button('恢復自動緊急度',()=>{if(update(next=>{const r=next.events.find(x=>x.id===e.id);if(!r)throw Error('事項已被移除');delete r.urgencyOverride;r.updatedAt=Math.max(Date.now(),(r.updatedAt||0)+1);}))showEventDetails(e.id);}));}
    return box;
  }
  function showEventDetails(id){
    const e=state.events.find(e=>e.id===id);if(!e)return;detailId=id;const host=$('event-detail-body'),actions=$('event-detail-actions');host.replaceChildren();actions.replaceChildren();$('event-detail-status').textContent='';
    const p=priorityOf(e),pkg=Object.fromEntries(window.BlanktimeLearningCore.catalog(state,window.BlanktimeData.library().courses).map(c=>[c.courseId,c]))[e.courseId],due=core.eventDeadline(e);
    host.append(mathText(el('h3'),e.title),el('p','類別：'+labels[e.type]),el('p','日期／時間：'+e.date+' '+(e.start?e.start+'–'+e.end:'全天／未指定時段')),el('p','截止：'+(due?new Date(due).toLocaleString('zh-TW')+'・'+deadlineLabel(due):'未設定')));
    const visible=core.isCalendarEvent(e);
    host.append(el('p','顯示於行事曆：'+(visible?'是':'否')));
    if(!visible&&['task','assignment','report','exam','meeting'].includes(e.type))host.append(el('p','可在「編輯」勾選「顯示在重要事項行事曆」。','bt-muted'));
    host.append(el('p','所屬課程：'+(pkg?.title||e.courseId||'未連結')));
    if(e.type==='study'&&e.courseId)host.append(studyConceptStatus(e));
    if(pkg)host.append(button('前往課程頁 →',()=>{$('event-detail-dialog').close();document.querySelector('[data-page="materials"]').click();window.BlanktimeLearningUI.openHub(e.courseId);}));
    host.append(priorityControls(e,p),el('p','範圍／備註：'+(e.note||'未填寫')),el('p','狀態：'+(core.status(e)||'待處理')));
    if(!['holiday','rest','flex'].includes(e.type))actions.append(button(e.completed?'標為未完成':'完成',()=>{const before=JSON.stringify(state),wasDone=!!e.completed;if(update(next=>{const row=next.events.find(x=>x.id===id);if(!row)throw Error('事項已被移除');row.completed=!row.completed;row.manualIncomplete=!row.completed;row.updatedAt=Date.now();})){showEventDetails(id);offerUndo(wasDone?'已標為未完成。':'已標記完成。',before);}}));
    if(e.type==='study'&&!e.completed&&e.start&&e.end)actions.append(button('移到下一個空檔',()=>{$('event-detail-dialog').close();moveStudy(id);}));
    if(e.type==='study'&&e.courseId&&studyTarget(e))actions.append(button('前往此觀念 →',()=>{try{window.BlanktimeData.openConcept(e.courseId,studyTarget(e),{exact:true});$('event-detail-dialog').close();}catch(error){$('event-detail-status').textContent=error.message;}}));
    actions.append(button('編輯',()=>{$('event-detail-dialog').close();openEvent(state.events.find(x=>x.id===id));}),button('刪除',async()=>{if(await remove(id))$('event-detail-dialog').close();}));
    if(!['rest','flex','holiday'].includes(e.type))window.BlanktimeICS?.eventActions(e,host,$('event-detail-status'));
    if(!$('event-detail-dialog').open)$('event-detail-dialog').showModal();typesetMath(host);
  }
  $('event-detail-close').onclick=()=>$('event-detail-dialog').close();
  let matrixWidth=0;
  const watermarks=plot=>{for(const title of QUADRANTS)plot.append(el('span',title,'quadrant-watermark'));};
  // View mode: labels sit exactly at their values and may overlap; hovering lists
  // every item under the pointer, and clicking a spot with several asks which one.
  let matrixHits=[],matrixInfo=new Map();
  function drawMatrix(){
    if(!state)return;
    const plot=$('priority-plot');plot.replaceChildren();watermarks(plot);hideMatrixList();
    const items=core.matrix(state),now=Date.now();matrixWidth=plot.clientWidth;const width=matrixWidth||320,narrow=width<480;$('priority-empty').hidden=items.length>0;$('matrix-adjust-open').disabled=!items.length;
    const opts={capacity:capacity(),exact:true,compact:false,minHalf:narrow?150:170,maxLabel:narrow?Math.round(width*0.33):undefined};
    matrixInfo=new Map();const rankOf=new Map();
    for(const e of items){const p=core.priority(e,now,opts.capacity);rankOf.set(e.id,p.importance*1000+p.urgency);matrixInfo.set(e.id,{id:e.id,title:e.title,info:`${deadlineLabel(core.eventDeadline(e))}・重要程度 ${Math.round(p.importance)}・緊急度 ${Math.round(p.urgency)}${p.manualUrgency?'（手動）':''}`});}
    // 2–3 labels on one spot fan out so each stays visible; 4+ merge into one label with a count.
    const byId=new Map(items.map(e=>[e.id,e]));const view=core.matrixView(items,width,now,opts,id=>rankOf.get(id));matrixHits=view.entries;plot.style.height=view.size.height+'px';plot.style.setProperty('--split',view.size.split+'px');
    for(const entry of matrixHits){
      const first=matrixInfo.get(entry.ids[0]),group=entry.ids.length>1,dot=el('button',undefined,'bt-dot'+(group?' is-group':''));dot.type='button';dot.dataset.ids=JSON.stringify(entry.ids);
      const head=byId.get(entry.ids[0]),due=shortDue(core.eventDeadline(head));dot.dataset.type=head.type;dot.append(el('span',first.title,'bt-dot-title'));if(due&&!group)dot.append(el('span',due.text,'bt-dot-due'+(due.warn?' is-warn':'')));if(group)dot.append(el('span','＋'+(entry.ids.length-1),'bt-dot-count'));
      Object.assign(dot.style,{left:entry.x+'px',top:entry.y+'px',width:Math.max(entry.w,Math.min(entry.w+48,width-entry.x-2))+'px'});
      dot.setAttribute('aria-label',group?entry.ids.length+' 個事項疊在一起：'+entry.ids.map(id=>matrixInfo.get(id).title).join('、'):first.title+'・'+first.info);
      dot.addEventListener('focus',()=>showMatrixList(listFor(entry.ids,entry.x+entry.w/2,entry.y+entry.h/2),entry.x+entry.w/2,entry.y+entry.h,false));
      dot.addEventListener('blur',()=>{if(!$('matrix-hover').classList.contains('is-menu'))hideMatrixList();});
      plot.append(dot);
    }
    // A label must not run under the start of another label on the same row: trim it
    // to end just before that neighbour (title ellipsizes, the due text stays visible).
    const dots=[...plot.querySelectorAll('.bt-dot')],box=d=>({x:d.offsetLeft,y:d.offsetTop,w:d.offsetWidth,h:d.offsetHeight});
    for(const a of dots){const A=box(a);let limit=A.w;
      for(const b of dots){if(a===b)continue;const B=box(b);if(B.x>A.x&&B.x<A.x+limit&&A.y<B.y+B.h&&B.y<A.y+A.h)limit=Math.max(40,B.x-A.x-6);}
      if(limit<A.w)a.style.width=limit+'px';}
  }
  // Items under (x,y), top-most label first; ids put the picked label's items in front.
  function hitsAt(x,y){const seen=new Set();return matrixHits.filter(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h).sort((a,b)=>b.z-a.z).flatMap(h=>h.ids).filter(id=>!seen.has(id)&&seen.add(id)).map(id=>matrixInfo.get(id));}
  const listFor=(ids,x,y)=>{const head=ids.map(id=>matrixInfo.get(id));return [...head,...hitsAt(x,y).filter(h=>!ids.includes(h.id))];};
  function hideMatrixList(){const box=$('matrix-hover');if(box){box.hidden=true;box.classList.remove('is-menu');box.replaceChildren();}}
  // above: [top,bottom] of the tapped label; touch lists open above it so they never cover the labels below.
  function showMatrixList(hits,x,y,menu,above=null){
    const box=$('matrix-hover'),plot=$('priority-plot');if(!hits.length){hideMatrixList();return;}
    box.replaceChildren(el('p',hits.length>1?'這裡有 '+hits.length+' 個事項'+(menu?'，點選查看詳細：':''):(menu?'點選查看詳細：':'事項'),'matrix-hover-head'));
    const list=el('ul');for(const h of hits){const li=el('li');if(menu){const b=button(h.title,()=>{hideMatrixList();showEventDetails(h.id);});b.append(el('small',h.info));li.append(b);}else li.append(el('strong',h.title),el('small',h.info));list.append(li);}
    box.append(list);box.classList.toggle('is-menu',menu);box.hidden=false;
    const left=Math.max(0,Math.min(plot.clientWidth-box.offsetWidth,x+12)),h=box.offsetHeight;
    const top=above&&above[0]-h-6>=0?above[0]-h-6:above?above[1]+6:y+12+h>plot.clientHeight?Math.max(0,y-h-12):y+12;
    Object.assign(box.style,{left:(plot.offsetLeft+left)+'px',top:(plot.offsetTop+top)+'px'});
    if(menu)box.querySelector('button')?.focus();
  }
  {const plot=$('priority-plot'),local=ev=>{const r=plot.getBoundingClientRect();return [ev.clientX-r.left,ev.clientY-r.top];};
    plot.addEventListener('pointermove',ev=>{if(ev.pointerType!=='mouse'||$('matrix-hover').classList.contains('is-menu'))return;const [x,y]=local(ev);showMatrixList(hitsAt(x,y),x,y,false);});
    plot.addEventListener('pointerleave',()=>{if(!$('matrix-hover').classList.contains('is-menu'))hideMatrixList();});
    plot.addEventListener('click',ev=>{const dot=ev.target.closest('.bt-dot');if(!dot)return;
      const ids=JSON.parse(dot.dataset.ids),r=dot.getBoundingClientRect(),box=plot.getBoundingClientRect();
      // Keyboard activation: a single label opens directly, a merged one lists its items.
      if(ev.detail===0){if(ids.length===1){hideMatrixList();showEventDetails(ids[0]);}else showMatrixList(ids.map(id=>matrixInfo.get(id)),r.left-box.left+r.width/2,r.bottom-box.top,true);return;}
      // The tapped/clicked label goes first. Touch has no hover, so a tap always
      // shows the list (even for one item); a mouse click opens a lone item directly.
      const [x,y]=local(ev),hits=listFor(ids,x,y),touch=ev.pointerType==='touch'||ev.pointerType==='pen';
      if(hits.length>1||touch){showMatrixList(hits,x,y,true,touch?[r.top-box.top,r.bottom-box.top]:null);return;}hideMatrixList();showEventDetails(ids[0]);});
    document.addEventListener('pointerdown',ev=>{if(!ev.target.closest('#matrix-hover,#priority-plot'))hideMatrixList();});
    $('matrix-hover').addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.stopPropagation();hideMatrixList();}});}
  // Adjust-position dialog: edits a draft only; nothing is stored until 儲存.
  // Up/down = importance; left/right = manual urgency (urgencyOverride, null = automatic).
  let adjust=null;
  const savedImportance=e=>e.importance??core.DEFAULT_IMPORTANCE[e.type]??50;
  const savedPosition=e=>({importance:savedImportance(e),urgency:Number.isFinite(e.urgencyOverride)?e.urgencyOverride:null});
  const samePosition=(a,b)=>a.importance===b.importance&&a.urgency===b.urgency;
  function openMatrixAdjust(){
    const items=core.matrix(state);if(!items.length)return;
    adjust={saved:new Map(items.map(e=>[e.id,savedPosition(e)])),draft:null,size:null,width:0,drag:null};adjust.draft=new Map([...adjust.saved].map(([id,v])=>[id,{...v}]));
    $('matrix-adjust-dialog').showModal();drawAdjust();
  }
  const adjustItems=()=>core.matrix(state).filter(e=>adjust.draft.has(e.id)).map(e=>{const d=adjust.draft.get(e.id),row={...e,importance:d.importance};if(d.urgency===null)delete row.urgencyOverride;else row.urgencyOverride=d.urgency;return row;});
  const adjustChanged=()=>[...adjust.draft].filter(([id,v])=>!samePosition(adjust.saved.get(id),v));
  const clamp=v=>Math.max(0,Math.min(100,Math.round(v)));
  function setDraft(id,patch){const d=adjust.draft.get(id);adjust.draft.set(id,{...d,...patch});drawAdjust(id);const e=state.events.find(x=>x.id===id);if(patch.urgency!==undefined&&e&&core.priority(e,Date.now(),capacity()).computedUrgency>=core.MANUAL_URGENCY_LIMIT)$('matrix-adjust-status').textContent='「'+e.title+'」快到期，緊急度固定依期限計算，左右調整不會生效。';}
  function drawAdjust(focusId){
    if(!adjust)return;
    const plot=$('matrix-adjust-plot');plot.replaceChildren();watermarks(plot);
    const items=adjustItems(),now=Date.now(),width=plot.clientWidth||600,narrow=width<480,opts={capacity:capacity(),exact:true,compact:false,minHalf:narrow?230:230,maxLabel:narrow?Math.round(width*0.29):undefined};adjust.width=width;plot.classList.toggle('is-narrow',narrow);
    const prio=new Map(items.map(e=>[e.id,core.priority(e,now,opts.capacity)]));
    const labelText=e=>{const p=prio.get(e.id);return '重 '+Math.round(p.importance)+'・急 '+Math.round(p.urgency)+(p.manualUrgency?'＊':'');};
    const labelled=narrow?items:items.map(e=>({...e,title:e.title+'　'+labelText(e)}));
    const announce=(e,text)=>{if(narrow)$('matrix-adjust-status').textContent='「'+e.title+'」'+text;};
    // Fan out labels on the same spot (never merge here, so each one stays draggable).
    const view=core.matrixView(labelled,width,now,opts,id=>{const p=prio.get(id);return p.importance*1000+p.urgency;},{merge:false}),size=view.size,stacked=view.entries;adjust.size=size;plot.style.height=size.height+'px';plot.style.setProperty('--split',size.split+'px');
    const positions=new Map(stacked.map(p=>[p.ids[0],p])),order=new Map(stacked.map((p,i)=>[p.ids[0],i]));items.sort((a,b)=>order.get(a.id)-order.get(b.id));
    for(const e of items){
      const p=prio.get(e.id),dot=el('button',undefined,'bt-dot matrix-adjust-dot'),pos=positions.get(e.id),value=el('span',labelText(e),'matrix-adjust-value');dot.type='button';dot.dataset.id=e.id;
      dot.append(el('span',e.title,'matrix-adjust-title'),value);dot.classList.toggle('is-changed',!samePosition(adjust.saved.get(e.id),adjust.draft.get(e.id)));
      Object.assign(dot.style,{left:pos.x+'px',top:pos.y+'px',width:pos.w+'px'});
      dot.setAttribute('aria-label',e.title+'，重要程度 '+Math.round(p.importance)+'，緊急度 '+Math.round(p.urgency)+(p.manualUrgency?'（手動）':'（自動）')+'。上下鍵調整重要程度，左右鍵調整緊急度。');
      dot.addEventListener('focus',()=>announce(e,labelText(e)));
      dot.addEventListener('keydown',k=>{
        const small=k.shiftKey?1:5,d=adjust.draft.get(e.id),cur=prio.get(e.id);
        const vertical={ArrowUp:small,ArrowDown:-small,PageUp:20,PageDown:-20}[k.key],horizontal={ArrowRight:small,ArrowLeft:-small}[k.key];
        if(vertical!==undefined){k.preventDefault();setDraft(e.id,{importance:clamp(d.importance+vertical)});}
        else if(horizontal!==undefined){k.preventDefault();setDraft(e.id,{urgency:clamp(Math.round(cur.urgency)+horizontal)});}
        else if(k.key==='Home'||k.key==='End'){k.preventDefault();setDraft(e.id,{importance:k.key==='Home'?100:0});}
      });
      dot.addEventListener('pointerdown',ev=>{if(ev.button!==0&&ev.pointerType==='mouse')return;ev.preventDefault();dot.focus();dot.setPointerCapture(ev.pointerId);const r=dot.getBoundingClientRect();adjust.drag={id:e.id,dx:ev.clientX-r.left,dy:ev.clientY-r.top,startX:ev.clientX,startY:ev.clientY,importance:null,urgency:null};dot.classList.add('is-dragging');});
      dot.addEventListener('pointermove',ev=>{const d=adjust?.drag;if(!d||d.id!==e.id)return;const box=plot.getBoundingClientRect(),w=pos.w,live=plot.clientWidth||adjust.width;
        const x=Math.max(0,Math.min(live-w,ev.clientX-box.left-d.dx)),y=Math.max(0,Math.min(adjust.size.height-34,ev.clientY-box.top-d.dy));dot.style.left=x+'px';dot.style.top=y+'px';
        if(Math.abs(ev.clientY-d.startY)>3)d.importance=core.matrixImportanceAt(y,adjust.size.height,adjust.size.split);
        if(Math.abs(ev.clientX-d.startX)>3)d.urgency=core.matrixUrgencyAt(x,live,w);
        const cur=prio.get(e.id);value.textContent='重 '+(d.importance??Math.round(cur.importance))+'・急 '+(d.urgency??Math.round(cur.urgency))+(d.urgency!==null||cur.manualUrgency?'＊':'');announce(e,value.textContent);});
      const finish=commit=>{const d=adjust?.drag;if(!d||d.id!==e.id)return;adjust.drag=null;const patch={};if(commit&&d.importance!==null)patch.importance=d.importance;if(commit&&d.urgency!==null)patch.urgency=d.urgency;if(Object.keys(patch).length)setDraft(e.id,patch);else drawAdjust(e.id);};
      dot.addEventListener('pointerup',()=>finish(true));dot.addEventListener('pointercancel',()=>finish(false));
      plot.append(dot);
    }
    const changed=adjustChanged().length;$('matrix-adjust-save').disabled=!changed;$('matrix-adjust-reset').disabled=!changed;
    $('matrix-adjust-status').textContent=(changed?'已調整 '+changed+' 筆，按「儲存」才會記錄。':'尚未調整。')+'（＊＝手動緊急度）';
    if(focusId)plot.querySelector('[data-id="'+CSS.escape(focusId)+'"]')?.focus();
  }
  if(window.ResizeObserver)new ResizeObserver(()=>{if(adjust&&!adjust.drag&&$('matrix-adjust-plot').clientWidth!==adjust.width)drawAdjust();}).observe($('matrix-adjust-plot'));
  $('matrix-adjust-open').onclick=openMatrixAdjust;
  $('matrix-adjust-reset').onclick=()=>{adjust.draft=new Map([...adjust.saved].map(([id,v])=>[id,{...v}]));drawAdjust();};
  $('matrix-adjust-suggest').onclick=()=>{for(const e of core.matrix(state))if(adjust.draft.has(e.id))adjust.draft.set(e.id,{importance:Number.isFinite(e.gradeWeight)?core.gradeWeightImportance(e.gradeWeight):core.DEFAULT_IMPORTANCE[e.type]??50,urgency:null});drawAdjust();};
  $('matrix-adjust-save').onclick=()=>{
    const changed=adjustChanged(),before=JSON.stringify(state);if(!changed.length)return;
    if(update(next=>{for(const [id,v] of changed){const r=next.events.find(x=>x.id===id);if(!r)continue;r.importance=v.importance;if(v.urgency===null)delete r.urgencyOverride;else r.urgencyOverride=v.urgency;r.updatedAt=Math.max(Date.now(),(r.updatedAt||0)+1);}})){$('matrix-adjust-dialog').close();offerUndo('已儲存 '+changed.length+' 筆優先順序調整。',before);}
    else $('matrix-adjust-status').textContent=$('planner-status').textContent;
  };
  for(const id of ['matrix-adjust-close','matrix-adjust-cancel'])$(id).onclick=()=>$('matrix-adjust-dialog').close();
  $('matrix-adjust-dialog').addEventListener('close',()=>{adjust=null;$('matrix-adjust-plot').replaceChildren();});
  if(window.ResizeObserver)new ResizeObserver(()=>{const w=$('priority-plot').clientWidth;if(w&&w!==matrixWidth)drawMatrix();}).observe($('priority-plot'));
  // 剩餘時間的短標籤（四象限用）：逾期、今晚／明晚、N 天。
  function shortDue(at){const t=Date.parse(at),n=Date.now();if(!Number.isFinite(t))return null;if(t<n)return {text:'逾期',warn:true};const d=new Date(t),today=core.dateKey(new Date(n)),key=core.dateKey(d),evening=d.getHours()>=18;if(key===today)return {text:evening?'今晚':'今天',warn:true};if(key===core.addDays(today,1))return {text:evening?'明晚':'明天',warn:true};return {text:Math.round((core.day(key)-core.day(today))/86400000)+' 天',warn:false};}
  const rulerKind=type=>type==='class'?'class':['exam','meeting'].includes(type)?'warn':['assignment','report'].includes(type)?'task':['rest','flex'].includes(type)?'subtle':'accent';
  const courseMap=()=>Object.fromEntries(window.BlanktimeLearningCore.catalog(state,window.BlanktimeData.library().courses).map(c=>[c.courseId,c]));
  // 一天時間尺＋「下一個」＋留白統計；只讀資料，不改排程。
  function drawToday(){
    const courses=courseMap(),rows=core.fullForDay(state,daily,courses),now=new Date(),today=core.dateKey(now),minute=now.getHours()*60+now.getMinutes(),isToday=daily===today;
    const timed=rows.filter(e=>e.start&&e.end&&!e.deadlineOnly&&e.type!=='holiday').map(e=>{const s=core.minutes(e.start);return {e,s,t:core.dayEnd(s,e.end)};}).filter(x=>x.t>x.s).sort((a,b)=>a.s-b.s);
    let from=480,to=1440;for(const x of timed){from=Math.min(from,Math.floor(x.s/120)*120);to=Math.max(to,Math.ceil(x.t/120)*120);}
    const busy=[];for(const x of timed){const last=busy[busy.length-1];if(last&&x.s<=last[1])last[1]=Math.max(last[1],x.t);else busy.push([x.s,x.t]);}
    const gaps=[];let cursor=from;for(const [a,b] of busy){if(a>cursor)gaps.push([cursor,a]);cursor=Math.max(cursor,b);}if(cursor<to)gaps.push([cursor,to]);
    const free=gaps.reduce((n,[a,b])=>n+b-a,0);$('today-stat-blank').textContent=(free%60?(free/60).toFixed(1):free/60)+'h';$('today-stat-blank-label').textContent=isToday?'今天留白':'當天留白';
    const host=$('today-ruler'),span=to-from,pct=m=>((m-from)/span*100).toFixed(3)+'%';host.hidden=false;
    const band=el('div',undefined,'day-ruler-band');band.setAttribute('aria-hidden','true');
    for(const x of timed){const past=isToday&&x.t<=minute,b=el('div',undefined,'day-ruler-block is-'+rulerKind(x.e.type)+(past?' is-past':''));Object.assign(b.style,{left:pct(x.s),width:((x.t-x.s)/span*100).toFixed(3)+'%'});b.title=x.e.start+'–'+x.e.end+' '+x.e.title;b.append(el('span',x.e.title));band.append(b);}
    const widest=gaps.filter(([a,b])=>b-a>=120&&!(timed.length&&(a===from||b===to))).sort((p,q)=>(q[1]-q[0])-(p[1]-p[0]))[0];
    if(widest){const g=el('div',undefined,'day-ruler-gap');Object.assign(g.style,{left:pct(widest[0]),width:((widest[1]-widest[0])/span*100).toFixed(3)+'%'});g.title='留白 '+duration(widest[1]-widest[0]);g.append(el('span',g.title,'day-ruler-gap-full'),el('span','留白','day-ruler-gap-short'));band.append(g);}
    if(isToday&&minute>=from&&minute<=to){const n=el('div',undefined,'day-ruler-now');n.style.left=pct(minute);band.append(n);}
    const ticks=el('div',undefined,'day-ruler-ticks');ticks.setAttribute('aria-hidden','true');for(let m=from,i=0;m<=to;m+=120,i++){const h=Math.floor(m/60),t=el('span',String(h>24?h-24:h).padStart(2,'0'),i%2?'is-odd':'');t.style.left=pct(m);ticks.append(t);}
    host.replaceChildren(band,ticks);
    drawNext(courses,today,minute);
  }
  let nextKey='';
  function drawNext(courses,today,minute){
    const rows=core.fullForDay(state,today,courses).filter(e=>e.start&&e.end&&!e.deadlineOnly&&!e.completed&&!['holiday','rest','flex'].includes(e.type));
    const current=rows.find(e=>{const s=core.minutes(e.start);return s<=minute&&core.dayEnd(s,e.end)>minute;}),next=current||rows.filter(e=>core.minutes(e.start)>minute).sort((a,b)=>core.minutes(a.start)-core.minutes(b.start))[0];
    const body=$('today-next-body'),when=$('today-next-when');
    if(!next){when.textContent='';if(nextKey!=='none'){nextKey='none';body.replaceChildren(el('p','今天接下來沒有安排。','bt-muted today-next-empty'));}return;}
    const wait=core.minutes(next.start)-minute;when.textContent=current?'進行中':wait>=60?Math.floor(wait/60)+' 小時'+(wait%60?' '+wait%60+' 分':'')+'後':wait+' 分鐘後';
    const key=JSON.stringify([next.id,next.start,next.end,next.title,next.type,next.courseId,next.room,next.note,canComplete(next),state.events.some(x=>x.id===next.id),courses[next.courseId]?.title]);if(key===nextKey)return;nextKey=key;
    const time=el('div',undefined,'today-next-time');time.append(next.start,el('span','–'+next.end));
    const title=mathText(el('h4',undefined,'today-next-title'),next.title),course=next.courseId&&courses[next.courseId]?.title;
    const sub=el('p',[labels[next.type],course&&course!==next.title?course:'',next.room||next.note||''].filter(Boolean).join('，'),'today-next-sub');
    const actions=el('div',undefined,'today-next-actions');
    if(next.type!=='class'){const start=button('開始專注',()=>{if(next.courseId)window.BlanktimeFocus?.enter(next.courseId);document.querySelector('[data-page="focus"]').click();const timer=$('pomodoro-frame').contentWindow?.BlanktimePomodoro;if(timer&&timer.snapshot()?.status!=='running')timer.toggle();});start.className='bt-primary';actions.append(start);}
    if(canComplete(next))actions.append(button('完成',()=>markDone(next)));
    if(next.type==='study'&&state.events.some(x=>x.id===next.id)){const move=button('移到下一個空檔',()=>moveStudy(next.id));move.className='bt-text-button';actions.append(move);}
    const open=button('詳細內容',()=>next.type==='class'?window.BlanktimeCourses.openEvent(next):showEventDetails(next.id));open.className='bt-text-button';actions.append(open);
    body.replaceChildren(time,title,sub,actions);typesetMath(body);
  }
  function render(){
    paintPlanUndo();
    const badges=(id,date)=>{const host=$(id),marks=window.BlanktimeInsightsCore.calendarLabels(state,date);host.replaceChildren(...marks.map(m=>el('span',m.title,'date-badge '+(m.source==='academic'?'is-academic':'is-holiday'))));host.hidden=!marks.length;};badges('today-date-badges',daily);badges('selected-date-badges',selected);window.BlanktimeHolidays?.sync(Number(month.slice(0,4)));
    const today=core.dateKey(new Date());const unfinished=core.unfinished(state);$('unfinished-bar').hidden=!unfinished.length;mathText($('unfinished-text'),unfinished.length?'尚未完成：'+[...new Set(unfinished.map(e=>e.title))].join('、'):'');$('daily-date').value=daily;$('daily-title').textContent=daily===today?'今天的安排':'每日安排';$('day-today').hidden=daily===today;{const d=core.day(daily);$('today-date').textContent=(d.getMonth()+1)+' 月 '+d.getDate()+' 日 星期'+'日一二三四五六'[d.getDay()];$('today-year').textContent=d.getFullYear()+' 年';}agenda($('today-agenda'),daily);drawToday();
    $('upcoming').replaceChildren();const due=state.events.filter(e=>!e.completed&&e.source==='user'&&['task','assignment','report','exam','meeting'].includes(e.type)).map(e=>({title:e.title,at:core.eventDeadline(e),event:e}));
    for(const pkg of Object.values(Object.fromEntries(window.BlanktimeLearningCore.catalog(state,window.BlanktimeData.library().courses).map(c=>[c.courseId,c])))){const d=core.courseDeadline(state,pkg.courseId),at=d.at;if(at&&!d.event)due.push({title:pkg.title+'・考試／複習',at,courseId:pkg.courseId});}
    due.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
    if(!due.length)$('upcoming').append(el('li','沒有待提醒的期限。'));
    for(const item of due.slice(0,12)){const li=el('li');li.append(item.event?button(item.title,()=>showEventDetails(item.event.id)):button(item.title,()=>editDeadline(item.courseId)),el('span',new Date(item.at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})+'・'+deadlineLabel(item.at)));$('upcoming').append(li);}
    drawMatrix();
    $('calendar-month').textContent=month.replace('-',' 年 ')+' 月';const grid=$('month-grid');grid.replaceChildren();
    for(const name of ['日','一','二','三','四','五','六'])grid.append(el('span',name));
    const first=core.day(month+'-01'),offset=first.getDay(),start=core.addDays(month+'-01',-offset);
    for(let index=0;index<42;index++){const date=core.addDays(start,index),rows=core.calendarForDay(state,date,Object.fromEntries(window.BlanktimeLearningCore.catalog(state,window.BlanktimeData.library().courses).map(c=>[c.courseId,c]))),holidays=window.BlanktimeInsightsCore.calendarLabels(state,date),cell=button('',()=>{selected=date;weekCursor=date;render();});cell.className='calendar-cell';cell.setAttribute('aria-label',date+'，'+rows.length+' 個重要事項');cell.classList.toggle('outside-month',!date.startsWith(month));cell.classList.toggle('selected-day',date===selected);cell.classList.toggle('is-today',date===today);if(date===today)cell.setAttribute('aria-current','date');cell.classList.toggle('weekend',[0,6].includes(core.day(date).getDay()));cell.append(el('b',String(core.day(date).getDate())));for(const h of holidays)cell.append(el('small',h.title,'calendar-cell-item '+(h.source==='academic'?'calendar-academic':'calendar-holiday')));for(const row of rows.slice(0,3))cell.append(el('small',(row.completed?'✓ ':'')+(row.deadlineOnly?'截止：':'')+row.title+(core.status(row)==='未完成'?'・未完成':''),'calendar-cell-item'+(row.type==='exam'?' is-exam':['assignment','report'].includes(row.type)?' is-task':'')+(row.completed?' calendar-event-completed':'')));if(rows.length>3)cell.append(el('small',`另 ${rows.length-3} 項`,'calendar-cell-item'));const total=holidays.length+rows.length;if(total){const compact=el('span',undefined,'calendar-cell-compact'),kinds=[...new Set([...(holidays.length?['is-holiday']:[]),...rows.map(r=>r.type==='exam'?'is-exam-due':['assignment','report'].includes(r.type)?'is-task-due':'is-general')])];compact.setAttribute('aria-hidden','true');for(const kind of ['is-holiday','is-exam-due','is-task-due','is-general'].filter(k=>kinds.includes(k)))compact.append(el('i',undefined,'calendar-dot '+kind));if(total>1)compact.append(el('span',String(total),'calendar-count'));cell.append(compact);}grid.append(cell);}
    $('selected-date').textContent=selected;$('detail-important').setAttribute('aria-pressed',String(!detailFull));$('detail-full').setAttribute('aria-pressed',String(detailFull));agenda($('selected-agenda'),selected,!detailFull);
    const weekStart=core.weekStart(weekCursor);{const a=core.day(weekStart),b=core.day(core.addDays(weekStart,6)),md=d=>(d.getMonth()+1)+' 月 '+d.getDate()+' 日';$('week-title').textContent=md(a)+' – '+(a.getMonth()===b.getMonth()?b.getDate()+' 日':md(b));$('week-title').title=weekStart+'～'+core.addDays(weekStart,6);}
    window.BlanktimeCourses?.render();window.BlanktimeInsights?.render();
  }
  function syncCalendarCheckbox(form){
    const checkbox=form.elements.includeCalendar,required=core.ALWAYS_CALENDAR.includes(form.elements.type.value);
    if(required)checkbox.checked=true;
    checkbox.disabled=required;
    $('include-calendar-label').textContent=required?'顯示在重要事項行事曆（考試／作業／報告固定顯示）':'顯示在重要事項行事曆';
  }
  const DUE_TYPES=['assignment','report'];
  // Each category puts the fields people actually fill first; the rest wait in 更多設定.
  function syncEventFields(form){
    const v=form.elements,type=v.type.value,due=DUE_TYPES.includes(type),field=id=>$(id);
    const label=(id,text)=>{$(id).textContent=text;};
    const title=v.title.closest('label'),kind=v.type.closest('label'),importance=v.importance.closest('label'),estimate=v.estimate.closest('label'),gradeWeight=v.gradeWeight.closest('label');
    const [course,date,start,end,deadline,note]=['event-course-field','event-date-field','event-start-field','event-end-field','event-deadline-field','event-note-field'].map(field);
    let basic,advanced,summary;
    if(due){
      basic=[course,deadline];advanced=[date,start,end,note];summary='更多設定（預留執行時段、備註、重要程度…）';
      label('event-deadline-label','截止時間');label('event-date-label','預計執行日期（預設為截止日）');label('event-start-label','預留開始時間（選填）');label('event-end-label','預留結束時間（選填）');
      if(!v.id.value&&!v.deadline.value){v.deadline.value=(v.date.value||selected)+'T23:59';form.dataset.autoDeadline=v.deadline.value;}
    }else{
      basic=type==='exam'?[course,date,start,end]:[date,start,end];
      advanced=type==='exam'?[note,deadline]:[course,note,deadline];
      summary=type==='exam'?'更多設定（備註、提醒時間、重要程度…）':'更多設定（所屬課程、備註、截止時間、重要程度…）';
      label('event-deadline-label','截止／提醒時間（選填）');label('event-date-label',type==='exam'?'考試日期':'日期');label('event-start-label','開始時間（選填）');label('event-end-label','結束時間（選填）');
      if(form.dataset.autoDeadline&&v.deadline.value===form.dataset.autoDeadline)v.deadline.value='';
      delete form.dataset.autoDeadline;
    }
    v.date.required=!due;
    $('event-basic-fields').append(title,kind,...basic);
    $('event-advanced-fields').append(...advanced,importance,gradeWeight,estimate);
    $('event-more-summary').textContent=summary;
  }
  // Unsaved new-event draft, scoped per account by BlanktimeStore; restored only for a blank 新增事項.
  const DRAFT_KEY='blanktime:event-draft:v1',DRAFT_TEXT=['title','type','courseId','date','start','end','deadline','note','importance','gradeWeight','estimate'],DRAFT_CHECK=['includeCalendar','includeMatrix'];
  function readDraft(){try{const d=JSON.parse(store.getItem(DRAFT_KEY)||'null');return d&&typeof d==='object'&&(String(d.title||'').trim()||String(d.note||'').trim())?d:null;}catch{return null;}}
  function clearDraft(){try{store.removeItem(DRAFT_KEY);}catch{}}
  function writeDraft(form){
    const v=form.elements;if(v.id.value||!$('event-dialog').open)return;
    if(!v.title.value.trim()&&!v.note.value.trim()){clearDraft();return;}
    const draft={};for(const key of DRAFT_TEXT)draft[key]=v[key].value;for(const key of DRAFT_CHECK)draft[key]=v[key].checked;
    try{store.setItem(DRAFT_KEY,JSON.stringify(draft));}catch{}
  }
  function restoreDraft(form,draft){
    const v=form.elements;
    if([...v.type.options].some(o=>o.value===draft.type))v.type.value=draft.type;
    if(draft.courseId&&![...v.courseId.options].some(o=>o.value===draft.courseId)){const option=el('option','已刪除課程（保留連結）');option.value=draft.courseId;v.courseId.append(option);}
    for(const key of DRAFT_TEXT)if(key!=='type'&&typeof draft[key]==='string')v[key].value=draft[key];
    $('importance-value').value=v.importance.value;
    for(const key of DRAFT_CHECK)if(typeof draft[key]==='boolean')v[key].checked=draft[key];
    syncEventFields(form);
    $('event-more-settings').open=Boolean(v.note.value.trim()||DUE_TYPES.includes(v.type.value)&&(v.start.value||v.end.value)||!DUE_TYPES.includes(v.type.value)&&v.deadline.value);
    $('event-draft-banner').hidden=false;
  }
  function openEvent(event){const form=$('event-form');form.reset();$('event-draft-banner').hidden=true;for(const option of form.elements.type.options){option.hidden=false;option.disabled=false;}form.elements.id.value=event?.id||'';form.elements.title.value=event?.title||'';form.elements.type.value=event?.type||'task';const linked=form.elements.courseId;linked.replaceChildren();const empty=el('option','不連結課程');empty.value='';linked.append(empty);for(const pkg of Object.values(Object.fromEntries(window.BlanktimeLearningCore.catalog(state,window.BlanktimeData.library().courses).map(c=>[c.courseId,c])))){const option=el('option',pkg.title);option.value=pkg.courseId;linked.append(option);}if(event?.courseId&&!Object.fromEntries(window.BlanktimeLearningCore.catalog(state,window.BlanktimeData.library().courses).map(c=>[c.courseId,c]))[event.courseId]){const option=el('option','已刪除課程（保留連結）');option.value=event.courseId;linked.append(option);}linked.value=event?.courseId||'';form.elements.note.value=event?.note||'';form.elements.date.value=event?.date||selected;form.elements.start.value=event?.start||'';form.elements.end.value=event?.end||'';form.elements.importance.value=event?.importance??core.DEFAULT_IMPORTANCE[form.elements.type.value]??50;$('importance-value').value=form.elements.importance.value;form.elements.gradeWeight.value=event?.gradeWeight??'';form.elements.estimate.value=event?.estimate??60;const visibility=core.eventVisibility(event);form.elements.includeMatrix.checked=visibility.includeMatrix;form.elements.includeCalendar.checked=visibility.includeCalendar;syncCalendarCheckbox(form);
    if(event?.deadline){const d=new Date(event.deadline);form.elements.deadline.value=core.dateKey(d)+'T'+core.time(d.getHours()*60+d.getMinutes());}
    delete form.dataset.autoDeadline;syncEventFields(form);
    const standardDue=event?.date&&Date.parse(core.eventDeadline({...event,deadline:null}));
    const customDue=event?.deadline&&Date.parse(event.deadline)!==standardDue;
    const due=DUE_TYPES.includes(form.elements.type.value),dueDay=event?.deadline&&core.dateKey(new Date(event.deadline));
    $('event-more-settings').open=due?Boolean(form.elements.start.value||form.elements.end.value||event?.id&&(event.note?.trim()||dueDay&&event.date&&dueDay!==event.date||event.includeMatrix===false||event.includeCalendar===false)):Boolean(event?.id&&(event.note?.trim()||customDue||event.courseId&&!core.ALWAYS_CALENDAR.includes(event.type)||event.includeMatrix===false||event.includeCalendar===false));
    if(event===undefined){const draft=readDraft();if(draft)restoreDraft(form,draft);}
    $('event-error').textContent='';if(!$('event-dialog').open)$('event-dialog').showModal();}
  function editCourseEvent(id){openEvent({courseId:id,type:'exam',importance:core.DEFAULT_IMPORTANCE.exam,source:'user',includeCalendar:true,includeMatrix:true});for(const option of $('event-form').elements.type.options){option.hidden=!['exam','assignment','report'].includes(option.value);option.disabled=option.hidden;}}
  const eventMore=$('event-more-settings');
  $('event-form').addEventListener('input',e=>writeDraft(e.currentTarget));$('event-form').addEventListener('change',e=>writeDraft(e.currentTarget));
  $('event-draft-clear').onclick=()=>{clearDraft();openEvent();$('event-form').elements.title.focus();};
  $('event-form').addEventListener('invalid',event=>{
    if(eventMore.contains(event.target))eventMore.open=true;
  },true);
  $('event-form').elements.deadline.addEventListener('input',e=>{const f=$('event-form'),v=f.elements;delete f.dataset.autoDeadline;if(DUE_TYPES.includes(v.type.value)&&e.target.value&&!v.start.value&&!v.end.value)v.date.value=e.target.value.slice(0,10);});
  $('event-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget,v=f.elements;try{if(DUE_TYPES.includes(v.type.value)&&!v.date.value&&v.deadline.value)v.date.value=v.deadline.value.slice(0,10);const row={id:v.id.value||crypto.randomUUID(),title:v.title.value.trim(),type:v.type.value,date:v.date.value,start:v.start.value||null,end:v.end.value||null,deadline:v.deadline.value?new Date(v.deadline.value).toISOString():null,importance:Number(v.importance.value),estimate:Number(v.estimate.value),...(v.gradeWeight.value===''?{}:{gradeWeight:Number(v.gradeWeight.value)}),source:'user',courseId:v.courseId.value,note:v.note.value.trim(),includeMatrix:v.includeMatrix.checked,includeCalendar:core.ALWAYS_CALENDAR.includes(v.type.value)||v.includeCalendar.checked,completed:false,updatedAt:Date.now()};const old=state.events.find(x=>x.id===row.id);if(old){for(const key of ['rescheduledFrom','code','professor','room','linkedCourseId','urgencyOverride'])if(old[key]!==undefined)row[key]=old[key];}if(old)Object.assign(row,{source:old.source,completed:old.completed,taskId:old.taskId,conceptId:old.conceptId,manualIncomplete:old.manualIncomplete});if(old?.conceptIds!==undefined)row.conceptIds=old.conceptIds;if((['assignment','report'].includes(row.type)||row.type==='exam'&&row.start)&&!row.deadline)row.deadline=new Date(core.eventDeadline(row)).toISOString();const next=JSON.parse(JSON.stringify(state));next.events=next.events.filter(x=>x.id!==row.id).concat(row);save(core.autoCompletePastExams(next).state);if(!v.id.value)clearDraft();$('event-dialog').close();}catch(error){if(/預估工時|重要程度|截止時間|備註|重要行事曆/.test(error.message)||error instanceof RangeError||/起訖時間|開始|結束|日期/.test(error.message)&&[v.date,v.start,v.end].some(input=>eventMore.contains(input)))eventMore.open=true;$('event-error').textContent=error.message;}};
  $('event-form').elements.type.onchange=e=>{const type=e.target.value;const weight=$('event-form').elements.gradeWeight.value;$('event-form').elements.importance.value=weight!==''?core.gradeWeightImportance(Number(weight)):core.DEFAULT_IMPORTANCE[type]??0;$('importance-value').value=$('event-form').elements.importance.value;const form=$('event-form'),options=form.elements,visible=core.eventVisibility({type});options.includeCalendar.checked=visible.includeCalendar;syncCalendarCheckbox(form);syncEventFields(form);if(DUE_TYPES.includes(type)&&(options.start.value||options.end.value))eventMore.open=true;if(!options.id.value)options.includeMatrix.checked=visible.includeMatrix;};
  function openCourse(course){const f=$('course-form');f.reset();f.elements.id.value=course?.id||'';f.elements.title.value=course?.title||'';f.elements.code.value=core.normalizeCourseCode(course?.code||'');f.elements.professor.value=course?.professor||'';f.elements.room.value=course?.room||'';const linked=f.elements.linkedCourseId;linked.replaceChildren();const empty=el('option','不連結教材');empty.value='';linked.append(empty);for(const p of Object.values(window.BlanktimeData.library().courses)){const o=el('option',p.title);o.value=p.courseId;linked.append(o);}linked.value=course?.linkedCourseId||'';f.elements.weekday.value=course?.weekday??1;f.elements.start.value=course?.start||'09:00';f.elements.end.value=course?.end||'12:00';f.elements.from.value=course?.from||core.dateKey(new Date());f.elements.to.value=course?.to||core.addDays(core.dateKey(new Date()),120);f.elements.exceptions.value=course?.exceptions?.join(', ')||'';f.elements.skipHolidays.checked=course?.skipHolidays??true;$('course-error').textContent='';$('course-dialog').showModal();}
  $('course-form').onsubmit=e=>{e.preventDefault();const v=e.currentTarget.elements;try{const row={id:v.id.value||crypto.randomUUID(),title:v.title.value.trim(),code:core.normalizeCourseCode(v.code.value),professor:v.professor.value.trim(),room:v.room.value.trim(),linkedCourseId:v.linkedCourseId.value,weekday:Number(v.weekday.value),start:v.start.value,end:v.end.value,from:v.from.value,to:v.to.value,exceptions:v.exceptions.value.split(/[，,\s]+/).filter(Boolean),skipHolidays:v.skipHolidays.checked,updatedAt:Date.now()};const next=JSON.parse(JSON.stringify(state));next.courses=next.courses.filter(x=>x.id!==row.id).concat(row);save(next);$('course-dialog').close();}catch(error){$('course-error').textContent=error.message;}};
  $('new-event').onclick=()=>openEvent();$('today-new-event').onclick=()=>{const old=selected;selected=daily;openEvent();selected=old;};$('new-course').onclick=()=>openCourse();
  for(const name of ['event','course'])$(name+'-close').onclick=()=>$(name+'-dialog').close();
  $('month-prev').onclick=()=>{const d=core.day(month+'-01');d.setMonth(d.getMonth()-1);month=core.dateKey(d).slice(0,7);render();};$('month-next').onclick=()=>{const d=core.day(month+'-01');d.setMonth(d.getMonth()+1);month=core.dateKey(d).slice(0,7);render();};$('month-today').onclick=()=>{selected=core.dateKey(new Date());month=selected.slice(0,7);render();};
  const toolsToggle=$('calendar-tools-toggle'),toolsMenu=$('calendar-tools-menu');
  function showCalendarTools(open,restore=false){
    toolsMenu.hidden=!open;
    toolsToggle.setAttribute('aria-expanded',String(open));
    if(restore)toolsToggle.focus();
  }
  toolsToggle.onclick=()=>showCalendarTools(toolsMenu.hidden);
  toolsMenu.addEventListener('click',event=>{
    if(event.target.closest('button'))showCalendarTools(false,!document.querySelector('dialog[open]'));
  });
  document.addEventListener('click',event=>{
    if(!toolsMenu.hidden&&!toolsMenu.contains(event.target)&&!toolsToggle.contains(event.target))showCalendarTools(false);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!toolsMenu.hidden&&!document.querySelector('dialog[open]')){
      event.preventDefault();showCalendarTools(false,true);
    }
  });
  window.addEventListener('blanktime:page',()=>showCalendarTools(false));
  document.querySelector('[data-view="week"]').addEventListener('click',()=>showCalendarTools(false));
  const scheduleImport=window.BlanktimeScheduleImport;
  const skillUrl=new URL('skills/blanktime-course-schedule/SKILL.md',location.href).href;
  const maxImportBytes=5*1024*1024;
  const importDialog=$('planner-import-dialog'), importInput=$('planner-import-text'), importMode=$('planner-import-mode');
  const importHost=$('planner-import-preview'), importButton=$('planner-import-confirm'), fixButton=$('planner-import-fix');
  let imported=null,importBase=null,importOwner=null,importError='',scheduleRead=0,confirmingSchedule=false;
  function schedulePrompt(mode=$('planner-prompt-mode').value) {
    return scheduleImport.buildSchedulePrompt({mode,school:$('planner-prompt-school').value,
      semester:$('planner-prompt-semester').value,timeStyle:$('planner-prompt-time').value,
      existingCourses:state.courses,skillUrl});
  }
  async function copyScheduleText(message,note) {
    const area=$('planner-prompt-preview'),status=$('planner-prompt-status');
    area.value=message;
    try{await navigator.clipboard.writeText(message);status.textContent=note;}
    catch{$('planner-prompt-details').open=true;area.focus();area.select();status.textContent='剪貼簿無法使用，請手動複製已選取的文字。';}
  }
  function resetSchedulePreview() {
    imported=null;importError='';importButton.hidden=true;fixButton.hidden=true;importHost.replaceChildren();
  }
  function replacementWarning(result) {
    if(importMode.value!=='replace'||!state.courses.length)return;
    const warning=el('div',undefined,'material-replace-warning');
    warning.append(el('strong','取代本學期固定課表'),el('p','個人考試、作業、讀書排程與教材包都會保留。'));
    const list=el('ul',undefined,'schedule-import-preview-list');
    const removed=new Set(result?.removedCourses.map(c=>c.id)||[]);
    for(const row of state.courses)list.append(el('li',core.courseSummary(row)+(result?(removed.has(row.id)?'（移除）':'（更新）'):'')));
    warning.append(list);importHost.append(warning);
  }
  function showImportError(message,canFix=false) {
    resetSchedulePreview();replacementWarning();
    importError=message;importHost.append(el('p','尚未匯入：'+message));fixButton.hidden=!canFix;
  }
  function eventImportLabel(row) {
    return row.date+'｜'+(row.start?row.start+'–'+row.end:'全天／僅截止')+'｜'+row.title+'｜'+(labels[row.type]||row.type);
  }
  function checkSchedule() {
    resetSchedulePreview();
    try{
      if(new Blob([importInput.value]).size>maxImportBytes)throw Error('課表 JSON 超過 5 MB，請分批匯入。');
      const raw=scheduleImport.extractScheduleJson(importInput.value);
      imported=scheduleImport.prepareScheduleImport(state,raw,importMode.value);
      importBase=JSON.stringify(state);importOwner=store.owner;
      replacementWarning(imported);
      const {addedCourses,updatedCourses,removedCourses,addedEvents,updatedEvents,preservedLinks}=imported.summary;
      importHost.append(el('p','固定上課時段：新增 '+addedCourses+'、更新 '+updatedCourses+'、移除 '+removedCourses+'。事項：新增 '+addedEvents+'、更新 '+updatedEvents+'。沿用既有教材連結 '+preservedLinks+' 筆。'));
      const list=el('ul',undefined,'planner-import-courses schedule-import-preview-list');
      for(const row of imported.courses)list.append(el('li',core.courseSummary(row)));
      const eventList=el('ul',undefined,'planner-import-events schedule-import-preview-list');
      for(const row of imported.events)eventList.append(el('li',eventImportLabel(row)));
      importHost.append(list,eventList);importButton.hidden=false;
    }catch(error){showImportError(error.message,true);}
  }
  function fileDrop(zone,input,extensions,onText,onError,onBegin) {
    async function loadFile(file) {
      if(!file)return;
      const complete=onBegin();
      try{
        const ext=file.name.split('.').pop().toLowerCase();
        if(!extensions.includes(ext))throw Error('請選擇 '+extensions.map(x=>'.'+x).join(' 或 ')+' 檔。');
        if(file.size>maxImportBytes)throw Error('檔案超過 5 MB，請分批匯入。');
        const text=await file.text();
        if(complete())onText(text);
      }catch(error){if(complete())onError(error.message);}
    }
    input.onchange=()=>{void loadFile(input.files[0]);input.value='';};
    zone.ondragover=e=>{e.preventDefault();zone.classList.add('is-dragging');};
    zone.ondragleave=e=>{if(!zone.contains(e.relatedTarget))zone.classList.remove('is-dragging');};
    zone.ondrop=e=>{e.preventDefault();zone.classList.remove('is-dragging');void loadFile(e.dataTransfer?.files[0]);};
  }
  function acceptScheduleText(text) {
    importInput.value=text;$('planner-import-manual').open=true;checkSchedule();
  }
  function beginScheduleRead() {
    const run=++scheduleRead;resetSchedulePreview();
    return ()=>run===scheduleRead&&importDialog.open;
  }
  fileDrop($('planner-import-drop'),$('planner-import-file'),['json','txt'],acceptScheduleText,showImportError,beginScheduleRead);
  $('planner-import').onclick=()=>{
    if(importDialog.open)return;
    scheduleRead++;importInput.value='';importMode.value='append';
    $('planner-import-manual').open=false;$('planner-prompt-status').textContent='';
    $('planner-copy-current').hidden=!state.courses.length;
    $('planner-prompt-preview').value=schedulePrompt();
    resetSchedulePreview();importDialog.showModal();
  };
  $('planner-import-close').onclick=()=>importDialog.close();
  for(const id of ['planner-prompt-mode','planner-prompt-school','planner-prompt-semester','planner-prompt-time']){
    $(id).oninput=()=>{$('planner-prompt-preview').value=schedulePrompt();};
  }
  $('planner-prompt').onclick=()=>copyScheduleText(schedulePrompt(),'已複製整理指令，可貼到 AI 對話並附上課表。');
  $('planner-ncu-prompt').onclick=()=>copyScheduleText(schedulePrompt('ncu'),'已複製中大課表查詢指令。');
  $('planner-copy-current').onclick=()=>copyScheduleText(JSON.stringify(scheduleImport.scheduleDocument(state.courses)),'已複製目前固定課表 JSON。');
  fixButton.onclick=()=>copyScheduleText(scheduleImport.buildScheduleFixPrompt(importError,importInput.value),'已複製修正指令。');
  $('planner-import-paste').onclick=async()=>{
    const active=beginScheduleRead();
    try{const text=await navigator.clipboard.readText();if(active())acceptScheduleText(text);}
    catch{if(active()){$('planner-import-manual').open=true;importInput.focus();showImportError('剪貼簿無法讀取，請在文字框手動貼上。');}}
  };
  $('planner-import-check').onclick=()=>{scheduleRead++;checkSchedule();};
  importInput.oninput=()=>{scheduleRead++;resetSchedulePreview();replacementWarning();};
  importMode.onchange=()=>{if(importInput.value.trim())checkSchedule();else{resetSchedulePreview();replacementWarning();}};
  importButton.onclick=async()=>{
    if(!imported||confirmingSchedule)return;
    const pending=imported,base=importBase,owner=importOwner;
    const current=()=>pending===imported&&base===JSON.stringify(state)&&owner===store.owner&&importDialog.open;
    try{
      if(!current())throw Error('行程已改變，請重新檢查匯入');
      if(importMode.value==='replace'&&state.courses.length){
        confirmingSchedule=true;
        if(!await BlanktimeDialogs.ask('將取代目前固定課表。個人考試、作業、讀書排程及教材包會保留。',{accept:'取代固定課表',danger:true}))return;
        if(!current())throw Error('行程已改變，請重新檢查匯入');
      }
      save(pending.nextState);importDialog.close();
    }catch(error){showImportError(error.message);}
    finally{confirmingSchedule=false;}
  };

  const icsDialog=$('ics-import-dialog'),icsHost=$('ics-import-preview'),icsButton=$('ics-import-confirm');
  let icsText=null,icsPreview=null,icsRead=0;
  function checkIcs() {
    icsButton.hidden=true;icsPreview=null;icsHost.replaceChildren();
    if(icsText===null)return;
    try{
      const result=window.BlanktimeICS.prepareIcsImport(state,icsText,$('ics-import-type').value);
      icsPreview={...result,base:JSON.stringify(state),owner:store.owner};
      icsHost.append(el('p','可匯入 '+result.events.length+' 筆，略過重複 '+result.duplicates+' 筆，無法解析 '+result.invalid+' 筆。'));
      const rows=el('ul',undefined,'schedule-import-preview-list');
      for(const event of result.events)rows.append(el('li',eventImportLabel(event)));
      const warnings=el('ul',undefined,'schedule-import-preview-list');
      for(const warning of result.warnings)warnings.append(el('li',warning));
      if(rows.children.length)icsHost.append(rows);
      if(warnings.children.length)icsHost.append(warnings);
      icsButton.hidden=!result.events.length;
    }catch(error){icsHost.textContent='尚未匯入：'+error.message;}
  }
  $('calendar-ics-import').onclick=()=>{
    if(icsDialog.open)return;
    icsRead++;icsText=null;$('ics-import-type').value='meeting';checkIcs();icsDialog.showModal();
  };
  $('ics-import-close').onclick=()=>icsDialog.close();
  $('ics-import-type').onchange=checkIcs;
  fileDrop($('ics-import-drop'),$('ics-import-file'),['ics'],text=>{icsText=text;checkIcs();},
    message=>{icsHost.textContent='尚未匯入：'+message;},()=>{
      const run=++icsRead;icsText=null;checkIcs();return ()=>run===icsRead&&icsDialog.open;
    });
  icsButton.onclick=()=>{
    if(!icsPreview?.events.length)return;
    if(icsPreview.base!==JSON.stringify(state)||icsPreview.owner!==store.owner){
      checkIcs();icsHost.prepend(el('p','行程已變更，請重新核對預覽後確認。'));return;
    }
    try{
      const date=icsPreview.events[0].date;
      save(icsPreview.nextState);selected=date;month=date.slice(0,7);render();icsDialog.close();
      $('planner-status').textContent='已匯入 '+icsPreview.events.length+' 筆行事曆事項。';
    }catch(error){icsHost.textContent='尚未匯入：'+error.message;}
  };
  $('plan-from').value=core.dateKey(new Date());$('plan-from').min=core.dateKey(new Date());
  // Which chapters go into the weekly study plan; chapters start included and the person can opt out.
  const planExcluded=new Set();
  const gradeOf=(pkg,mastery,lesson)=>mastery[lesson.id]||pkg.study?.find(x=>x.chapterId===lesson.id)?.mastery||'';
  function planChapters(){
    const lib=window.BlanktimeData?.library().courses||{};
    return Object.values(lib).map(pkg=>{const done=new Set(window.BlanktimeData.progress(pkg.courseId)),mastery=JSON.parse(store.getItem('blanktime:mastery:'+pkg.courseId)||'{}');
      return {pkg,mastery,completed:[...done],chapters:pkg.lessons.map((lesson,index)=>({id:lesson.id,title:lesson.title,index,grade:gradeOf(pkg,mastery,lesson),left:lesson.concepts.filter(c=>!done.has(c.id)).length}))};});
  }
  const planKey=(courseId,chapterId)=>courseId+'|'+chapterId;
  function renderPlanScope(){
    const host=$('plan-scope-list');if(!host)return;const rows=planChapters();let picked=0;host.replaceChildren();
    for(const row of rows){
      const group=el('fieldset',undefined,'plan-scope-course');group.append(mathText(el('legend'),window.BlanktimeLearningCore.formalTitle(row.pkg,state)));
      for(const chapter of row.chapters){
        const label=el('label',undefined,'plan-scope-chapter'+(chapter.left?'':' is-done')),box=el('input');box.type='checkbox';box.disabled=!chapter.left;box.checked=!!chapter.left&&!planExcluded.has(planKey(row.pkg.courseId,chapter.id));if(box.checked)picked++;
        box.onchange=()=>{const key=planKey(row.pkg.courseId,chapter.id);if(box.checked)planExcluded.delete(key);else planExcluded.add(key);clearPreview();renderPlanScope();};
        label.append(box,mathText(el('span',undefined,'plan-scope-title'),chapter.title),el('span',chapter.grade||'未評估','plan-grade grade-tone-'+({'A+':'aplus',A:'a',B:'b',C:'c',F:'f'}[chapter.grade]||'none')),el('span',chapter.left?'剩 '+chapter.left+' 課':'已完成','plan-scope-left'));group.append(label);
      }
      host.append(group);
    }
    if(!rows.length)host.append(el('p','尚未放入教材；放入後可在這裡勾選要排入的章節。','bt-muted'));
    $('plan-scope-summary').textContent='已選 '+picked+' 章';
    // 沒勾章節時直接在按鈕旁說明結果，不讓人按了才發現是空的。
    $('plan-generate-hint').textContent=picked?'':rows.length?'尚未勾選章節：只會排入未完成的待辦。':'尚未放入教材：只會排入未完成的待辦。';
    if(document.getElementById('blanktime')?.dataset.currentPage==='study')typesetMath(host);
    paintPlanTime();
  }
  // ② 什麼時候讀：平常只顯示一句摘要，按「修改」才展開欄位。
  function paintPlanTime(){
    const text=$('plan-time-text');if(!text)return;
    const from=$('plan-from').value,start=$('plan-day-start').value,end=$('plan-day-end').value,max=Number($('plan-max').value)||0;
    const day=from?core.day(from):null,late=start&&end&&core.dayEnd(core.minutes(start),end)>=1440;
    const startLabel=day?(day.getMonth()+1)+'/'+day.getDate()+'（'+'日一二三四五六'[day.getDay()]+'）':'今天';
    const range=start+'–'+(late?'隔天 ':'')+end;
    const limit=max%60?max+' 分鐘':max/60+' 小時';
    const order=$('plan-order').selectedOptions[0]?.textContent||'';
    text.replaceChildren(el('strong',startLabel),'起到',el('strong','週六'),'，每天 ',el('strong',range),'，最多讀 ',el('strong',limit),'，',el('strong',order));
  }
  function setPlanTimeOpen(open){$('plan-time-fields').hidden=!open;$('plan-time-edit').setAttribute('aria-expanded',String(open));$('plan-time-edit').textContent=open?'收合':'修改';}
  $('plan-time-edit').onclick=()=>{const open=$('plan-time-fields').hidden;setPlanTimeOpen(open);if(open)$('plan-from').focus();};
  for(const id of ['plan-from','plan-day-start','plan-day-end','plan-max','plan-order'])for(const type of ['input','change'])$(id).addEventListener(type,paintPlanTime);
  document.querySelector('[data-page="study"]')?.addEventListener('click',paintPlanTime);
  // AI 排程與行程匯入匯出：same menu behaviour as the calendar tools menu.
  const aiToggle=$('plan-ai-tools-toggle'),aiMenu=$('plan-ai-tools-menu');
  function showAiTools(open,restore=false){aiMenu.hidden=!open;aiToggle.setAttribute('aria-expanded',String(open));if(restore)aiToggle.focus();}
  aiToggle.onclick=()=>showAiTools(aiMenu.hidden);
  aiMenu.addEventListener('click',event=>{if(event.target.closest('button'))showAiTools(false,!document.querySelector('dialog[open]'));});
  document.addEventListener('click',event=>{if(!aiMenu.hidden&&!aiMenu.contains(event.target)&&!aiToggle.contains(event.target))showAiTools(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!aiMenu.hidden&&!document.querySelector('dialog[open]')){event.preventDefault();showAiTools(false,true);}});
  window.addEventListener('blanktime:page',()=>showAiTools(false));
  function aiPayload(from=$('plan-from').value||core.dateKey(new Date())){
    const lib=window.BlanktimeData.library().courses;
    // Use the routine and chapter ticks currently on screen; fall back to saved prefs if the form is invalid.
    const schedule=JSON.parse(JSON.stringify(state));
    try{const dayStart=core.minutes($('plan-day-start').value),prefs={dayStart,dayEnd:core.dayEnd(dayStart,$('plan-day-end').value),maxStudyMinutes:Number($('plan-max').value)};if(prefs.maxStudyMinutes<60||prefs.maxStudyMinutes%60)throw Error();const probe={...schedule,prefs};core.validate(probe);schedule.prefs=prefs;}catch{schedule.prefs=state.prefs;}
    return window.BlanktimeLearningCore.buildAiSchedulePayload({schedule,packages:lib,progress:id=>window.BlanktimeData.progress(id),mastery:id=>JSON.parse(store.getItem('blanktime:mastery:'+id)||'{}'),from,order:$('plan-order').value,excludedChapterKeys:planExcluded});
  }
  const weeklySkillUrl=()=>new URL('skills/blanktime-weekly-planner/SKILL.md',location.href).href;
  $('plan-ai-copy').onclick=async()=>{
    const status=$('plan-ai-status');let text;
    try{text=window.BlanktimeLearningCore.buildAiSchedulePrompt(aiPayload(),weeklySkillUrl());}catch(error){status.textContent='無法產生指令：'+error.message;return;}
    $('plan-ai-copy-text').value=text;
    try{await navigator.clipboard.writeText(text);$('plan-ai-copy-area').hidden=true;status.textContent='已複製 AI 考前排程指令，貼到 ChatGPT／Gemini／Claude 即可先評估能否在考前完成。';}
    catch{$('plan-ai-copy-area').hidden=false;status.textContent='剪貼簿受限，請從下方文字區手動複製。';$('plan-ai-copy-text').select();}
  };
  $('plan-ai-export').onclick=()=>{
    const status=$('plan-ai-status');
    try{const payload=aiPayload(),date=core.dateKey(new Date()),body={_usage:'把這份檔案上傳給 ChatGPT／Gemini／Claude，請它依 blanktime-weekly-planner Skill 評估目前進度能否在考試前完成，再排出本週整數小時讀書行程並輸出 blanktime.schedule/v1 JSON。Skill：'+weeklySkillUrl(),...payload};
      const url=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='blanktime-schedule-progress-'+date+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      status.textContent='已匯出 '+link.download+'，可直接上傳給 AI 評估進度。';}
    catch(error){status.textContent='無法匯出：'+error.message;}
  };
  $('plan-ai-import').onclick=()=>$('planner-import').click();
  $('plan-scope-all').onclick=()=>{planExcluded.clear();clearPreview();renderPlanScope();};
  $('plan-scope-weak').onclick=()=>{planExcluded.clear();for(const row of planChapters())for(const c of row.chapters)if(!['F','C',''].includes(c.grade))planExcluded.add(planKey(row.pkg.courseId,c.id));clearPreview();renderPlanScope();};
  $('plan-order').onchange=()=>clearPreview();
  window.addEventListener('blanktime:store-change',e=>{if(/^blanktime:(mastery:|learning:progress:|library:)/.test(e.detail?.key||'')){clearPreview();renderPlanScope();}});
  function paintPlanPreview(host,plan,taskCount){
    host.replaceChildren(el('p',`預覽 ${plan.from} 至 ${plan.to}。每次讀書為整數小時，兩個 30 分鐘單元可合排 1 小時；依章節連貫度排 1–2 小時區塊並分散早／午／晚；同科每次最多連續 2 小時、每日最多 3 小時，全天依個人讀書上限安排。不建立讀書後休息與彈性時間卡片，每日至少 30 分鐘彈性時間以真實空白保留並列在各日下方。確認後會更新範圍內尚未開始的排程；已過時段與完成紀錄保留。`));
    if(!taskCount)host.append(el('p','目前沒有未完成的讀書／待辦任務，預覽只包含用餐休息與保留的空白彈性時間。'));
    const flex=plan.reservedFlex||[];
    for(const date of [...new Set([...plan.events.map(e=>e.date),...flex.map(f=>f.date)])].sort()){
      const day=el('section',undefined,'plan-day');day.append(el('h4',date));
      for(const e of plan.events.filter(x=>x.date===date)){
        const row=el('div',undefined,'plan-row is-'+e.type),body=el('div',undefined,'plan-row-body');row.append(el('time',e.start+'–'+e.end,'plan-row-time'));
        body.append(window.BlanktimeStudyTools?window.BlanktimeStudyTools.inline(el('strong'),e.title):el('strong',e.title));if(e.type==='study'&&e.note)body.append(el('small',e.note,'plan-row-reason'));row.append(body);day.append(row);
      }
      for(const f of flex.filter(x=>x.date===date))day.append(el('p',`保留空白彈性時間：${f.start}–${f.end}${f.existing?'（沿用既有彈性時段）':'（不佔行事曆卡片）'}`,'plan-flex-note bt-muted'));
      host.append(day);
    }
    for(const task of plan.pending)host.append(mathText(el('p',undefined,'planner-warning'),`待安排：${task.title}，尚需 ${task.minutes} 分鐘。${task.reason}`));
    plan.warnings.forEach(w=>host.append(el('p',w,'planner-warning')));
    if(window.BlanktimeStudyTools?.hasMath(host.textContent)&&typeof ensureLocalMathJax==='function')ensureLocalMathJax().then(()=>{if(preview===plan)return window.MathJax.typesetPromise([host]);}).catch(()=>{});
  }
  // Days from a date through the Saturday of its week (weeks run Sunday–Saturday).
  const weekDaysLeft=date=>7-core.day(date).getDay();
  $('plan-generate').onclick=()=>{clearPreview();$('plan-preview').hidden=false;try{const next=JSON.parse(JSON.stringify(state));next.prefs={dayStart:core.minutes($('plan-day-start').value),dayEnd:core.dayEnd(core.minutes($('plan-day-start').value),$('plan-day-end').value),maxStudyMinutes:Number($('plan-max').value)};core.validate(next);if(next.prefs.maxStudyMinutes<60||next.prefs.maxStudyMinutes%60)throw Error('每日最多讀書請以 60 分鐘為單位，至少 60 分鐘。');const tasks=core.eventTasks(state);
    const order=$('plan-order').value;for(const row of planChapters()){const chapterIds=row.chapters.filter(c=>c.left&&!planExcluded.has(planKey(row.pkg.courseId,c.id))).map(c=>c.id);if(chapterIds.length)tasks.push(...window.BlanktimeLearningCore.courseTasks(row.pkg,row.completed,row.mastery,state,{order,chapterIds}));}
    // Plan from the start date through that week's Saturday; slots already planned (this or earlier weeks) are kept and counted.
    const planFrom=$('plan-from').value;preview=core.createPlan(next,tasks,planFrom,weekDaysLeft(planFrom),Date.now(),null,{preservePlans:true});preview.prefs=next.prefs;preview.base=JSON.stringify(state);paintPlanPreview($('plan-preview'),preview,tasks.length);$('plan-confirm').hidden=false;$('plan-cancel').hidden=false;
    }catch(e){$('plan-preview').textContent='尚未產生：'+e.message;setPlanTimeOpen(true);}};
  $('plan-confirm').onclick=()=>{if(!preview)return;try{if(preview.base!==JSON.stringify(state))throw Error('行程已改變，請重新產生預覽。');if(preview.events.some(e=>e.start&&core.day(e.date).getTime()+core.minutes(e.start)*60000<Date.now()))throw Error('預覽中的時段已開始，請重新產生。');const next=JSON.parse(JSON.stringify(state));const drop=new Set(preview.replacedIds||[]),removed=next.events.filter(e=>drop.has(e.id));next.events=next.events.filter(e=>!removed.includes(e));next.tombstones=[...new Set([...next.tombstones,...removed.map(e=>e.id)])];const now=Date.now(),added=[];for(const e of preview.events){e.id=crypto.randomUUID();e.updatedAt=now;added.push(e.id);next.events.push(e);}next.prefs=preview.prefs;save(next);planUndo=added.length?{owner:store.owner,ids:added}:null;paintPlanUndo();$('plan-preview').hidden=false;$('plan-preview').textContent='已確認並加入每日安排。原本已過時段保留，未完成事項不會自動搬動或標成完成。';}catch(e){$('plan-preview').textContent=e.message;}};
  $('plan-undo-added').onclick=async()=>{if(!planUndo)return;const n=await clearPlan({ids:planUndo.ids},{title:'撤銷剛加入的一週規劃？',accept:'確認撤銷'});if(n!==null)planUndo=null;paintPlanUndo();};
  // Match createPlan: with a routine past midnight, day 7's early hours live on day 8 up to endAt.
  $('plan-clear-week').onclick=()=>{const from=$('plan-from').value||core.dateKey(new Date()),last=core.addDays(from,weekDaysLeft(from)-1),late=state.prefs.dayEnd>1440;clearPlan({from,to:late?core.addDays(last,1):last,endAt:core.day(last).getTime()+state.prefs.dayEnd*60000});};
  function deadlineLabel(at){const n=Date.parse(at)-Date.now(),total=Math.ceil(Math.abs(n)/60000),days=Math.floor(total/1440),hours=Math.floor(total%1440/60),mins=total%60;return (n<0?'逾期 ':'剩餘 ')+(days?days+' 天 ':'')+(days||hours?hours+' 小時 '+mins+' 分':mins+' 分鐘');}
  function editDeadline(id){const event=core.courseDeadline(state,id).event;if(event){showEventDetails(event.id);return;}document.querySelector('[data-page="materials"]').click();window.BlanktimeLearningUI.openHub(id);window.BlanktimeLearningUI.details(id);}
  $('week-prev').onclick=()=>{weekCursor=core.addDays(weekCursor,-7);render();};$('week-next').onclick=()=>{weekCursor=core.addDays(weekCursor,7);render();};$('week-today').onclick=()=>{weekCursor=core.dateKey(new Date());render();};
  $('calendar-open-day').onclick=()=>{daily=selected;document.querySelector('[data-page="today"]').click();render();window.scrollTo({top:0,left:0,behavior:'auto'});};
  $('unfinished-view').onclick=()=>{const first=core.unfinished(state)[0];if(!first)return;daily=first.date;document.querySelector('[data-page="today"]').click();render();$('today-agenda').scrollIntoView({block:'start',behavior:'auto'});};
  $('today-completed-open').onclick=()=>$('summary-completed').click();$('today-week-open').onclick=()=>{weekCursor=daily;document.querySelector('[data-page="calendar"]').click();document.querySelector('[data-view="week"]').click();render();};$('day-prev').onclick=()=>{daily=core.addDays(daily,-1);render();};$('day-next').onclick=()=>{daily=core.addDays(daily,1);render();};$('day-today').onclick=()=>{daily=core.dateKey(new Date());render();};$('daily-date').onchange=e=>{try{core.day(e.target.value);daily=e.target.value;render();}catch{}};
  $('detail-important').onclick=()=>{detailFull=false;render();};$('detail-full').onclick=()=>{detailFull=true;render();};
  $('event-form').elements.importance.oninput=e=>{$('importance-value').value=e.target.value;};
  document.querySelectorAll('[data-importance]').forEach(b=>b.onclick=()=>{$('event-form').elements.importance.value=b.dataset.importance;$('importance-value').value=b.dataset.importance;});
  $('event-form').elements.gradeWeight.addEventListener('input',e=>{const raw=e.target.value;if(raw===''||!Number.isFinite(Number(raw)))return;const value=core.gradeWeightImportance(Number(raw));$('event-form').elements.importance.value=value;$('importance-value').value=value;});
  window.addEventListener('blanktime:holidays',()=>render());
  const updateEndNote=()=>{$('plan-day-end-note').textContent=core.dayEnd(core.minutes($('plan-day-start').value),$('plan-day-end').value)>=1440?'結束於隔天凌晨':'當日結束';};$('plan-day-start').addEventListener('change',updateEndNote);$('plan-day-end').addEventListener('change',updateEndNote);
  window.BlanktimePlanner={readWeek:()=>core.weekStart(weekCursor),readWeekDate:()=>weekCursor,readMonth:()=>month,read:()=>JSON.parse(JSON.stringify(state)),readDaily:()=>daily,goToday:()=>{daily=selected=weekCursor=core.dateKey(new Date());month=selected.slice(0,7);render();},mutate:update,replace:save,editCourse:openCourse,editEvent:openEvent,editCourseEvent,showEventDetails,eventCard,remove,editDeadline,clearPlan,setPreferences:p=>update(next=>{next.prefs=p;}),setDeadline:(id,at)=>update(next=>{next.deadlines={...next.deadlines,[id]:{at,updatedAt:Date.now()}};}),deadlineLabel};
  let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(render,120);});
  window.addEventListener('blanktime:page',()=>render());
  function checkPastExams(){
    const result=core.autoCompletePastExams(state);
    if(!result.changed)return false;
    try{save(result.state,'exam-auto');return true;}
    catch(error){$('planner-status').textContent='未儲存考試完成狀態：'+error.message;return false;}
  }
  const progressOf=id=>{try{return window.BlanktimeData?.progress?.(id)||[];}catch{return [];}};
  function syncCompletedStudies(){
    let result;try{result=core.syncCompletedStudyEvents(state,progressOf,Date.now());}catch{return false;}
    if(!result.changed)return false;
    try{save(result.state,'study-sync');return true;}
    catch(error){$('planner-status').textContent='未儲存讀書時段完成狀態：'+error.message;return false;}
  }
  function completeConcept(courseId,conceptId){
    try{const result=core.completeStudyForConcept(state,courseId,conceptId,progressOf(courseId),Date.now());if(result.changed)save(result.state,'concept-complete');return result.changed;}
    catch(error){$('planner-status').textContent='未儲存讀書時段完成狀態：'+error.message;return false;}
  }
  window.BlanktimePlanner.completeConcept=completeConcept;window.BlanktimePlanner.syncCompletedStudies=syncCompletedStudies;
  window.addEventListener('blanktime:store-change',e=>{const key=e.detail?.key||'';if(/^blanktime:learning:progress:/.test(key)&&!key.endsWith(':last')&&(!e.detail.owner||e.detail.owner===store.owner)){if(e.detail.source==='remote')queueMicrotask(syncCompletedStudies);else syncCompletedStudies();}});
  // BlanktimeStore forwards native storage events as account-scoped “other-tab” changes.
  window.addEventListener('blanktime:store-change',e=>{if(e.detail.key===KEY&&e.detail.owner===store.owner&&e.detail.newValue!==JSON.stringify(state)){load();if(e.detail.source==='remote'){render();window.dispatchEvent(new Event('blanktime:planner-updated'));queueMicrotask(()=>{checkPastExams();syncCompletedStudies();});}else if(!checkPastExams()&&!syncCompletedStudies()){render();window.dispatchEvent(new Event('blanktime:planner-updated'));}if($('event-detail-dialog').open){if(state.events.some(e=>e.id===detailId))showEventDetails(detailId);else $('event-detail-dialog').close();}}});
  window.addEventListener('blanktime:library-refresh',()=>{load();render();renderPlanScope();});window.addEventListener('blanktime:study',renderPlanScope);
  load();$('plan-day-start').value=core.time(state.prefs.dayStart);$('plan-day-end').value=core.time(state.prefs.dayEnd%1440);$('plan-max').value=Math.max(60,Math.floor(state.prefs.maxStudyMinutes/60)*60);renderPlanScope();updateEndNote();if(!checkPastExams()&&!syncCompletedStudies())render();setInterval(()=>{if(!checkPastExams()&&!document.hidden)render();},60000);
})();
