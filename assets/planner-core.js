(function(scope){
  'use strict';
  const values=scope.BlanktimeValue||(typeof module!=='undefined'?require('./value.js'):null);
  const TYPES=['task','assignment','report','exam','meeting','study','rest','flex','holiday','class'];
  const TIMETABLE_HOUR=96;
  const ALWAYS_CALENDAR=Object.freeze(['exam','assignment','report']);
  const IMPORTANT=['task',...ALWAYS_CALENDAR,'meeting'];
  function dateKey(date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
  function day(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('日期格式錯誤');const [y,m,d]=value.split('-').map(Number),date=new Date(y,m-1,d);if(dateKey(date)!==value)throw Error('日期不存在');return date;}
  function addDays(value,n){const d=day(value);d.setDate(d.getDate()+n);return dateKey(d);}
  function minutes(value){if(!/^\d{2}:\d{2}$/.test(value))throw Error('時間格式錯誤');const [h,m]=value.split(':').map(Number);if(h>23||m>59)throw Error('時間不存在');return h*60+m;}
  function time(value){return `${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`;}
  function stamp(date,minute){return day(date).getTime()+minute*60000;}
  function normalizeCourseCode(code){return typeof code==='string'?code.trim().replace(/\s*-\*\s*$/,'').trim():code;}
  const DEFAULT_REMINDERS=Object.freeze({enabled:false,examEnabled:false,examLeadMinutes:1440,assignmentEnabled:true,assignmentLeadMinutes:2880,scheduleEnabled:true,scheduleLeadMinutes:90,pomodoroEnabled:true,updatedAt:0});
  function reminderPrefs(value={}){
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error('提醒偏好格式錯誤');
    const prefs={...DEFAULT_REMINDERS};
    for(const key of Object.keys(prefs))if(Object.hasOwn(value,key)){
      const v=value[key],valid=typeof prefs[key]==='boolean'?typeof v==='boolean':Number.isSafeInteger(v)&&v>=0&&(key==='updatedAt'||v<=43200);
      if(!valid)throw Error('提醒時間須介於 0 至 43200 分鐘');
      prefs[key]=v;
    }
    return prefs;
  }
  function blank(){return {version:1,events:[],courses:[],tombstones:[],prefs:{dayStart:540,dayEnd:1320,maxStudyMinutes:240}};}
  const validTagId=id=>typeof id==='string'&&id.trim()!==''&&id.length<=120;
  const validTagCourse=id=>typeof id==='string'&&id.trim()!==''&&id.length<=200;
  function validateTimerTags(tags){
    if(!tags||Object.prototype.toString.call(tags)!=='[object Object]'||Object.keys(tags).length>20000)throw Error('專注課程標籤格式錯誤');
    for(const [id,tag] of Object.entries(tags)){
      if(!validTagId(id)||!tag||Object.prototype.toString.call(tag)!=='[object Object]'||Object.keys(tag).length!==2||!Object.hasOwn(tag,'courseId')||!Object.hasOwn(tag,'updatedAt')||!validTagCourse(tag.courseId)||!Number.isFinite(tag.updatedAt))throw Error('專注課程標籤格式錯誤');
    }
  }
  function mergeTimerTags(local,remote){
    if(local===undefined&&remote===undefined)return undefined;
    if(local!==undefined)validateTimerTags(local);
    if(remote!==undefined)validateTimerTags(remote);
    const rows=new Map(Object.entries(remote||{}));
    for(const [id,a] of Object.entries(local||{})){
      const b=rows.get(id);
      if(!b||a.updatedAt>b.updatedAt||a.updatedAt===b.updatedAt&&values.canonical(a)>values.canonical(b))rows.set(id,a);
    }
    return Object.fromEntries(rows);
  }
  function autoCompletePastExams(state,now=Date.now()){
    const ids=state.events.filter(e=>{
      if(e.type!=='exam'||e.completed===true||e.manualIncomplete===true)return false;
      const at=e.end?stamp(e.date,minutes(e.end)):e.deadline?Date.parse(e.deadline):day(addDays(e.date,1)).getTime();
      return at<=now;
    }).map(e=>e.id);
    if(!ids.length)return {state,changed:false,ids};
    const targets=new Set(ids),next=JSON.parse(JSON.stringify(state));
    for(const e of next.events)if(targets.has(e.id)){e.completed=true;e.updatedAt=Math.max(now,(e.updatedAt||0)+1);}
    return {state:validate(next),changed:true,ids};
  }
  function eventConceptIds(event){
    if(Array.isArray(event?.conceptIds)&&event.conceptIds.length)return event.conceptIds;
    if(event?.conceptId)return [event.conceptId];
    if(event?.courseId&&typeof event.taskId==='string'&&event.taskId.startsWith(event.courseId+':'))return event.taskId.slice(event.courseId.length+1).split('+').filter(Boolean);
    return [];
  }
  function completeStudyForConcept(state,courseId,conceptId,completedIds=[],now=Date.now()){
    const done=new Set([...(completedIds||[]),conceptId]),next=JSON.parse(JSON.stringify(state)),ids=[];
    for(const e of next.events){
      if(e.type!=='study'||e.courseId!==courseId||e.completed)continue;
      const concepts=eventConceptIds(e);
      if(!concepts.includes(conceptId)||!concepts.every(id=>done.has(id)))continue;
      e.completed=true;e.manualIncomplete=false;e.updatedAt=Math.max(now,(e.updatedAt||0)+1);ids.push(e.id);
    }
    const changed=ids.length>0;
    return {state:changed?validate(next):state,changed,ids};
  }
  function syncCompletedStudyEvents(state,progressByCourse,now=Date.now()){
    const next=JSON.parse(JSON.stringify(state)),ids=[],cache=new Map();
    for(const e of next.events){
      if(e.type!=='study'||e.completed||e.manualIncomplete===true||!e.courseId)continue;
      const concepts=eventConceptIds(e);if(!concepts.length)continue;
      if(!cache.has(e.courseId))cache.set(e.courseId,new Set(progressByCourse(e.courseId)||[]));
      const done=cache.get(e.courseId);
      if(!concepts.every(id=>done.has(id)))continue;
      e.completed=true;e.manualIncomplete=false;e.updatedAt=Math.max(now,(e.updatedAt||0)+1);ids.push(e.id);
    }
    const changed=ids.length>0;
    return {state:changed?validate(next):state,changed,ids};
  }
  function eventVisibility(event){
    const type=event?.type||'task',important=IMPORTANT.includes(type);
    return {
      includeCalendar:ALWAYS_CALENDAR.includes(type)||(typeof event?.includeCalendar==='boolean'?event.includeCalendar:event?.id?isCalendarEvent(event):important),
      includeMatrix:event?.includeMatrix??important
    };
  }
  function validate(state){
    if(state?.version!==1||!Array.isArray(state.events)||!Array.isArray(state.courses)||!Array.isArray(state.tombstones))throw Error('行程資料格式錯誤');
    const ids=new Set();
    if(state.studyCourses!==undefined&&!Array.isArray(state.studyCourses))throw Error('空白課程格式錯誤');
    for(const c of state.studyCourses||[]){if(typeof c.id!=='string'||!c.id||ids.has(c.id)||typeof c.title!=='string'||!c.title.trim()||c.title.length>200||!Number.isFinite(c.updatedAt))throw Error('課程名稱或版本錯誤');ids.add(c.id);for(const k of ['code','professor','room','linkedCourseId'])if(c[k]!==undefined&&(typeof c[k]!=='string'||c[k].length>(k==='code'?80:200)))throw Error('課程資料錯誤');}
    if(state.uiPrefs!==undefined){const u=state.uiPrefs;if(!u||typeof u!=='object'||Array.isArray(u))throw Error('外觀同步偏好錯誤');if(!['dusk','blue','wine','study','ink','white','mist','paper','sky','lilac'].includes(u.theme)||!['standard','large'].includes(u.font)||typeof u.reduced!=='boolean'||!Number.isFinite(u.updatedAt))throw Error('外觀同步偏好錯誤');}
    for(const row of [...state.events,...state.courses]){if(typeof row.id!=='string'||!row.id||ids.has(row.id)||typeof row.title!=='string'||!row.title.trim()||row.title.length>200)throw Error('事項名稱或 ID 錯誤');ids.add(row.id);}
    for(const e of state.events){
      day(e.date);if(!TYPES.includes(e.type)||!['user','plan'].includes(e.source))throw Error('事項類別錯誤');
      if((e.start&&!e.end)||(!e.start&&e.end))throw Error('請同時填開始與結束時間');
      if(e.start){const a=minutes(e.start),b=minutes(e.end);if(a>=b||a%5||b%5)throw Error('起訖時間必須為同一天、5 分鐘的倍數，且結束晚於開始');}
      if(['rest','flex'].includes(e.type)&&e.start&&minutes(e.end)-minutes(e.start)<30)throw Error('休息與彈性時間至少 30 分鐘');
      if(!Number.isFinite(e.importance)||e.importance<0||e.importance>100)throw Error('重要程度須介於 0–100');
      if(e.deadline&&!Number.isFinite(Date.parse(e.deadline)))throw Error('截止時間錯誤');
      if(e.includeCalendar!==undefined&&typeof e.includeCalendar!=='boolean')throw Error('重要行事曆選項錯誤');
      if(e.conceptIds!==undefined&&(!Array.isArray(e.conceptIds)||e.conceptIds.length<1||e.conceptIds.length>20||e.conceptIds.some(id=>typeof id!=='string'||!id||id.length>200)))throw Error('觀念清單格式錯誤');
      if(e.estimate!==undefined&&(!Number.isFinite(e.estimate)||e.estimate<0||e.estimate>1440))throw Error('預估工時錯誤');
      if(e.gradeWeight!==undefined&&e.gradeWeight!==null&&(!Number.isFinite(e.gradeWeight)||e.gradeWeight<0||e.gradeWeight>100))throw Error('占總成績比例須介於 0–100%');
      if(e.urgencyOverride!==undefined&&e.urgencyOverride!==null&&(!Number.isFinite(e.urgencyOverride)||e.urgencyOverride<0||e.urgencyOverride>100))throw Error('手動緊急度須介於 0–100');
      if(e.manualIncomplete!==undefined&&typeof e.manualIncomplete!=='boolean')throw Error('未完成狀態錯誤');
      if(e.courseId!==undefined&&e.courseId!==null&&(typeof e.courseId!=='string'||e.courseId.length>200))throw Error('所屬課程 ID 須為 200 字元以內的字串');
      if(e.note!==undefined&&(typeof e.note!=='string'||e.note.length>500))throw Error('備註須為 500 字元以內的字串');
    }
    for(const c of state.courses){if(!Number.isInteger(c.weekday)||c.weekday<0||c.weekday>6)throw Error('課表星期錯誤');day(c.from);day(c.to);if(c.to<c.from)throw Error('課表結束日期早於開始');const a=minutes(c.start),b=minutes(c.end);if(a>=b||a%5||b%5)throw Error('課程時間錯誤');if(!Array.isArray(c.exceptions))throw Error('停課日期格式錯誤');c.exceptions.forEach(day);}
    for(const c of state.courses)for(const k of ['professor','room','linkedCourseId'])if(c[k]!==undefined&&(typeof c[k]!=='string'||c[k].length>200))throw Error('課程詳細資料格式錯誤');
    for(const c of [...state.courses,...state.events])if(c.code!==undefined&&(typeof c.code!=='string'||c.code.length>80))throw Error('課號須為 80 字元以內的字串');
    const p=state.prefs;if(!p||!Number.isInteger(p.dayStart)||!Number.isInteger(p.dayEnd)||p.dayStart<0||p.dayEnd>1800||p.dayStart>1410||p.dayEnd-p.dayStart<30||p.dayEnd-p.dayStart>1440||p.dayStart%30||p.dayEnd%30||!Number.isInteger(p.maxStudyMinutes)||p.maxStudyMinutes<30||p.maxStudyMinutes>720||p.maxStudyMinutes%30)throw Error('讀書時段設定錯誤');
    if(state.deadlines!==undefined&&(!state.deadlines||typeof state.deadlines!=='object'||Array.isArray(state.deadlines)))throw Error('各科期限格式錯誤');
    for(const d of Object.values(state.deadlines||{}))if(!d||d.at!==null&&!Number.isFinite(Date.parse(d.at))||!Number.isFinite(d.updatedAt))throw Error('各科期限格式錯誤');
    for(const [key,limit] of [['academicMarks',null],['calendarPrefs',null]])if(state[key]!==undefined&&(!state[key]||typeof state[key]!=='object'||Array.isArray(state[key])))throw Error('校曆設定格式錯誤');
    if(state.academicMarks){for(const key of ['winterStart','winterEnd','summerStart','summerEnd']){const v=state.academicMarks[key];if(v!==undefined&&v!=='')day(v);}for(const season of ['winter','summer']){const a=state.academicMarks[season+'Start'],b=state.academicMarks[season+'End'];if(a&&b&&a>b)throw Error('假期結束不可早於開始');}}
    if(state.calendarPrefs?.autoSync!==undefined&&typeof state.calendarPrefs.autoSync!=='boolean')throw Error('節日同步選項錯誤');
    if(state.calendarPrefs?.showTaiwanHolidays!==undefined&&typeof state.calendarPrefs.showTaiwanHolidays!=='boolean')throw Error('節日顯示設定錯誤');
    for(const key of ['academicMarks','calendarPrefs','uiPrefs','reminderPrefs'])if(state[key]?.updatedAt!==undefined&&!Number.isFinite(state[key].updatedAt))throw Error('校曆設定版本錯誤');
    if(state.timerTags!==undefined)validateTimerTags(state.timerTags);
    if(state.reminderPrefs!==undefined)reminderPrefs(state.reminderPrefs);
    return state;
  }
  function forDay(state,date){
    const holiday=state.events.some(e=>e.date===date&&e.type==='holiday');
    const events=state.events.filter(e=>e.date===date).map(e=>({...e}));
    for(const c of state.courses){if(date>=c.from&&date<=c.to&&day(date).getDay()===c.weekday&&!c.exceptions.includes(date)&&!(holiday&&c.skipHolidays))events.push({...c,id:c.id+'@'+date,date,type:'class',source:'course'});}
    return events.sort((a,b)=>(a.start?minutes(a.start):-1)-(b.start?minutes(b.start):-1));
  }
  function isCalendarEvent(event){
    if(ALWAYS_CALENDAR.includes(event.type))return true;
    if(['rest','flex','holiday','class'].includes(event.type))return false;
    return event.includeCalendar??(event.source==='user'&&IMPORTANT.includes(event.type));
  }
  function calendarForDay(state,date,courses={}){
    // A task may be planned on one day but due on another. Show its deadline
    // on the actual due date as well, without creating a second stored task.
    return [...state.events.filter(isCalendarEvent),...deadlineEvents(state,courses)].flatMap(event=>{
      if(event.date===date)return [{...event}];
      if(event.deadline&&dateKey(new Date(event.deadline))===date)return [{...event,deadlineOnly:true}];
      return [];
    }).sort((a,b)=>(a.deadlineOnly?Date.parse(a.deadline):a.start?stamp(a.date,minutes(a.start)):day(date).getTime())-(b.deadlineOnly?Date.parse(b.deadline):b.start?stamp(b.date,minutes(b.start)):day(date).getTime()));
  }
  function status(event,now=Date.now()){
    if(![...IMPORTANT,'study'].includes(event.type))return null;
    if(event.completed)return '已完成';
    if(event.manualIncomplete)return '未完成';
    const end=event.end?stamp(event.date,minutes(event.end)):null;
    if(end!==null&&end<=now||event.deadline&&Date.parse(event.deadline)<=now||!event.end&&!event.deadline&&event.date<dateKey(new Date(now)))return '未完成';
    return null;
  }
  function retainPlan(event,now=Date.now()){
    return event.completed===true||event.manualIncomplete===true||!!event.start&&stamp(event.date,minutes(event.start))<=now;
  }
  // Status is shown as a badge so the left bar can keep meaning only the event type.
  function statusBadge(event,now=Date.now()){
    if(['rest','flex','holiday','class'].includes(event.type))return null;
    const s=status(event,now);if(s==='已完成')return {kind:'done',label:'✓ 已完成'};if(s!=='未完成')return null;
    const due=eventDeadline(event);
    if(['exam','assignment','report','task'].includes(event.type)&&due&&Date.parse(due)<now)return {kind:'overdue',label:'逾期'};
    return {kind:'unfinished',label:'未完成'};
  }
  const DEFAULT_IMPORTANCE={exam:80,report:65,assignment:55,meeting:45,task:40};
  // Quick importance levels shared by the event form and the detail dialog.
  const IMPORTANCE_LEVELS=[['次要',20],['低',40],['中',55],['高',65],['最高',80]];
  const DAILY_WORK_MINUTES=240,MANUAL_URGENCY_LIMIT=90;
  function gradeWeightImportance(percent){return Math.round(Math.min(95,20+Math.max(0,Math.min(100,percent))*1.75));}
  function eventDeadline(event){return event.deadline|| (event.date?event.date+'T'+(event.start||'23:59')+':00':null);}
  function courseDeadline(state,id){
    const events=(state.events||[]).filter(e=>e.courseId===id&&!e.completed&&['exam','assignment','report'].includes(e.type)).sort((a,b)=>Date.parse(eventDeadline(a))-Date.parse(eventDeadline(b)));
    return events.length?{at:eventDeadline(events[0]),title:events[0].title,event:events[0]}:{at:state.deadlines?.[id]?.at||null,title:'考試／複習期限',event:null};
  }
  // Importance is exactly what the user set (A); urgency uses deadline minus the
  // calendar time the remaining work needs at the daily work capacity (D).
  function priority(event,now=Date.now(),capacity=DAILY_WORK_MINUTES){
    const at=eventDeadline(event),hours=at?(Date.parse(at)-now)/3600000:Infinity;
    const work=Number.isFinite(event.estimate)&&event.estimate>0?event.estimate:0,daily=Number.isFinite(capacity)&&capacity>0?capacity:DAILY_WORK_MINUTES;
    const workHours=work/daily*24,slack=hours-workHours;
    const computed=hours<=0||slack<=0?100:slack<=24?100-10*slack/24:slack<=168?90-40*(slack-24)/144:slack<=720?50-30*(slack-168)/552:10+10*Math.exp(-(slack-720)/720);
    // A manual urgency (dragged left/right) holds until the computed value reaches
    // MANUAL_URGENCY_LIMIT (about one day of slack), so nothing hides on the left as it comes due.
    const manual=Number.isFinite(event.urgencyOverride)&&computed<MANUAL_URGENCY_LIMIT;
    const urgency=manual?event.urgencyOverride:computed;
    const importance=Math.max(0,Math.min(100,event.importance??DEFAULT_IMPORTANCE[event.type]??50));
    return {urgency,importance,hours,slack,workHours,computedUrgency:computed,manualUrgency:manual};
  }
  function matrix(state){return state.events.filter(e=>e.source==='user'&&e.includeMatrix&&!e.completed&&!['study','holiday','rest','flex','class'].includes(e.type));}
  function groupAgenda(rows){
    const groups=[],byTime=new Map();
    for(const row of rows){const key=!row.deadlineOnly&&row.start&&row.end?row.date+'|'+row.start+'|'+row.end:null;
      if(key&&byTime.has(key))byTime.get(key).items.push(row);
      else{const group={start:row.start,end:row.end,date:row.date,items:[row]};groups.push(group);if(key)byTime.set(key,group);}}
    return groups;
  }
  const overlaps=(a,b)=>a.start<b.end&&a.end>b.start,WHOLE_TASKS_PER_DAY=2;
  // The user's own unscheduled tasks, assignments and reports become whole planning tasks (estimate rounded up to whole hours).
  function eventTasks(state){return state.events.filter(e=>!e.completed&&!e.start&&e.estimate!==0&&['task','assignment','report'].includes(e.type)).map(e=>({id:e.id,title:e.title,minutes:Math.max(60,Math.ceil((e.estimate??60)/60)*60),from:['assignment','report'].includes(e.type)||e.deadline?null:e.date,deadline:eventDeadline(e),importance:e.importance,prerequisites:[],courseId:e.courseId||null,whole:true}));}
  function createPlan(state,tasks,from,days=7,now=Date.now(),courseId=null,options={}){
    validate(state);day(from);if(days<1||days>14)throw Error('請規劃 1–14 天');
    const unique=new Set();for(const t of tasks){if(!t.id||unique.has(t.id)||!Number.isInteger(t.minutes)||t.minutes<=0||!Array.isArray(t.prerequisites))throw Error('讀書任務資料錯誤');unique.add(t.id);}
    const availableAt=new Map();
    // An existing slot counts toward a task when it carries the task id or shares any concept with it (bundles may re-pair as progress moves).
    const taskConcepts=t=>t.conceptIds?.length?t.conceptIds:t.conceptId?[t.conceptId]:[];
    const allocatedTo=(e,t)=>e.taskId===t.id||!!t.courseId&&e.courseId===t.courseId&&eventConceptIds(e).some(id=>taskConcepts(t).includes(id));
    // A whole task kept from an earlier plan must stay in full sittings. When its not-yet-started slots are chopped
    // into several short pieces, they are released (listed in replacedIds for the caller to remove) and placed again.
    const replaced=new Set(),span=e=>minutes(e.end)-minutes(e.start),wholeIds=new Set(tasks.filter(t=>t.whole).map(t=>t.id));
    if(options.preservePlans)for(const t of tasks.filter(t=>t.whole)){
      const mine=state.events.filter(e=>e.type==='study'&&e.source==='plan'&&!e.completed&&e.start&&e.taskId===t.id),loose=mine.filter(e=>!retainPlan(e,now));
      // Spread sessions (one per day, each a full sitting, only the last one shorter) are kept. A task that fits one
      // sitting but sits in a short piece, or one chopped into several short pieces (the old hour-by-hour layout), is placed again.
      const sitting=Math.min(t.minutes,Math.max(60,Math.floor((options.maxCourseRunMinutes||120)/60)*60));
      const short=loose.filter(e=>span(e)<sitting).length;
      if(short>1||short&&t.minutes<=sitting)loose.forEach(e=>replaced.add(e.id));
    }
    const remaining=new Map(tasks.map(t=>{const allocations=options.preservePlans?state.events.filter(e=>e.type==='study'&&!e.completed&&e.start&&!replaced.has(e.id)&&allocatedTo(e,t)):[];const allocated=allocations.reduce((n,e)=>n+minutes(e.end)-minutes(e.start),0);if(allocations.length)availableAt.set(t.id,Math.max(...allocations.map(e=>stamp(e.date,minutes(e.end)))));return [t.id,{...t,left:Math.ceil(Math.max(0,remainingMinutes(state,t.id,t.minutes)-allocated)/60)*60}];}));
    const scheduled=new Set([...remaining.values()].filter(t=>t.left===0).map(t=>t.id)),events=[],warnings=[],reservedFlex=[];
    // Rule A: one course at most courseRunMax in a row and courseDayMax a day; the whole day follows prefs.maxStudyMinutes.
    const courseRunMax=Math.max(60,Math.floor((options.maxCourseRunMinutes||120)/60)*60),courseDayMax=Math.max(60,Math.floor((options.maxCourseDailyMinutes||180)/60)*60);
    // Mixed-course chains are unlimited unless a caller asks for a cap (the Pomodoro timer already builds breaks into every hour).
    const chainMax=options.maxRunMinutes?Math.max(60,Math.floor(options.maxRunMinutes/60)*60):Infinity;
    const blockMax=Math.max(1,Math.min(2,courseRunMax/60,chainMax/60));
    const keyOf=t=>t.courseId||'task:'+t.id;
    const PERIODS=['morning','evening','afternoon'],periodOf=h=>h<720?'morning':h<1080?'afternoon':'evening';
    const rank=(a,b)=>(a.deadline?Date.parse(a.deadline):Infinity)-(b.deadline?Date.parse(b.deadline):Infinity)||(b.importance||0)-(a.importance||0)||(a.sequence??Infinity)-(b.sequence??Infinity);
    for(const t of tasks.filter(t=>t.whole&&state.events.some(e=>e.taskId===t.id&&replaced.has(e.id))))warnings.push(`「${String(t.title).slice(0,60)}」原本被拆開或不足的時段會移除，改排成一整段。`);
    if(state.prefs.maxStudyMinutes<60)warnings.push('每日最多讀書少於 60 分鐘，讀書以整數小時安排，請調整為至少 60 分鐘。');
    for(let index=0;index<days;index++){
      const date=addDays(from,index),p=state.prefs,limit=Math.min(p.dayEnd,1440+p.dayStart);
      const nextDate=addDays(date,1);
      const existing=[...forDay(state,date).map(e=>({...e,offset:0})),...(p.dayEnd>1440?forDay(state,nextDate).map(e=>({...e,offset:1440})):[])].filter(e=>e.start&&!replaced.has(e.id)&&(e.source!=='plan'||options.preservePlans||retainPlan(e,now)||courseId&&e.courseId!==courseId)).map(e=>({start:minutes(e.start)+e.offset,end:minutes(e.end)+e.offset,type:e.type,courseId:e.courseId||null})).filter(e=>e.start<limit&&e.end>p.dayStart).map(e=>({...e,start:Math.max(e.start,p.dayStart),end:Math.min(e.end,limit)}));
      // The legacy event format has no 24:00. Reserve the midnight seam so nothing ends at 24:00.
      const busy=[...existing,...events.filter(e=>e.date===date||p.dayEnd>1440&&e.date===nextDate).map(e=>({start:minutes(e.start)+(e.date===nextDate?1440:0),end:minutes(e.end)+(e.date===nextDate?1440:0),type:e.type})),{start:1435,end:1440,type:'boundary'}];
      const put=(type,start,end,title)=>{const event={id:`plan-${date}-${start}-${type}`,title,date:addDays(date,Math.floor(start/1440)),start:time(start%1440),end:time(end%1440),type,source:'plan',importance:0,includeMatrix:false,completed:false};if(courseId)event.courseId=courseId;events.push(event);busy.push({start,end,type});return event;};
      // Meal breaks are never inserted over fixed events. When the usual hour is taken (e.g. a class until 19:00),
      // the meal shifts to the nearest free hour inside its window instead of being dropped; an existing rest there counts as the meal.
      for(const [ideal,lo,hi,title] of [[720,660,840,'午餐與休息'],[1080,1020,1230,'晚餐與休息']]){
        if(ideal<p.dayStart||ideal+60>p.dayEnd||stamp(date,ideal+60)<=now)continue;
        if(busy.some(b=>b.type==='rest'&&overlaps({start:lo,end:hi},b)))continue;
        const at=[0,30,-30,60,-60,90,-90,120,150].map(d=>ideal+d).find(s=>s>=lo&&s+60<=hi&&s>=p.dayStart&&s+60<=p.dayEnd&&stamp(date,s)>=now&&!busy.some(b=>overlaps({start:s,end:s+60},b)));
        if(at!==undefined)put('rest',at,at+60,title);
        else if(stamp(date,lo)>=now)warnings.push(`${date} ${time(lo)}–${time(hi)} 被固定行程占滿，排不進${title.slice(0,2)}，請自行留時間用餐。`);
      }
      // Keep one real 30-minute gap free every day. No flex card is written; the gap is only protected from study and reported.
      let flex=existing.find(e=>e.type==='flex'&&e.end-e.start>=30);const flexExisting=!!flex;
      for(let end=Math.floor(limit/30)*30;!flex&&end-30>=p.dayStart;end-=30){const slot={start:end-30,end};if(stamp(date,slot.start)>=now&&!busy.some(b=>overlaps(slot,b))){flex={...slot,type:'reserved-flex'};busy.push(flex);}}
      if(!flex){warnings.push(`${date} 沒有連續 30 分鐘彈性時間，當天不新增讀書任務。`);continue;}
      reservedFlex.push({forDate:date,date:addDays(date,Math.floor(flex.start/1440)),start:time(flex.start%1440),end:time(flex.end%1440),existing:flexExisting});
      let used=existing.filter(e=>e.type==='study').reduce((sum,e)=>sum+e.end-e.start,0);
      const free=slot=>!busy.some(b=>overlaps(slot,b));
      const courseUsed=new Map();for(const e of existing)if(e.type==='study'&&e.courseId)courseUsed.set(e.courseId,(courseUsed.get(e.courseId)||0)+e.end-e.start);
      // Study intervals of this day (existing and new), used to measure continuous runs on both sides of an hour.
      const studies=existing.filter(e=>e.type==='study').map(e=>({start:e.start,end:e.end,key:e.courseId||''}));
      const runLen=(a,b,key)=>{let n=b-a;for(let s;(s=studies.find(x=>x.end===a&&(key===null||x.key===key)));a=s.start)n+=s.end-s.start;for(let s;(s=studies.find(x=>x.start===b&&(key===null||x.key===key)));b=s.end)n+=s.end-s.start;return n;};
      const runAround=(at,key)=>runLen(at,at+60,key);
      const courseOk=(t,at)=>(!t.courseId||(courseUsed.get(t.courseId)||0)+60<=courseDayMax&&runAround(at,t.courseId)<=courseRunMax)&&(chainMax===Infinity||runAround(at,null)<=chainMax);
      const prereqOk=(t,at)=>t.prerequisites.every(id=>!unique.has(id)||scheduled.has(id)&&(availableAt.get(id)||0)<=stamp(date,at));
      const ready=(t,at)=>t.left>0&&!t.whole&&(!t.from||date>=t.from)&&prereqOk(t,at)&&!(t.deadline&&stamp(date,at+60)>Date.parse(t.deadline));
      const pick=(at,prefer)=>[...remaining.values()].filter(t=>ready(t,at)&&courseOk(t,at)).sort((a,b)=>(keyOf(a)===prefer?0:1)-(keyOf(b)===prefer?0:1)||rank(a,b))[0];
      // One place writes a new study event and books its time against the day, course and run caps.
      const commit=(t,at,n)=>{const e=put('study',at,at+n,t.title);e.id=`plan-${date}-${at}-${t.id}`;e.taskId=t.id;if(t.courseId)e.courseId=t.courseId;if(t.conceptIds?.length)e.conceptIds=[...t.conceptIds];e.conceptId=t.conceptIds?.[0]||t.conceptId||null;if(t.reason)e.note=String(t.reason).slice(0,500);return e;};
      const spend=(t,at,n)=>{studies.push({start:at,end:at+n,key:t.courseId||''});if(t.courseId)courseUsed.set(t.courseId,(courseUsed.get(t.courseId)||0)+n);t.left-=n;used+=n;
        if(t.left<=0){t.left=0;scheduled.add(t.id);availableAt.set(t.id,Math.max(availableAt.get(t.id)||0,stamp(date,at+n)));}};
      const byLoad=()=>[...PERIODS].sort((x,y)=>load[x]-load[y]);
      // Every free whole hour of today's routine window (cross-midnight hours keep their +1440 offset).
      const hours=[];for(let h=Math.ceil(p.dayStart/60)*60;h+60<=limit;h+=60)if(stamp(date,h)>=now&&free({start:h,end:h+60}))hours.push(h);
      const load={morning:0,afternoon:0,evening:0};for(const e of existing)if(e.type==='study')load[periodOf(e.start)]+=(e.end-e.start)/60;
      // Whole tasks (the user's own tasks, assignments and reports) take continuous sessions of at most courseRunMax,
      // never scattered hour by hour. Unless a task is urgent (due by the end of tomorrow), a day holds at most
      // WHOLE_TASKS_PER_DAY different tasks and one session of each, so a long assignment is spread over several days.
      const urgentWhole=t=>!!t.deadline&&Date.parse(t.deadline)<=stamp(addDays(date,1),p.dayEnd);
      const wholeToday=new Set(state.events.filter(e=>e.type==='study'&&e.start&&e.taskId&&wholeIds.has(e.taskId)&&!replaced.has(e.id)&&(e.date===date)).map(e=>e.taskId));
      for(const t of [...remaining.values()].filter(t=>t.whole&&t.left>0&&(!t.from||date>=t.from)).sort((a,b)=>Number(urgentWhole(b))-Number(urgentWhole(a))||rank(a,b))){
        const urgent=urgentWhole(t);
        for(let placed=true;placed&&t.left>0;){
          placed=false;const n=Math.min(t.left,courseRunMax),key=t.courseId||'';
          if(!urgent&&(wholeToday.has(t.id)||wholeToday.size>=WHOLE_TASKS_PER_DAY))break;
          const okAt=h=>{for(let x=h;x<h+n;x+=60)if(!hours.includes(x)||!free({start:x,end:x+60}))return false;
            // Two sessions of the same task are never back to back (that would be one over-long sitting).
            if(studies.some(x=>x.tid===t.id&&(x.end===h||x.start===h+n)))return false;
            if(used+n>p.maxStudyMinutes||t.deadline&&stamp(date,h+n)>Date.parse(t.deadline))return false;
            if(!prereqOk(t,h))return false;
            if(t.courseId&&((courseUsed.get(t.courseId)||0)+n>courseDayMax||runLen(h,h+n,key)>courseRunMax))return false;
            return chainMax===Infinity||runLen(h,h+n,null)<=chainMax;};
          const starts=hours.filter(okAt);let at;
          if(t.deadline&&Date.parse(t.deadline)<=stamp(date,limit))at=starts[0];else for(const per of byLoad()){at=starts.find(h=>periodOf(h)===per);if(at!==undefined)break;}
          if(at===undefined)break;
          commit(t,at,n);spend(t,at,n);studies[studies.length-1].tid=t.id;wholeToday.add(t.id);load[periodOf(at)]+=n/60;placed=true;
        }
      }
      for(let i=hours.length-1;i>=0;i--)if(!free({start:hours[i],end:hours[i]+60}))hours.splice(i,1);
      const hourSet=new Set(hours),budget=Math.min(Math.floor((p.maxStudyMinutes-used)/60),hours.length);
      // Block sizes follow course continuity: 2-hour blocks while a course still has 2+ hours to read today, else 1 hour.
      const live=[...remaining.values()].filter(t=>t.left>0&&!t.whole&&(!t.from||date>=t.from)&&!(t.deadline&&Date.parse(t.deadline)<stamp(date,(hours[0]??limit)+60))).sort(rank);
      const groups=new Map();for(const t of live){const k=keyOf(t);if(!groups.has(k))groups.set(k,{key:k,hours:0,urgent:false,courseId:t.courseId||null});const g=groups.get(k);g.hours+=t.left/60;if(t.deadline&&Date.parse(t.deadline)<=stamp(date,limit))g.urgent=true;}
      const plans=[...groups.values()].map(g=>{let cap=g.courseId?Math.min(g.hours,Math.floor((courseDayMax-(courseUsed.get(g.courseId)||0))/60)):g.hours;const sizes=[];while(cap>0){const s=Math.min(blockMax,cap);sizes.push(s);cap-=s;}return {...g,sizes};});
      const blocks=[];let planned=0;for(let round=0;planned<budget&&plans.some(g=>g.sizes[round]);round++)for(const g of plans){if(planned>=budget)break;const s=Math.min(g.sizes[round]||0,budget-planned);if(s>0){blocks.push({key:g.key,size:s,urgent:g.urgent,courseId:g.courseId});planned+=s;}}
      // Choose hours block by block: urgent courses take the earliest gap; others go to the least-loaded period (morning → evening → afternoon on ties).
      const chosen=new Map();
      const keyAt=h=>chosen.has(h)?chosen.get(h):studies.find(s=>s.start<h+60&&s.end>h)?.key;
      const fits=(b,h)=>{for(let i=0;i<b.size;i++)if(!hourSet.has(h+i*60)||chosen.has(h+i*60))return false;
        let n=b.size;for(let x=h-60;keyAt(x)===b.key&&b.courseId;x-=60)n++;for(let x=h+b.size*60;keyAt(x)===b.key&&b.courseId;x+=60)n++;
        if(b.courseId&&n*60>courseRunMax)return false;
        if(chainMax!==Infinity){let m=b.size;for(let x=h-60;keyAt(x)!==undefined;x-=60)m++;for(let x=h+b.size*60;keyAt(x)!==undefined;x+=60)m++;if(m*60>chainMax)return false;}
        return true;};
      for(const queue=[...blocks];queue.length;){
        const b=queue.shift(),starts=hours.filter(h=>fits(b,h));let at;
        if(b.urgent)at=starts[0];else for(const per of byLoad()){at=starts.find(h=>periodOf(h)===per);if(at!==undefined)break;}
        if(at===undefined){if(b.size>1)queue.unshift({...b,size:1},{...b,size:1});continue;}
        for(let i=0;i<b.size;i++)chosen.set(at+i*60,b.key);load[periodOf(at)]+=b.size;
      }
      // Fill strictly in time order so prerequisites, chapter order and the caps all hold.
      const filled=new Set(),lastOf=new Map(),tried=new Set();
      const assign=(h,prefer)=>{
        if(used+60>p.maxStudyMinutes||!free({start:h,end:h+60}))return false;
        const task=pick(h,prefer);if(!task)return false;
        const last=lastOf.get(task.id);
        if(last&&last.endAt===h&&h%1440){last.event.end=time((h+60)%1440);busy.push({start:h,end:h+60,type:'study'});}
        else lastOf.set(task.id,{event:commit(task,h,60)});
        lastOf.get(task.id).endAt=h+60;spend(task,h,60);filled.add(h);
        return true;};
      for(const h of [...chosen.keys()].sort((a,b)=>a-b))assign(h,chosen.get(h));
      // Chosen hours that could not be used (run caps, early deadlines) are made up from the remaining free hours in time order.
      // They follow the same least-loaded-period preference as the blocks, so a make-up hour does not pile onto one part of the day.
      for(let missing=chosen.size-filled.size;missing>0&&used+60<=p.maxStudyMinutes;){
        const spare=hours.filter(h=>!filled.has(h)&&!chosen.has(h)&&!tried.has(h));if(!spare.length)break;
        const rankPer=Object.fromEntries(byLoad().map((per,i)=>[per,i])),h=spare.sort((a,b)=>rankPer[periodOf(a)]-rankPer[periodOf(b)]||a-b)[0];tried.add(h);
        if(assign(h,null)){load[periodOf(h)]+=1;missing--;}
      }
    }
    // Each unplaced task says why: a blocked prerequisite, no continuous gap for a whole task, a deadline inside the window, or simply no room.
    const titleOf=new Map(tasks.map(t=>[t.id,t.title])),windowEnd=stamp(addDays(from,days-1),state.prefs.dayEnd);
    const whyPending=t=>{const blocker=t.prerequisites.find(id=>unique.has(id)&&remaining.get(id)?.left>0);
      if(blocker)return `先備「${String(titleOf.get(blocker)).slice(0,60)}」尚未排完，排完後才能接著安排。`;
      if(t.whole)return `找不到連續 ${t.left/60} 小時的空檔${t.deadline?'（期限前）':''}，請手動安排或調整預估工時。`;
      if(t.deadline&&Date.parse(t.deadline)<=windowEnd)return '期限前可用時段不足（已扣除固定行程、用餐、每日與同科讀書上限及保留空白）。';
      return `規劃的 ${days} 天內可用時段不足，可提高每日讀書上限或之後再排。`;};
    const pending=[...remaining.values()].filter(t=>t.left>0).map(t=>({id:t.id,title:t.title,minutes:t.left,reason:whyPending(t)}));
    events.sort((a,b)=>a.date.localeCompare(b.date)||minutes(a.start)-minutes(b.start));
    reservedFlex.sort((a,b)=>a.date.localeCompare(b.date)||minutes(a.start)-minutes(b.start));
    return {from,to:addDays(from,days-1+(state.prefs.dayEnd>1440?1:0)),endAt:stamp(addDays(from,days-1),state.prefs.dayEnd),events,pending,warnings,reservedFlex,replacedIds:[...replaced]};
  }
  // Move one unfinished study slot to the next free whole-hour gap, keeping meals, fixed events and one 30-minute daily gap intact.
  function rescheduleStudySlot(state,eventId,now=Date.now(),options={}){
    validate(state);
    const old=state.events.find(e=>e.id===eventId);
    if(!old||old.type!=='study'||old.completed||!old.start||!old.end)return {ok:false,reason:'只能移動尚未完成且有起訖時間的讀書時段。'};
    const length=Math.max(60,Math.ceil((minutes(old.end)-minutes(old.start))/60)*60),p=state.prefs;
    const chainMax=options.maxRunMinutes?Math.max(length,Math.floor(options.maxRunMinutes/60)*60):Infinity;
    const courseRunMax=Math.max(60,Math.floor((options.maxCourseRunMinutes||120)/60)*60),courseDayMax=Math.max(60,Math.floor((options.maxCourseDailyMinutes||180)/60)*60),course=old.courseId||null;
    if(course&&length>Math.min(courseRunMax,courseDayMax))return {ok:false,reason:'這段讀書超過同科單次 '+courseRunMax/60+' 小時上限，請先拆成較短的時段。'};
    const draft=JSON.parse(JSON.stringify(state));draft.events=draft.events.filter(e=>e.id!==eventId);
    // Older versions wrote a 30-minute "讀書後休息" card after each run. New moves never add one; a leftover one behind the moved slot is dropped.
    const isPlanRest=e=>e.source==='plan'&&e.type==='rest'&&e.title==='讀書後休息';
    const orphan=draft.events.find(e=>isPlanRest(e)&&e.date===old.date&&e.start===old.end);
    if(orphan){draft.events=draft.events.filter(e=>e!==orphan);draft.tombstones=[...new Set([...draft.tombstones,orphan.id])];}
    const deadline=options.deadline||(old.courseId?courseDeadline(state,old.courseId).at:null),from=Math.max(now,stamp(old.date,minutes(old.end))),days=options.days||7;
    for(let index=0;index<days;index++){
      const date=addDays(dateKey(new Date(from)),index),nextDate=addDays(date,1),limit=Math.min(p.dayEnd,1440+p.dayStart);
      const rows=[...forDay(draft,date).map(e=>({e,offset:0})),...(p.dayEnd>1440?forDay(draft,nextDate).map(e=>({e,offset:1440})):[])].filter(x=>x.e.start).map(x=>({event:x.e,start:minutes(x.e.start)+x.offset,end:minutes(x.e.end)+x.offset,type:x.e.type}));
      const busy=[...rows,{start:1435,end:1440,type:'boundary'}];
      const used=rows.filter(r=>r.type==='study'&&r.start>=p.dayStart&&r.start<limit).reduce((n,r)=>n+r.end-r.start,0);
      if(used+length>p.maxStudyMinutes)continue;
      const courseDay=course?rows.filter(r=>r.type==='study'&&r.event.courseId===course&&r.start>=p.dayStart&&r.start<limit).reduce((n,r)=>n+r.end-r.start,0):0;
      if(course&&courseDay+length>courseDayMax)continue;
      for(let start=Math.ceil(p.dayStart/60)*60;start+length<=limit;start+=60){
        const end=start+length;if(stamp(date,start)<from||deadline&&stamp(date,end)>Date.parse(deadline))continue;
        // A legacy after-study rest sitting exactly here may be taken over; it is removed when the move is saved.
        const joinRest=rows.find(r=>isPlanRest(r.event)&&r.start===start&&rows.some(x=>x.type==='study'&&x.end===start));
        const blockers=busy.filter(b=>b!==joinRest);
        if(blockers.some(b=>overlaps({start,end},b)))continue;
        if(chainMax!==Infinity){let chain=length;for(let at=start,prev;(prev=rows.find(r=>r.type==='study'&&r.end===at));at=prev.start)chain+=prev.end-prev.start;for(let at=end,next;(next=rows.find(r=>r.type==='study'&&r.start===at));at=next.end)chain+=next.end-next.start;if(chain>chainMax)continue;}
        let joined=false;
        if(course){let same=length;for(let at=start,prev;(prev=rows.find(r=>r.type==='study'&&r.end===at&&r.event.courseId===course));at=prev.start){same+=prev.end-prev.start;joined=true;}for(let at=end,next;(next=rows.find(r=>r.type==='study'&&r.start===at&&r.event.courseId===course));at=next.end)same+=next.end-next.start;if(same>courseRunMax)continue;}
        else joined=rows.some(r=>r.type==='study'&&r.end===start);
        // The day must still keep one continuous 30-minute gap (or an existing flex block).
        const taken=[...blockers,{start,end}];
        let flexOk=rows.some(r=>r.type==='flex'&&r.end-r.start>=30&&stamp(date,r.end)>now);
        for(let s=Math.ceil(p.dayStart/30)*30;!flexOk&&s+30<=limit;s+=30)if(stamp(date,s)>=now&&!taken.some(b=>overlaps({start:s,end:s+30},b)))flexOk=true;
        if(!flexOk)continue;
        const slotDate=addDays(date,Math.floor(start/1440)),moved={...old,date:slotDate,start:time(start%1440),end:time(end%1440),updatedAt:Math.max(now,(old.updatedAt||0)+1)};
        const nextState=draft;nextState.events.push(moved);
        if(joinRest){nextState.events=nextState.events.filter(e=>e.id!==joinRest.event.id);nextState.tombstones=[...new Set([...nextState.tombstones,joinRest.event.id])];}
        validate(nextState);
        const reason='臨時有事，改到原時段之後第一個整點空檔；避開課表與既有行程，'+(joined?'接在前一段讀書後連讀，':'')+'遵守同科連讀與每日上限，並保留每日至少 30 分鐘空白彈性時間。';
        return {ok:true,oldSlot:{date:old.date,start:old.start,end:old.end},newSlot:{date:slotDate,start:moved.start,end:moved.end},addedRest:null,reason,nextState};
      }
    }
    return {ok:false,reason:days+' 天內找不到可放 '+length/60+' 小時讀書的空檔（需避開課表與既有行程、遵守每日讀書上限，並保留每日空白彈性時間）'+(deadline?'，或已超過期限':'')+'。'};
  }
  function applyCoursePlan(state,plan,courseId,now,idFactory){
    const out=JSON.parse(JSON.stringify(state));
    const removed=out.events.filter(e=>e.source==='plan'&&e.courseId===courseId&&e.date>=plan.from&&e.date<=plan.to&&(!plan.endAt||!e.start||stamp(e.date,minutes(e.start))<plan.endAt)&&!retainPlan(e,now));
    out.events=out.events.filter(e=>!removed.includes(e));out.tombstones=[...new Set([...out.tombstones,...removed.map(e=>e.id)])];
    for(const e of plan.events){if(e.courseId!==courseId)throw Error('排程含其他課程，請重新預覽');out.events.push({...e,id:idFactory(),updatedAt:now});}
    return validate(out);
  }
  function merge(local,remote){
    if(!remote)return validate(local);
    const out=JSON.parse(JSON.stringify(remote));const tombstones=new Set([...(remote.tombstones||[]),...(local.tombstones||[])]);
    for(const kind of ['events','courses','studyCourses']){const rows=new Map((remote[kind]||[]).map(x=>[x.id,x]));for(const row of local[kind]||[]){const old=rows.get(row.id);if(old&&!values.equal(old,row)&&old.updatedAt===row.updatedAt)throw Error('行程有同版本衝突');if(!old||(row.updatedAt||0)>=(old.updatedAt||0))rows.set(row.id,row);}out[kind]=[...rows.values()].filter(x=>!tombstones.has(x.id));}
    out.tombstones=[...tombstones];out.prefs=local.prefs;out.deadlines=mergeDeadlines(local,remote);const tags=mergeTimerTags(local.timerTags,remote.timerTags);if(tags!==undefined)out.timerTags=tags;for(const key of ['academicMarks','calendarPrefs','uiPrefs','reminderPrefs']){const value=mergeSetting(local,remote,key);if(value!==undefined)out[key]=value;}return validate(out);
  }
  function remainingMinutes(state,id,total){return Math.max(0,total-state.events.filter(e=>e.taskId===id&&e.source==='plan'&&e.type==='study'&&e.completed&&e.start).reduce((n,e)=>n+minutes(e.end)-minutes(e.start),0));}
  function mergeDeadlines(local,remote,base){
    const out={...(remote?.deadlines||{})};
    for(const [id,value] of Object.entries(local.deadlines||{})){
      const other=remote?.deadlines?.[id],before=base?.deadlines?.[id];
      if(base&&other&&!values.equal(other,before)&&!values.equal(value,before)&&!values.equal(value,other))throw Error('同一課程的期限在兩個裝置都有修改');
      if(!other||value.updatedAt>other.updatedAt)out[id]=value;
      else if(value.updatedAt===other.updatedAt&&!values.equal(value,other))throw Error('各科期限有同版本衝突');
    }
    return out;
  }
  function mergeSetting(local,remote,key,base){
    const a=local?.[key],b=remote?.[key],before=base?.[key];if(a===undefined)return b;if(b===undefined)return a;
    if(key==='uiPrefs'||key==='reminderPrefs'){const av=a.updatedAt||0,bv=b.updatedAt||0;if(av===bv)return values.canonical(a)>=values.canonical(b)?a:b;return av>bv?a:b;}
    if(base&&!values.equal(a,b)&&!values.equal(a,before)&&!values.equal(b,before))throw Error('校曆設定在兩個裝置都有修改');
    if((a.updatedAt||0)===(b.updatedAt||0)&&!values.equal(a,b))throw Error('校曆設定有同版本衝突');return (a.updatedAt||0)>=(b.updatedAt||0)?a:b;
  }
  function reschedule(state,id,original,date,start,end,now,newId){
    const out=JSON.parse(JSON.stringify(state)),course=out.courses.find(c=>c.id===id);
    if(!course||!forDay(out,original).some(c=>c.source==='course'&&c.id===id+'@'+original))throw Error('原日期沒有這門課，請確認星期或停課紀錄');
    day(date);course.exceptions.push(original);course.updatedAt=Math.max(now,(course.updatedAt||0)+1);
    out.events.push({id:newId,title:course.title+'（調課）',code:normalizeCourseCode(course.code||''),professor:course.professor||'',room:course.room||'',linkedCourseId:course.linkedCourseId||'',type:'class',source:'user',date,start,end,importance:0,includeCalendar:false,includeMatrix:false,completed:false,updatedAt:now,rescheduledFrom:{courseId:id,date:original}});
    return validate(out);
  }
  const MATRIX_BAND=28,MATRIX_ROW=39,MATRIX_COMPACT=480;
  function matrixQuadrant(e,now,capacity){const p=priority(e,now,capacity);return (p.urgency>=50?1:0)+(p.importance<50?2:0);}
  function matrixSize(items,width,now=Date.now(),opts={}){
    const min=opts.minHalf||(width<MATRIX_COMPACT?120:170);
    // Exact placement may overlap labels, so the height no longer depends on how many there are.
    if(opts.exact)return {height:min*2,split:min};
    const counts=[0,0,0,0];for(const e of items)counts[matrixQuadrant(e,now,opts.capacity)]++;
    const half=n=>Math.max(min,MATRIX_BAND+Math.ceil(n*MATRIX_ROW*(opts.rowScale||1))+12);
    const top=half(Math.max(counts[0],counts[1])),bottom=half(Math.max(counts[2],counts[3]));
    return {height:top+bottom,split:top};
  }
  // Inverse of the vertical layout: label top y -> importance (5-point steps).
  function matrixImportanceAt(y,height,split){
    const h=34,snap=v=>Math.round(v/5)*5;
    if(y+h/2<split){const a=MATRIX_BAND,b=split-4-h;return Math.max(50,Math.min(100,snap(100-50*(y-a)/Math.max(1,b-a))));}
    const a=split+4,b=height-MATRIX_BAND-h;return Math.max(0,Math.min(45,snap(50-50*(y-a)/Math.max(1,b-a))));
  }
  // Inverse of the horizontal layout: label left x -> urgency (5-point steps), kept on its side of the midline.
  function matrixUrgencyAt(x,width,w){
    const right=x+w/2>=width/2,xmin=right?width/2+5:4,xmax=(right?width-4:width/2-5)-w,t=Math.max(0,Math.min(1,(x-xmin)/Math.max(1,xmax-xmin)));
    const v=Math.round(((right?50:0)+50*t)/5)*5;return right?Math.max(50,Math.min(100,v)):Math.max(0,Math.min(45,v));
  }
  // Labels whose starts would hide each other form a cluster. Clusters of 2–3 are
  // fanned out (down-right) so every label's dot and first characters stay visible;
  // clusters of mergeAt+ become one label with a count. rank: higher = drawn on top.
  function stackMatrix(points,rank,{width,height,split,dx=12,dy=26,mergeAt=4,merge=true}){
    const near=(a,b)=>Math.abs(a.x-b.x)<40&&Math.abs(a.y-b.y)<24&&(a.y<split)===(b.y<split)&&(a.x+a.w/2<width/2)===(b.x+b.w/2<width/2);
    const parent=points.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)if(near(points[i],points[j]))parent[find(i)]=find(j);
    const groups=new Map();points.forEach((p,i)=>{const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(p);});
    const entries=[];
    for(const members of groups.values()){
      members.sort((a,b)=>rank(b.id)-rank(a.id)||String(a.id).localeCompare(String(b.id)));
      const base=members[0];
      if(merge&&members.length>=mergeAt)entries.push({ids:members.map(m=>m.id),x:base.x,y:base.y,w:Math.min(base.w+40,width/2-9),h:base.h,z:rank(base.id),count:members.length});
      else members.forEach((m,k)=>entries.push({ids:[m.id],x:m.x,y:m.y,w:m.w,h:m.h,z:rank(base.id)-k/10,count:1}));
    }
    // Place from the top layer down; each label's dot + first characters (its "start")
    // must not sit under a label above it, so nudge it to the nearest free spot.
    const startBox=(x,y)=>({x:x+2,y:y+9,w:40,h:16}),hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
    const steps=[];for(let ky=-5;ky<=5;ky++)for(const kx of [0,1,-1,2,-2,4,-4,6,-6,9,-9,13,-13])steps.push([kx*dx,ky*dy]);steps.sort((a,b)=>Math.abs(a[0])+Math.abs(a[1])-Math.abs(b[0])-Math.abs(b[1]));
    const out=[];
    for(const e of entries.sort((a,b)=>b.z-a.z)){
      const top=e.y<split,right=e.x+e.w/2>=width/2,ymin=top?MATRIX_BAND:split+4,ymax=(top?split-4:height-MATRIX_BAND)-e.h,xmin=right?width/2+5:4,xmax=(right?width-4:width/2-5)-e.w;
      let best=null;
      for(const [sx,sy] of steps){const x=Math.max(xmin,Math.min(Math.max(xmin,xmax),e.x+sx)),y=e.y+sy;if(y<ymin||y>ymax)continue;if(!out.some(o=>hit(startBox(x,y),o))){best=[x,y];break;}}
      if(best){e.x=best[0];e.y=best[1];}else e.hidden=true;
      out.push(e);
    }
    return out.sort((a,b)=>a.z-b.z);
  }
  // Exact layout + stacking; grows the plot until every label's start is visible.
  function matrixView(items,width,now=Date.now(),opts={},rank=()=>0,stackOpts={}){
    let minHalf=opts.minHalf||(width<MATRIX_COMPACT?120:170),size,entries;
    for(let i=0;i<8;i++){size=matrixSize(items,width,now,{...opts,minHalf});const points=layoutMatrix(items,width,size.height,now,size.split,{...opts,minHalf});
      entries=stackMatrix(points,rank,{width,height:size.height,split:size.split,...stackOpts});if(!entries.some(e=>e.hidden))break;minHalf+=40;}
    return {size,entries};
  }
  // Size + layout, growing the halves until every label has a free spot.
  function fitMatrix(items,width,now=Date.now(),opts={}){
    let scale=opts.rowScale||1,size,points;
    for(let i=0;i<6;i++){size=matrixSize(items,width,now,{...opts,rowScale:scale});points=layoutMatrix(items,width,size.height,now,size.split,opts);if(!points.some(p=>p.overflow))break;scale*=1.3;}
    return {size,points};
  }
  function layoutMatrix(items,width,height,now=Date.now(),split=height/2,opts={}){
    const placed=[],cap=opts.capacity,compact=opts.compact??width<MATRIX_COMPACT,h=34,stack=[0,0,0,0];
    const ordered=compact?[...items].sort((a,b)=>priority(b,now,cap).urgency-priority(a,now,cap).urgency):items;
    for(const e of ordered){const p=priority(e,now,cap),q=matrixQuadrant(e,now,cap),right=q%2===1,top=q<2;
      const w=compact?width/2-9:Math.min(280,Math.max(72,e.title.length*14+44),width/2-12,opts.maxLabel||Infinity);
      const xmin=right?width/2+5:4,xmax=(right?width-4:width/2-5)-w;
      const ymin=top?MATRIX_BAND:split+4,ymax=(top?split-4:height-MATRIX_BAND)-h;
      if(compact){const y=ymin+stack[q]++*(h+5);placed.push({id:e.id,x:xmin,y,w,h,overflow:y>ymax});continue;}
      const level=top?(100-p.importance)/50:(50-p.importance)/50;
      let x=xmin+Math.max(0,Math.min(1,(right?p.urgency-50:p.urgency)/50))*Math.max(0,xmax-xmin),y=Math.max(ymin,Math.min(ymax,ymin+level*(ymax-ymin))),found=false;
      if(opts.exact){placed.push({id:e.id,x,y,w,h,overflow:false});continue;}
      const fits=(x,y)=>!placed.some(a=>x<a.x+a.w+3&&x+w+3>a.x&&y<a.y+a.h+3&&y+h+3>a.y);
      found=fits(x,y);
      const originalY=y;
      for(let shift=h+5;shift<=height&&!found;shift+=h+5)for(const cy of [originalY+shift,originalY-shift])if(!found&&cy>=ymin&&cy<=ymax&&fits(x,cy)){y=cy;found=true;}
      if(!found){for(let cy=ymin;cy<=ymax&&!found;cy+=6)for(let cx=xmin;cx<=xmax&&!found;cx+=12)if(fits(cx,cy)){x=cx;y=cy;found=true;}}
      placed.push({id:e.id,x,y,w,h,overflow:!found});
    }
    return placed;
  }
  function cancelClass(state,id,date,now){
    const out=JSON.parse(JSON.stringify(state)),c=out.courses.find(c=>c.id===id);
    if(!c||!forDay(out,date).some(e=>e.source==='course'&&e.id===id+'@'+date))throw Error('這一天沒有這門固定課程，請核對日期與停課紀錄');
    c.exceptions.push(date);c.updatedAt=Math.max(now,(c.updatedAt||0)+1);return validate(out);
  }
  function undoClassChange(state,id,date,now){
    const out=JSON.parse(JSON.stringify(state)),c=out.courses.find(c=>c.id===id);if(!c||!c.exceptions.includes(date))throw Error('找不到這筆停課紀錄');
    const removed=out.events.filter(e=>e.rescheduledFrom?.courseId===id&&e.rescheduledFrom.date===date);
    out.events=out.events.filter(e=>!removed.includes(e));out.tombstones=[...new Set([...out.tombstones,...removed.map(e=>e.id)])];c.exceptions=c.exceptions.filter(x=>x!==date);c.updatedAt=Math.max(now,(c.updatedAt||0)+1);return validate(out);
  }
  function markStudy(state,id,completed,now){const out=JSON.parse(JSON.stringify(state)),e=out.events.find(e=>e.id===id);if(!e||e.type!=='study')throw Error('找不到讀書時段');e.completed=completed;e.manualIncomplete=!completed;e.updatedAt=Math.max(now,(e.updatedAt||0)+1);return validate(out);}
  function unfinished(state,now=Date.now()){return state.events.filter(e=>['study','task','assignment','report','exam','meeting'].includes(e.type)&&status(e,now)==='未完成');}
  function deadlineEvents(state,courses={}){return Object.entries(state.deadlines||{}).filter(([id,d])=>d.at&&courses[id]&&!courseDeadline(state,id).event).map(([id,d])=>({id:'deadline:'+id,courseId:id,title:courses[id].title+'・考試／複習期限',date:dateKey(new Date(d.at)),type:'exam',source:'deadline',deadline:d.at,deadlineOnly:true,importance:DEFAULT_IMPORTANCE.exam,includeCalendar:true,completed:false}));}
  function fullForDay(state,date,courses={}){const rows=forDay(state,date),ids=new Set(rows.map(e=>e.id));return [...rows,...calendarForDay(state,date,courses).filter(e=>!ids.has(e.id))];}
  function weekStart(date){return addDays(date,-day(date).getDay());}
  function courseSummary(c){return [normalizeCourseCode(c.code)||'未填課號',c.title,c.professor||'未填教授',c.room||'未填地點','週'+['日','一','二','三','四','五','六'][c.weekday]+' '+c.start+'–'+c.end].join('｜');}
  function timetable(courses){
    const out=[];for(const c of courses){const start=Math.max(480,minutes(c.start)),end=Math.min(1320,minutes(c.end));if(end>start)out.push({id:c.id,day:c.weekday,top:(start-480)*TIMETABLE_HOUR/60,height:(end-start)*TIMETABLE_HOUR/60,lane:0,lanes:1});}
    for(let d=0;d<7;d++){const rows=out.filter(x=>x.day===d).sort((a,b)=>a.top-b.top);let group=[],end=-1;const finish=()=>{const lanes=Math.max(1,...group.map(x=>x.lane+1));group.forEach(x=>x.lanes=lanes);};for(const row of rows){if(row.top>=end){finish();group=[];end=-1;}let lane=0;while(group.some(x=>x.lane===lane&&x.top+x.height>row.top))lane++;row.lane=lane;group.push(row);end=Math.max(end,row.top+row.height);}finish();}return out;
  }
  function dayEnd(start,end){const n=minutes(end);return n<=start&&n<=360?n+1440:n;}
  function weeklyLayout(items,startMin=480,endMin=1320){
    const timed=[],outside=[];
    for(const item of items){if(!item.start||!item.end||item.deadlineOnly){outside.push(item);continue;}const a=minutes(item.start),b=minutes(item.end),start=Math.max(startMin,a),end=Math.min(endMin,b);if(end<=start){outside.push(item);continue;}timed.push({item,id:item.id,date:item.date,top:(start-startMin)*TIMETABLE_HOUR/60,height:(end-start)*TIMETABLE_HOUR/60,lane:0,lanes:1,clippedBefore:a<startMin,clippedAfter:b>endMin});}
    for(const date of new Set(timed.map(r=>r.date))){const rows=timed.filter(r=>r.date===date).sort((a,b)=>a.top-b.top||b.height-a.height||a.id.localeCompare(b.id));let group=[],end=-1;const finish=()=>{const lanes=Math.max(1,...group.map(r=>r.lane+1));for(const row of group)row.lanes=lanes;};for(const row of rows){if(row.top>=end){finish();group=[];end=-1;}let lane=0;while(group.some(r=>r.lane===lane&&r.top+r.height>row.top))lane++;row.lane=lane;group.push(row);end=Math.max(end,row.top+row.height);}finish();}
    return {timed,outside};
  }
  function weeklyFreeSlots(state,from){
    validate(state);day(from);const out=[];
    for(let i=0;i<7;i++){const date=addDays(from,i),p=state.prefs,end=Math.min(p.dayEnd,1440+p.dayStart),busy=[{start:1435,end:1440}];
      for(const offset of [0,1440])if(offset===0||end>1440)for(const e of forDay(state,addDays(date,offset/1440)))if(e.start)busy.push({start:minutes(e.start)+offset,end:minutes(e.end)+offset});
      const clipped=busy.filter(e=>e.start<end&&e.end>p.dayStart).map(e=>({start:Math.max(e.start,p.dayStart),end:Math.min(e.end,end)})).sort((a,b)=>a.start-b.start),gaps=[];let cursor=p.dayStart;
      for(const b of clipped){if(b.start>cursor)gaps.push({start:cursor,end:b.start});cursor=Math.max(cursor,b.end);}if(cursor<end)gaps.push({start:cursor,end});
      const slots=gaps.map(g=>({date:addDays(date,Math.floor(g.start/1440)),start:time(g.start%1440),end:time(g.end%1440),minutes:g.end-g.start}));out.push({date,slots,minutes:slots.reduce((n,x)=>n+x.minutes,0)});
    }return out;
  }
  // Undo or clear automatic plan rows that have not started yet; retainPlan keeps completed, manualIncomplete and started/past rows.
  function clearPlanEvents(state,options={}){
    const out=JSON.parse(JSON.stringify(state)),ids=options.ids?new Set(options.ids):null,now=Number.isFinite(options.now)?options.now:Date.now();
    const scoped=ids||options.from||options.to;
    const hit=e=>scoped&&e.source==='plan'&&!retainPlan(e,now)&&!['exam','assignment','report','class','holiday','meeting'].includes(e.type)&&(ids?ids.has(e.id):(!options.from||e.date>=options.from)&&(!options.to||e.date<=options.to)&&(!options.endAt||!e.start||stamp(e.date,minutes(e.start))<options.endAt));
    const removed=(out.events||[]).filter(hit);
    out.events=(out.events||[]).filter(e=>!removed.includes(e));
    out.tombstones=[...new Set([...(out.tombstones||[]),...removed.map(e=>e.id)])];
    const restFlexCount=removed.filter(e=>['rest','flex'].includes(e.type)).length;
    return {state:validate(out),removedCount:removed.length,studyCount:removed.length-restFlexCount,restFlexCount};
  }
  // Undo as a forward edit so sync keeps it: changed rows come back with a newer updatedAt,
  // rows added since the snapshot are tombstoned, and deleted rows return under fresh ids.
  function restoreSnapshot(before,after,now=Date.now(),newId=()=>crypto.randomUUID()){
    const out=JSON.parse(JSON.stringify(after)),dead=new Set(after.tombstones||[]),remap=new Map();out.tombstones=[...(out.tombstones||[])];
    for(const kind of ['events','courses'])for(const row of before[kind]||[])if(dead.has(row.id)&&!(after[kind]||[]).some(x=>x.id===row.id))remap.set(row.id,newId());
    const fix=row=>{const r=JSON.parse(JSON.stringify(row));if(remap.has(r.id))r.id=remap.get(r.id);if(r.taskId&&remap.has(r.taskId))r.taskId=remap.get(r.taskId);if(r.rescheduledFrom?.courseId&&remap.has(r.rescheduledFrom.courseId))r.rescheduledFrom.courseId=remap.get(r.rescheduledFrom.courseId);return r;};
    for(const kind of ['events','courses']){
      const current=new Map((after[kind]||[]).map(x=>[x.id,x])),kept=new Set((before[kind]||[]).map(x=>x.id)),rows=[];
      for(const row of before[kind]||[]){const now_=current.get(row.id),r=fix(row);if(now_&&values.equal(now_,r)){rows.push(now_);continue;}r.updatedAt=Math.max(now,(now_?.updatedAt||0)+1);rows.push(r);}
      for(const row of current.values())if(!kept.has(row.id))out.tombstones.push(row.id);
      out[kind]=rows;
    }
    out.tombstones=[...new Set(out.tombstones)];
    return validate(out);
  }
  const api={matrixView,stackMatrix,fitMatrix,MANUAL_URGENCY_LIMIT,matrixUrgencyAt,matrixImportanceAt,IMPORTANCE_LEVELS,gradeWeightImportance,matrixSize,eventConceptIds,completeStudyForConcept,syncCompletedStudyEvents,restoreSnapshot,statusBadge,clearPlanEvents,rescheduleStudySlot,eventTasks,ALWAYS_CALENDAR,validTagId,validTagCourse,mergeTimerTags,autoCompletePastExams,eventVisibility,DEFAULT_REMINDERS,reminderPrefs,weeklyLayout,weeklyFreeSlots,dayEnd,normalizeCourseCode,mergeSetting,DEFAULT_IMPORTANCE,eventDeadline,courseDeadline,groupAgenda,applyCoursePlan,TIMETABLE_HOUR,courseSummary,dateKey,day,addDays,minutes,time,blank,validate,forDay,isCalendarEvent,calendarForDay,status,retainPlan,priority,matrix,createPlan,merge,remainingMinutes,mergeDeadlines,reschedule,layoutMatrix,cancelClass,undoClassChange,markStudy,unfinished,deadlineEvents,fullForDay,weekStart,timetable};scope.BlanktimePlannerCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
