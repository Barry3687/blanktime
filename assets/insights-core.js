(function(scope){
 'use strict';
 const P=scope.BlanktimePlannerCore||(typeof module!=='undefined'?require('./planner-core.js'):null);
 const C=scope.BlanktimeLearningCore||(typeof module!=='undefined'?require('./learning-core.js'):null);
 // Offline calendar labels; schools may adjust teaching days. Never synthesize class exceptions.
 // Sources: DGPA 115/116 calendars, verified 2026-11-29; see references/calendar-sources.md.
 const offline=scope.BlanktimeHolidayDates||(typeof module!=='undefined'?require('./holiday-dates.js'):{});
 const holidays=Object.fromEntries(Object.entries(offline).map(([date,names])=>[date,names.join('／')]));
 for(const year of [2026,2027])for(const [date,title] of [['01-01','元旦'],['02-28','和平紀念日'],['04-04','兒童節'],['04-05','清明節'],['05-01','勞動節'],['09-28','教師節'],['10-10','國慶日'],['10-25','臺灣光復暨金門古寧頭大捷紀念日'],['12-25','行憲紀念日']])holidays[year+'-'+date]=title;
 Object.assign(holidays,{'2026-02-15':'春節連假（除夕前一日）','2026-02-16':'除夕','2026-02-17':'春節初一','2026-02-18':'春節初二','2026-02-19':'春節初三','2026-02-20':'春節補假','2026-02-27':'和平紀念日補假','2026-04-03':'兒童節補假','2026-04-06':'清明節補假','2026-06-19':'端午節','2026-09-25':'中秋節','2026-10-09':'國慶日補假','2026-10-26':'光復紀念日補假','2027-02-04':'春節連假（除夕前一日）','2027-02-05':'除夕','2027-02-06':'春節初一','2027-02-07':'春節初二','2027-02-08':'春節初三','2027-02-09':'春節補假','2027-02-10':'春節補假','2027-03-01':'和平紀念日補假','2027-04-06':'兒童節補假','2027-04-30':'勞動節補假','2027-06-09':'端午節','2027-09-15':'中秋節','2027-10-11':'國慶日補假','2027-12-24':'行憲紀念日補假','2027-12-31':'元旦補假（2028）'});
 const markNames={winterStart:'寒假開始',winterEnd:'寒假結束',summerStart:'暑假開始',summerEnd:'暑假結束'};
 const canonical=s=>s.replace(/孔子誕辰紀念日[／/]?/g,'').replace(/中華民國開國紀念日/g,'元旦').replace(/[\s・／/（）()]/g,'');
 function calendarLabels(state,date){
  const manual=state.events.filter(e=>e.type==='holiday'&&e.date===date).map(e=>({title:e.title,source:'user'})),rows=[...manual],online=scope.BlanktimeHolidays?.rows(date)||[],names=online.length?online.map(r=>r.title):holidays[date]?.split('／')||[];
  for(const name of names)if(state.calendarPrefs?.showTaiwanHolidays!==false&&name&&!manual.some(e=>canonical(e.title).includes(canonical(name))||canonical(name).includes(canonical(e.title))))rows.push({title:name,source:'builtin'});
  for(const [key,title] of Object.entries(markNames))if(state.academicMarks?.[key]===date)rows.push({title,source:'academic'});return rows;
 }
 function timerCounts(records=[],date,now=Date.now()){
  if(!Array.isArray(records))records=[];const start=P.day(date).getTime(),end=P.day(P.addDays(date,1)).getTime(),today=P.dateKey(new Date(now)),week=P.day(P.addDays(today,-6)).getTime(),tomorrow=P.day(P.addDays(today,1)).getTime();
  const unique=new Map();for(const r of records)if(typeof r.id==='string'&&Number.isFinite(r.at)&&r.at>0&&r.at<=now)unique.set(r.id,r);
  const list=[...unique.values()];return {today:list.filter(r=>r.at>=start&&r.at<end).length,week:list.filter(r=>r.at>=week&&r.at<tomorrow).length};
 }
 function courseFocusCounts(records=[],tags={},now=Date.now()){
  const week=P.day(P.addDays(P.dateKey(new Date(now)),-6)).getTime(),seen=new Set(),counts=new Map();
  for(const record of Array.isArray(records)?records:[]){
   if(!record||!P.validTagId(record.id)||seen.has(record.id)||!Number.isFinite(record.at)||record.at<=0||record.at>now)continue;
   const id=Object.hasOwn(tags||{},record.id)?tags[record.id]?.courseId:null;
   if(!P.validTagCourse(id))continue;
   seen.add(record.id);
   const count=counts.get(id)||{all:0,week:0};
   count.all++;if(record.at>=week)count.week++;
   counts.set(id,count);
  }
  return Object.fromEntries(counts);
 }
 function completedEvents(schedule,now=Date.now()){
  const types=new Set(['task','assignment','report','exam','meeting','study']),items=(schedule.events||[]).filter(e=>e.completed===true&&types.has(e.type)).slice().sort((a,b)=>b.date.localeCompare(a.date)||(b.end||b.start||'').localeCompare(a.end||a.start||'')||(b.updatedAt||0)-(a.updatedAt||0));
  const today=P.dateKey(new Date(now)),from=P.addDays(today,-6);return {items,total:items.length,weekCount:items.filter(e=>e.date>=from&&e.date<=today).length,latest:items[0]||null};
 }
 function learningStats(courses,progress,mastery,schedule,now=Date.now()){
  const rows=C.catalog(schedule,courses).map(row=>C.catalogSummary(row,progress(row.courseId),mastery(row.courseId),schedule,now)),grades={'A+':0,A:0,B:0,C:0,F:0,'未評估':0};
  for(const row of rows)for(const chapter of row.chapters)grades[chapter.mastery in grades?chapter.mastery:'未評估']++;
  const done=rows.reduce((n,r)=>n+r.done,0),total=rows.reduce((n,r)=>n+r.total,0),from=P.weekStart(P.dateKey(new Date(now))),to=P.addDays(from,6),study=schedule.events.filter(e=>e.type==='study'&&e.date>=from&&e.date<=to&&e.start&&e.end),duration=e=>P.minutes(e.end)-P.minutes(e.start);
  return {rows,grades,done,total,percent:total?Math.round(done/total*100):0,planned:study.reduce((n,e)=>n+duration(e),0),finished:study.filter(e=>e.completed).reduce((n,e)=>n+duration(e),0),from,to};
 }
 function filterCourses(rows,query='',sort='recent',recent=[]){
  const q=query.trim().toLocaleLowerCase(),out=rows.filter(r=>[r.title,...r.classes.flatMap(c=>[P.normalizeCourseCode(c.code)||'',c.professor])].join(' ').toLocaleLowerCase().includes(q));
  const order=new Map(recent.map((id,i)=>[id,i]));return out.sort((a,b)=>sort==='deadline'?(a.at?Date.parse(a.at):Infinity)-(b.at?Date.parse(b.at):Infinity)||a.title.localeCompare(b.title):sort==='progress'?(a.total?a.done/a.total:0)-(b.total?b.done/b.total:0)||a.title.localeCompare(b.title):(order.get(a.courseId)??1e9)-(order.get(b.courseId)??1e9));
 }
 function shortcutAllowed(event,dialogOpen){return !dialogOpen&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.isComposing&&!event.repeat&&!event.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');}
 const api={courseFocusCounts,completedEvents,holidays,markNames,calendarLabels,timerCounts,learningStats,filterCourses,shortcutAllowed};scope.BlanktimeInsightsCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
