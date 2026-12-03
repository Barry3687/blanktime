(function(s){'use strict';
 const P=s.BlanktimePlannerCore||(typeof module!=='undefined'?require('./planner-core.js'):null);
 const R=s.BlanktimeRemindersCore||(typeof module!=='undefined'?require('./reminders-core.js'):null);
 const escape=value=>String(value??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
 const compact=value=>value.replace(/[-:]/g,'');
 const utc=at=>new Date(at).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 function fold(line){const out=[];let chunk='',bytes=0;for(const ch of line){const n=new TextEncoder().encode(ch).length;if(bytes+n>75){out.push(chunk);chunk=' ';bytes=1;}chunk+=ch;bytes+=n;}out.push(chunk);return out.join('\r\n');}
 const assignment=e=>['assignment','report'].includes(e.type);
 const important=e=>assignment(e)||e.type==='exam';
 const minutesDuration=n=>n>0&&n%1440===0?'-P'+(n/1440)+'D':n>0?'-PT'+n+'M':'PT0M';
 const calendarHeader=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Blanktime//Calendar Export//ZH-TW','CALSCALE:GREGORIAN'];
 const serialize=lines=>[...lines,'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
 function alarmLines(trigger,related=''){return ['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:留白日程提醒','TRIGGER'+related+':'+trigger,'END:VALARM'];}
 function externalDates(event){
  const due=!!event.deadline&&(!event.start||important(event));
  if(due){const start=R.eventTime({...event,type:important(event)?event.type:'assignment'});return {start:utc(start),end:utc(start+300000),allDay:false};}
  if(event.start)return {start:utc(event.date+'T'+event.start+':00+08:00'),end:utc(event.date+'T'+event.end+':00+08:00'),allDay:false};
  return {start:compact(event.date),end:compact(P.addDays(event.date,1)),allDay:true};
 }
 function googleCalendarUrl(event){
  const d=externalDates(event),url=new URL('https://calendar.google.com/calendar/render');
  url.search=new URLSearchParams({action:'TEMPLATE',text:event.title,dates:d.start+'/'+d.end,ctz:'Asia/Taipei',details:event.note||'',location:event.room||event.location||''});
  return url.href;
 }
 function generateSingleEventIcs(event,reminderPrefs,now=Date.now()){
  const prefs=P.reminderPrefs(reminderPrefs),d=externalDates(event),kind=d.allDay?';VALUE=DATE':'';
  const lines=[...calendarHeader,'BEGIN:VEVENT','UID:'+escape(event.id)+'@blanktime','DTSTAMP:'+utc(now),'SUMMARY:'+escape(event.title),'DTSTART'+kind+':'+d.start,'DTEND'+kind+':'+d.end];
  if(event.note)lines.push('DESCRIPTION:'+escape(event.note));
  if(event.room||event.location)lines.push('LOCATION:'+escape(event.room||event.location));
  const lead=R.leadMinutes(event,prefs);
  if(!event.completed&&lead!==null){const at=R.eventTime(event);lines.push(...(d.allDay&&Number.isFinite(at)?alarmLines(utc(at-lead*60000),';VALUE=DATE-TIME'):alarmLines(minutesDuration(lead))));}
  return serialize([...lines,'END:VEVENT']);
 }
 function generateAssignmentTodosIcs(state,reminderPrefs,now=Date.now()){
  const prefs=P.reminderPrefs(reminderPrefs),lines=[...calendarHeader];
  for(const e of (state.events||[]).filter(x=>assignment(x)&&!x.completed)){
   const at=R.eventTime(e);if(!Number.isFinite(at))continue;
   lines.push('BEGIN:VTODO','UID:'+escape(e.id)+'-todo@blanktime','DTSTAMP:'+utc(now),'SUMMARY:'+escape(e.title),'DUE:'+utc(at),'DESCRIPTION:'+escape(e.note||''),'STATUS:NEEDS-ACTION');
   if(prefs.assignmentEnabled)lines.push(...alarmLines(minutesDuration(prefs.assignmentLeadMinutes),';RELATED=END'));
   lines.push('END:VTODO');
  }
  return serialize(lines);
 }
 function formatAssignmentsForReminders(events){
  const format=Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',dateStyle:'short',timeStyle:'short'});
  return events.filter(e=>assignment(e)&&!e.completed).map(e=>'- '+e.title+'（截止 '+format.format(R.eventTime(e))+'，台北時間）'+(e.note?'\n  '+e.note.replace(/\n/g,'\n  '):'')).join('\n');
 }
 function generate(state,courses={},now=Date.now(),{reminderPrefs,importantOnly=false}={}){
  P.validate(state);const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Blanktime//Calendar Export//ZH-TW','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-TIMEZONE:Asia/Taipei','BEGIN:VTIMEZONE','TZID:Asia/Taipei','BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:+0800','TZOFFSETTO:+0800','TZNAME:CST','END:STANDARD','END:VTIMEZONE'];
  const prefs=reminderPrefs===undefined?null:P.reminderPrefs(reminderPrefs);
  const alarm=(event,allDay=false)=>{
   if(event.completed)return;
   if(!prefs){if(important(event))for(const trigger of ['-P1D','-PT1H'])lines.push(...alarmLines(trigger));return;}
   const lead=R.leadMinutes(event,prefs),at=R.eventTime(event);
   if(lead!==null)lines.push(...(allDay&&Number.isFinite(at)?alarmLines(utc(at-lead*60000),';VALUE=DATE-TIME'):alarmLines(minutesDuration(lead))));
  };
  const start=(id,title)=>lines.push('BEGIN:VEVENT','UID:'+escape(id)+'@blanktime','DTSTAMP:'+utc(now),'SUMMARY:'+escape(title));
  const meta=e=>{if(e.room)lines.push('LOCATION:'+escape(e.room));const description=[e.code?'課號：'+P.normalizeCourseCode(e.code):'',e.professor?'教授：'+e.professor:'',e.note||''].filter(Boolean).join('\n');if(description)lines.push('DESCRIPTION:'+escape(description));};
  for(const c of importantOnly?[]:state.courses){const first=P.addDays(c.from,(c.weekday-P.day(c.from).getDay()+7)%7);if(first>c.to)continue;start('course-'+c.id,c.title);lines.push('DTSTART;TZID=Asia/Taipei:'+compact(first+'T'+c.start)+ '00','DTEND;TZID=Asia/Taipei:'+compact(first+'T'+c.end)+'00','RRULE:FREQ=WEEKLY;UNTIL='+utc(c.to+'T'+c.end+':00+08:00'));
   const except=new Set(c.exceptions);if(c.skipHolidays)for(const e of state.events)if(e.type==='holiday')except.add(e.date);
   const dates=[...except].filter(d=>d>=first&&d<=c.to&&P.day(d).getDay()===c.weekday).sort();if(dates.length)lines.push('EXDATE;TZID=Asia/Taipei:'+dates.map(d=>compact(d+'T'+c.start)+'00').join(','));meta(c);if(prefs)alarm({...c,type:'class',date:first});lines.push('END:VEVENT');}
  const legacy=P.deadlineEvents(state,courses);
  for(const e of [...state.events,...legacy]){if(importantOnly&&!important(e))continue;if(['rest','flex','holiday'].includes(e.type)||!(e.type==='class'||e.type==='study'||P.isCalendarEvent(e)))continue;
   const separateDeadline=!!(e.deadline&&e.start&&Date.parse(e.deadline)!==Date.parse(e.date+'T'+e.start+':00+08:00'));
   const add=(id,due=false)=>{start(id,e.title+(due?'（截止）':''));if(due||!e.start&&e.deadline){const at=e.deadline;const date=new Date(R.eventTime({...e,type:'assignment',deadline:at})),local=new Date(date.getTime()+28800000).toISOString().slice(0,19);lines.push('DTSTART;TZID=Asia/Taipei:'+compact(local),'DTEND;TZID=Asia/Taipei:'+compact(new Date(date.getTime()+29100000).toISOString().slice(0,19)));}
    else if(e.start)lines.push('DTSTART;TZID=Asia/Taipei:'+compact(e.date+'T'+e.start)+'00','DTEND;TZID=Asia/Taipei:'+compact(e.date+'T'+e.end)+'00');else lines.push('DTSTART;VALUE=DATE:'+compact(e.date),'DTEND;VALUE=DATE:'+compact(P.addDays(e.date,1)));
    meta(e);if(!separateDeadline||due)alarm(e,!e.start&&!e.deadline);lines.push('END:VEVENT');};
   add(e.id);if(separateDeadline)add(e.id+'-due',true);
  }
  lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
 }

 const unescapeText=value=>value.replace(/\\([nN,;\\])/g,(_,char)=>char.toLowerCase()==='n'?'\n':char);
 const dateLabel=parts=>parts.slice(0,3).join('-');
 const isoWall=parts=>dateLabel(parts)+'T'+parts.slice(3).join(':')+'Z';
 const taipei='Asia/Taipei';
 const clock=new Map();

 function zonedParts(instant, zone) {
  if(!clock.has(zone)){
   const formatter=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
   if(clock.size>=40)clock.clear();
   clock.set(zone,formatter);
  }
  const parts=Object.fromEntries(clock.get(zone).formatToParts(instant).map(x=>[x.type,x.value]));
  return [parts.year.padStart(4,'0'),parts.month,parts.day,parts.hour,parts.minute,parts.second];
 }

 function property(line) {
  const match=/^(?:[^":]|"[^"]*")*:/.exec(line);
  if(!match)return null;
  const [name,...params]=match[0].slice(0,-1).match(/(?:[^;"]|"[^"]*")+/g)||[];
  return {name:name?.toUpperCase(),params:Object.fromEntries(params.map(param=>{
   const at=param.indexOf('=');
   return [param.slice(0,at).toUpperCase(),param.slice(at+1).replace(/^"|"$/g,'')];
  })),value:line.slice(match[0].length)};
 }

 function eventTime(field) {
  const match=/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/i.exec(field?.value||'');
  if(!match)throw Error('日期或時間格式無法辨識');
  const parts=match.slice(1,7).map(v=>v??'00'),wall=Date.parse(isoWall(parts));
  if(!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,19)!==isoWall(parts).slice(0,19))throw Error('日期或時間無效');
  if(!match[4])return {date:dateLabel(parts),minute:null};
  if(field.params.VALUE?.toUpperCase()==='DATE')throw Error('全天日期格式不符');
  const zone=field.params.TZID||taipei;
  let instant=wall;
  if(!match[7]){
   // Re-evaluate the offset after moving from the wall clock to the instant (DST).
   for(let attempt=0;attempt<3;attempt++){
    const delta=wall-Date.parse(isoWall(zonedParts(instant,zone)));
    if(!delta)break;
    instant+=delta;
   }
   if(isoWall(zonedParts(instant,zone))!==isoWall(parts))throw Error('該時區的本地時刻不存在');
  }
  const local=zonedParts(instant,taipei);
  return {date:dateLabel(local),minute:Number(local[3])*60+Number(local[4])+Number(local[5])/60,instant};
 }

 function icsFingerprint(e){return JSON.stringify([e.date,e.start||null,e.end||null,e.title]);}

 function parseIcs(text,now=Date.now()) {
  const events=[],warnings=[],ids=new Set(),slots=new Set();
  let invalid=0,duplicates=0,fields=null,depth=0,count=0;
  function finish(data){
   const title=unescapeText(data.SUMMARY?.value||'').trim().replace(/\s+/g,' ').slice(0,200);
   const label=title||'第 '+count+' 筆事項';
   const warn=message=>warnings.push(label+'：'+message);
   try{
    if(!title)throw Error('缺少標題，已略過');
    const from=eventTime(data.DTSTART),to=data.DTEND?eventTime(data.DTEND):null;
    if(to&&((from.minute===null)!==(to.minute===null)))throw Error('開始與結束時間格式不同');
    if(to&&((from.minute===null&&to.date<=from.date)||(from.minute!==null&&to.instant<=from.instant)))throw Error('結束時間須晚於開始');
    let start=null,end=null;
    if(from.minute!==null){
     const a=Math.floor(from.minute/5)*5;
     const b=Math.min(1435,Math.ceil((to?(to.date===from.date?to.minute:1435):from.minute+30)/5)*5);
     if(to&&to.date>from.date)warn('跨午夜，已保留起始日內的時段');
     if(a<b){start=P.time(a);end=P.time(b);}
     else warn('時段超出 23:55 的可儲存範圍，已改為全天');
    }else if(to&&to.date>P.addDays(from.date,1))warn('跨日全天事項，已保留開始日期');
    if(data.RRULE||data.RDATE||data.EXDATE)warn('重複規則未展開，只預覽檔案中列出的事項');
    const uid=data.UID?.value?.trim();
    const event={title,type:'meeting',source:'user',date:from.date,start,end,importance:P.DEFAULT_IMPORTANCE.meeting,
     includeCalendar:true,includeMatrix:true,completed:false,updatedAt:now,
     note:[unescapeText(data.DESCRIPTION?.value||''),data.LOCATION?.value?'地點：'+unescapeText(data.LOCATION.value):''].filter(Boolean).join('\n').slice(0,500)};
    const slot=icsFingerprint(event);
    event.id='ics:'+encodeURIComponent(uid||slot);
    if(ids.has(event.id)||slots.has(slot)){duplicates++;warn('已存在，略過重複');return;}
    ids.add(event.id);slots.add(slot);events.push(event);
   }catch(error){invalid++;warn(error instanceof RangeError?'時區或日期無法辨識，已略過':error.message);}
  }

  for(const line of String(text??'').replace(/^\uFEFF/,'').replace(/\r?\n[ \t]/g,'').split(/\r?\n/)){
   const item=property(line.trimEnd());
   if(!item)continue;
   const {name,value}=item,component=value.toUpperCase();
   if(name==='BEGIN'&&component==='VEVENT'){
    if(fields){invalid++;warnings.push('事項未正常結束，已略過');}
    fields=Object.create(null);depth=0;count++;continue;
   }
   if(!fields)continue;
   if(name==='END'&&component==='VEVENT'){finish(fields);fields=null;continue;}
   if(name==='BEGIN'){depth++;continue;}
   if(name==='END'){depth=Math.max(0,depth-1);continue;}
   if(!depth)fields[name]=item;
  }
  if(fields){invalid++;warnings.push('最後一筆事項缺少 END:VEVENT，已略過');}
  if(!count)warnings.push('檔案內找不到 VEVENT 行事曆事項');
  return {events,warnings,duplicates,invalid};
 }

 function prepareIcsImport(state,text,type='meeting',now=Date.now()) {
  if(!['meeting','task','exam','assignment'].includes(type))throw Error('請選擇匯入類別');
  const result=parseIcs(text,now),ids=new Set([...state.events,...state.courses,...(state.studyCourses||[])].map(e=>e.id).concat(state.tombstones));
  const slots=new Set(state.events.map(icsFingerprint));
  const events=result.events.filter(e=>{
   if(!ids.has(e.id)&&!slots.has(icsFingerprint(e)))return true;
   result.duplicates++;
   result.warnings.push(e.title+'：已存在，略過重複');
   return false;
  }).map(e=>({...e,type,importance:P.DEFAULT_IMPORTANCE[type]}));
  return {...result,events,nextState:P.validate({...state,events:[...state.events,...events]})};
 }

 const api={parseIcs,prepareIcsImport,escape,fold,generate,googleCalendarUrl,generateSingleEventIcs,generateAssignmentTodosIcs,formatAssignmentsForReminders};
 if(typeof module!=='undefined')module.exports=api;
 else{
  function download(body,filename){
   const url=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');
   a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function todoDownload(events){
   const state=s.BlanktimePlanner.read();
   download(generateAssignmentTodosIcs({events:events||state.events},state.reminderPrefs),'blanktime-todos.ics');
  }
  function eventActions(event,host,status){
   const row=document.createElement('div');row.className='dialog-actions calendar-export-actions';
   const add=(text,click)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=click;row.append(b);};
   const google=document.createElement('a');google.href=googleCalendarUrl(event);google.target='_blank';google.rel='noopener noreferrer';google.textContent='📅 加入 Google 行事曆';row.append(google);
   add('🍎 加入 iOS／Apple 行事曆（.ics）',()=>download(generateSingleEventIcs(event,s.BlanktimePlanner.read().reminderPrefs),'blanktime-event.ics'));
   if(assignment(event)&&!event.completed){
    add('✅ 匯出至待辦（iOS／macOS）',()=>todoDownload([event]));
    add('複製給 iPhone 提醒事項',async()=>{
     const text=formatAssignmentsForReminders([{...event,completed:false}]);
     try{await navigator.clipboard.writeText(text);status.textContent='已複製，可貼到 iPhone 提醒事項或捷徑。';}
     catch{const area=document.createElement('textarea');area.readOnly=true;area.value=text;area.setAttribute('aria-label','手動複製待辦');row.append(area);area.select();}
    });
    const tip=document.createElement('p');tip.className='bt-muted';tip.textContent='可下載 VTODO 給支援匯入的工具，或複製後貼到 iPhone 提醒事項／捷徑。';row.append(tip);
   }
   host.append(row);
  }
  s.BlanktimeICS={...api,eventActions,download,todoDownload};
  for(const id of ['calendar-ics','settings-ics'])document.getElementById(id).onclick=()=>{
   const state=s.BlanktimePlanner.read(),courses=Object.fromEntries(s.BlanktimeLearningUI.catalog().map(c=>[c.courseId,c])),importantOnly=document.getElementById(id+'-scope').value==='important';
   download(generate(state,courses,Date.now(),{reminderPrefs:P.reminderPrefs(state.reminderPrefs),importantOnly}),'blanktime-calendar.ics');
   s.BlanktimeLearningUI.toast('已下載 .ics，可由 Google 或 Apple 行事曆匯入。');
  };
  for(const id of ['calendar-todos','settings-todos'])document.getElementById(id).onclick=()=>todoDownload();
 }
})(typeof window==='undefined'?globalThis:window);
