(function(scope){
  'use strict';
  const P=scope.BlanktimePlannerCore||(typeof module!=='undefined'?require('./planner-core.js'):null);
  const deadlineTypes=new Set(['exam','assignment','report']);
  const scheduleTypes=new Set(['task','meeting','class','study']);
  const localAt=(date,time)=>Date.parse(date+'T'+time+':00+08:00');
  const parseAt=at=>Date.parse(/[zZ]$|[+-]\d\d:\d\d$/.test(at)?at:at+'+08:00');
  const taipeiDate=now=>new Date(now+28800000).toISOString().slice(0,10);
  function eventTime(event){
    if(deadlineTypes.has(event.type)){
      if(event.deadline)return parseAt(event.deadline);
      return localAt(event.date,event.start||'23:59');
    }
    return event.start?localAt(event.date,event.start):NaN;
  }
  function leadMinutes(event,prefs){
    const kind=event.type==='exam'?'exam':['assignment','report'].includes(event.type)?'assignment':scheduleTypes.has(event.type)?'schedule':null;
    return kind&&prefs[kind+'Enabled']?prefs[kind+'LeadMinutes']:null;
  }
  function dueNotifications(schedule,now,firedKeys=new Set()){
    const prefs=P.reminderPrefs(schedule.reminderPrefs);if(!prefs.enabled)return [];
    const classes=P.forDay(schedule,taipeiDate(now)).filter(e=>e.source==='course');
    return [...schedule.events,...classes].flatMap(event=>{
      if(event.completed)return [];
      const lead=leadMinutes(event,prefs),at=eventTime(event),triggerAt=at-lead*60000,key=event.id+':'+triggerAt;
      return lead!==null&&triggerAt<=now&&now<at&&!firedKeys.has(key)?[{event,at,triggerAt,key}]:[];
    }).sort((a,b)=>a.at-b.at);
  }
  function urgentDeadline(events,now){
    return events.filter(e=>!e.completed&&deadlineTypes.has(e.type)).map(event=>({event,at:eventTime(event)})).filter(row=>row.at>now&&row.at-now<=86400000).sort((a,b)=>a.at-b.at)[0]||null;
  }
  const api={eventTime,leadMinutes,taipeiDate,dueNotifications,urgentDeadline};
  scope.BlanktimeRemindersCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
