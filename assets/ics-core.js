(function(s){'use strict';
 const P=s.BlanktimePlannerCore||(typeof module!=='undefined'?require('./planner-core.js'):null);
 const escape=value=>String(value??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
 const compact=value=>value.replace(/[-:]/g,'');
 const utc=at=>new Date(at).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 function fold(line){const out=[];let chunk='',bytes=0;for(const ch of line){const n=new TextEncoder().encode(ch).length;if(bytes+n>75){out.push(chunk);chunk=' ';bytes=1;}chunk+=ch;bytes+=n;}out.push(chunk);return out.join('\r\n');}
 function generate(state,courses={},now=Date.now()){
  P.validate(state);const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Blanktime//Calendar Export//ZH-TW','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-TIMEZONE:Asia/Taipei','BEGIN:VTIMEZONE','TZID:Asia/Taipei','BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:+0800','TZOFFSETTO:+0800','TZNAME:CST','END:STANDARD','END:VTIMEZONE'];
  const alarm=()=>['-P1D','-PT1H'].forEach(trigger=>lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:留白日程提醒','TRIGGER:'+trigger,'END:VALARM'));
  const start=(id,title)=>lines.push('BEGIN:VEVENT','UID:'+escape(id)+'@blanktime','DTSTAMP:'+utc(now),'SUMMARY:'+escape(title));
  const meta=e=>{if(e.room)lines.push('LOCATION:'+escape(e.room));const description=[e.code?'課號：'+P.normalizeCourseCode(e.code):'',e.professor?'教授：'+e.professor:'',e.note||''].filter(Boolean).join('\n');if(description)lines.push('DESCRIPTION:'+escape(description));};
  for(const c of state.courses){const first=P.addDays(c.from,(c.weekday-P.day(c.from).getDay()+7)%7);if(first>c.to)continue;start('course-'+c.id,c.title);lines.push('DTSTART;TZID=Asia/Taipei:'+compact(first+'T'+c.start)+ '00','DTEND;TZID=Asia/Taipei:'+compact(first+'T'+c.end)+'00','RRULE:FREQ=WEEKLY;UNTIL='+utc(c.to+'T'+c.end+':00+08:00'));
   const except=new Set(c.exceptions);if(c.skipHolidays)for(const e of state.events)if(e.type==='holiday')except.add(e.date);
   const dates=[...except].filter(d=>d>=first&&d<=c.to&&P.day(d).getDay()===c.weekday).sort();if(dates.length)lines.push('EXDATE;TZID=Asia/Taipei:'+dates.map(d=>compact(d+'T'+c.start)+'00').join(','));meta(c);lines.push('END:VEVENT');}
  const legacy=P.deadlineEvents(state,courses);
  for(const e of [...state.events,...legacy]){if(['rest','flex','holiday'].includes(e.type)||!(e.type==='class'||e.type==='study'||P.isCalendarEvent(e)))continue;
   const separateDeadline=!!(e.deadline&&e.start&&Date.parse(e.deadline)!==Date.parse(e.date+'T'+e.start+':00+08:00'));
   const add=(id,due=false)=>{start(id,e.title+(due?'（截止）':''));if(due||!e.start&&e.deadline){const at=e.deadline;const date=new Date(at),local=new Date(date.getTime()+28800000).toISOString().slice(0,19);lines.push('DTSTART;TZID=Asia/Taipei:'+compact(local),'DTEND;TZID=Asia/Taipei:'+compact(new Date(date.getTime()+29100000).toISOString().slice(0,19)));}
    else if(e.start)lines.push('DTSTART;TZID=Asia/Taipei:'+compact(e.date+'T'+e.start)+'00','DTEND;TZID=Asia/Taipei:'+compact(e.date+'T'+e.end)+'00');else lines.push('DTSTART;VALUE=DATE:'+compact(e.date),'DTEND;VALUE=DATE:'+compact(P.addDays(e.date,1)));
    meta(e);if(['exam','assignment','report'].includes(e.type)&&!e.completed&&(!separateDeadline||due))alarm();lines.push('END:VEVENT');};
   add(e.id);if(separateDeadline)add(e.id+'-due',true);
  }
  lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
 }
 const api={escape,fold,generate};if(typeof module!=='undefined')module.exports=api;else{s.BlanktimeICS=api;const download=()=>{const courses=Object.fromEntries(s.BlanktimeLearningUI.catalog().map(c=>[c.courseId,c])),url=URL.createObjectURL(new Blob([generate(s.BlanktimePlanner.read(),courses)],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='blanktime-calendar.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);s.BlanktimeLearningUI.toast('已匯出。可匯入 Google 日曆／Apple 行事曆；提醒由該行事曆的通知設定控制。');};for(const id of ['calendar-ics','settings-ics'])document.getElementById(id).onclick=download;}
})(typeof window==='undefined'?globalThis:window);
