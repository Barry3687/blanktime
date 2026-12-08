'use strict';
const assert=require('node:assert/strict'),core=require('../assets/planner-core.js');
const from='2026-11-26',now=core.day(from).getTime(),state=core.blank();
state.courses.push({id:'class-a',title:'固定三小時課程',weekday:core.day(from).getDay(),start:'09:00',end:'12:00',from,to:'2026-12-31',exceptions:[],skipHolidays:true,updatedAt:1});
core.validate(state);assert.equal(core.forDay(state,from)[0].type,'class');
state.events.push({id:'holiday-a',title:'已核對假日',date:from,type:'holiday',source:'user',importance:0,includeMatrix:false,updatedAt:1});
assert.equal(core.forDay(state,from).filter(e=>e.type==='class').length,0);assert.equal(core.matrix(state).length,0);state.events=[];
const deadline=new Date(core.day(core.addDays(from,2)).getTime()+20*3600000).toISOString();
const tasks=[{id:'intro',title:'基礎觀念',minutes:60,deadline,prerequisites:[]},{id:'practice',title:'應用練習',minutes:30,deadline,prerequisites:['intro']}];
const result=core.createPlan(state,tasks,from,7,now),work=result.events.filter(e=>e.type==='study');
assert.equal(result.pending.length,0);assert.equal(work.length,2);assert.equal(work[0].taskId,'intro');assert.equal(work[1].taskId,'practice');
for(const w of work){const length=core.minutes(w.end)-core.minutes(w.start);assert.ok(length>=60&&length%60===0&&w.start.endsWith(':00'),'study blocks are whole hours on the hour');assert.ok(new Date(w.date+'T'+w.end).getTime()<=Date.parse(deadline));}
assert.ok(!result.events.some(e=>e.type==='flex'||e.title==='讀書後休息'),'no flex cards and no after-study rest cards');
assert.equal(result.reservedFlex.length,7,'one reserved blank flex gap per day');for(let i=0;i<7;i++){const date=core.addDays(from,i),flex=result.reservedFlex.filter(f=>f.forDate===date);assert.equal(flex.length,1);const f=flex[0],a=core.minutes(f.start),b=core.minutes(f.end);assert.ok(b-a>=30&&!f.existing);for(const e of [...result.events,...core.forDay(state,f.date)].filter(e=>e.date===f.date&&e.start))assert.ok(core.minutes(e.end)<=a||core.minutes(e.start)>=b,'reserved flex stays truly blank');}
for(const w of work)for(const fixed of core.forDay(state,w.date).filter(e=>e.start))assert.ok(core.minutes(w.end)<=core.minutes(fixed.start)||core.minutes(w.start)>=core.minutes(fixed.end),'work must not overlap classes');
const noTime=core.createPlan(state,[{id:'deadline',title:'已無可用時段',minutes:60,deadline:new Date(now+12*3600000).toISOString(),prerequisites:[]}],from,1,now);assert.equal(noTime.pending.length,1);
const packed=core.blank();packed.courses=[{...state.courses[0],end:'21:45'}];const blocked=core.createPlan(packed,tasks,from,1,now);assert.equal(blocked.events.filter(e=>e.type==='study').length,0);assert.ok(blocked.warnings.length>0);
const late=core.createPlan(core.blank(),tasks,from,1,now+15*3600000+17*60000);assert.ok(late.events.filter(e=>e.type==='study').every(e=>core.minutes(e.start)>=930));
const small=core.blank();small.prefs.maxStudyMinutes=30;const smallPlan=core.createPlan(small,tasks,from,1,now);assert.equal(smallPlan.events.filter(e=>e.type==='study').length,0,'never schedule 30-minute study');assert.ok(smallPlan.warnings.some(w=>w.includes('至少 60 分鐘')));
const invalid=core.blank();invalid.events=[{id:'short-rest',title:'短休',date:from,type:'rest',source:'user',start:'10:00',end:'10:15',importance:0}];assert.throws(()=>core.validate(invalid),/至少 30/);
assert.throws(()=>core.day('2026-02-30'),/不存在/);
assert.ok(core.priority({deadline:new Date(now+3600000).toISOString(),importance:95},now).urgency>90);
const a=core.blank(),b=core.blank();a.events=[{id:'x',title:'A',date:from,type:'task',source:'user',importance:10,updatedAt:1}];b.events=[{...a.events[0],title:'B'}];assert.throws(()=>core.merge(a,b),/同版本衝突/);
const deleted=core.blank();deleted.tombstones=['x'];assert.equal(core.merge(deleted,a).events.length,0);
const important=core.blank(),event=(id,type,extra={})=>({id,title:id,date:from,type,source:'user',importance:70,...extra});
important.events=[event('assignment','assignment',{includeCalendar:false}),event('report','report',{includeCalendar:false}),event('exam','exam',{includeCalendar:false}),event('lunch','rest',{start:'12:00',end:'13:00'}),event('flex','flex',{start:'16:00',end:'16:30'}),event('auto-study','study',{source:'plan'}),event('hidden','task',{includeCalendar:false}),event('holiday','holiday'),event('special-study','study',{includeCalendar:true})];
important.courses=state.courses;
assert.deepEqual(core.calendarForDay(important,from).map(e=>e.id),['assignment','report','exam','special-study']);
assert.ok(core.forDay(important,from).some(e=>e.type==='rest'),'rest remains in daily agenda');
const dueDate=core.addDays(from,2);important.events.push(event('due-later','assignment',{deadline:dueDate+'T23:59:00'}));
assert.equal(core.calendarForDay(important,dueDate)[0].id,'due-later');assert.equal(core.calendarForDay(important,dueDate)[0].deadlineOnly,true);
const missed=event('missed','study',{source:'plan',start:'09:00',end:'10:00'}),atTen=core.day(from).getTime()+600*60000;
assert.equal(core.status(missed,atTen-1),null);assert.equal(core.status(missed,atTen),'未完成');
assert.equal(core.retainPlan(missed,atTen),true);assert.equal(core.status({...missed,completed:true},atTen),'已完成');
assert.equal(core.status(event('rest','rest',{start:'09:00',end:'10:00'}),atTen),null);
assert.equal(core.status(event('no-time','report'),core.day(dueDate).getTime()),'未完成');
const retained=JSON.stringify(missed);core.status(missed,atTen);assert.equal(JSON.stringify(missed),retained,'unfinished status never moves or rewrites the original event');
const reordered=JSON.parse(JSON.stringify(a));reordered.events[0]=Object.fromEntries(Object.entries(a.events[0]).reverse());
assert.equal(core.merge(a,reordered).events.length,1,'JSONB key ordering must not cause a false conflict');
const done=core.blank();done.events=[{id:'done-block',title:'已完成的排程',date:from,start:'09:00',end:'10:00',source:'plan',type:'study',importance:0,completed:true}];
const replanned=core.createPlan(done,tasks,from,1,now);
assert.ok(replanned.events.filter(e=>e.type==='study').every(e=>core.minutes(e.start)>=600),'completed blocks retained in the calendar must not be double-booked');
// A class covering the usual dinner hour shifts dinner later instead of dropping it; a fully blocked window is reported.
{const s=core.blank();const wd=core.day(from).getDay(),cls=(id,start,end)=>({id,title:'晚間課',weekday:wd,start,end,from,to:'2026-12-31',exceptions:[],skipHolidays:true,updatedAt:1});
 s.courses.push(cls('eve','16:00','19:00'));const r=core.createPlan(s,[{id:'x',title:'讀書',minutes:240,prerequisites:[]}],from,1,now);
 const dinner=r.events.find(e=>e.type==='rest'&&e.title==='晚餐與休息');assert.ok(dinner,'dinner kept');assert.deepEqual([dinner.start,dinner.end],['19:00','20:00'],'dinner shifted right after class');
 assert.ok(!r.events.some(e=>e.type==='study'&&e.start<'20:00'&&e.end>'19:00'),'no study over shifted dinner');
 const full=core.blank();full.courses.push(cls('long','16:00','21:00'));const rf=core.createPlan(full,[],from,1,now);
 assert.ok(!rf.events.some(e=>e.title==='晚餐與休息')&&rf.warnings.some(w=>w.includes('晚餐')),'blocked dinner window warned');}
// A 90-minute assignment rounds to one continuous 2-hour block and never splits into scattered single hours.
{const s=core.blank();const wd=core.day(from).getDay();s.courses.push({id:'c1',title:'課',weekday:wd,start:'08:00',end:'15:00',from,to:'2026-12-31',exceptions:[],skipHolidays:true,updatedAt:1},{id:'c2',title:'課',weekday:wd,start:'16:00',end:'17:00',from,to:'2026-12-31',exceptions:[],skipHolidays:true,updatedAt:1});
 const hw={id:'hw',title:'複變作業',minutes:120,prerequisites:[],courseId:'math',whole:true,deadline:core.day(core.addDays(from,1)).toISOString()};
 const r=core.createPlan(s,[hw,{id:'other',title:'讀書',minutes:120,prerequisites:[],courseId:'math'}],from,2,now);
 const blocks=r.events.filter(e=>e.taskId==='hw');assert.equal(blocks.length,1,'whole task is one block');assert.equal(core.minutes(blocks[0].end)-core.minutes(blocks[0].start),120,'whole task keeps its full 2 hours');
 const tight=core.blank();tight.courses.push({id:'t',title:'課',weekday:wd,start:'08:00',end:'23:00',from,to:'2026-12-31',exceptions:[],skipHolidays:true,updatedAt:1});tight.courses[0].start='08:00';tight.courses[0].end='21:00';
 const rt=core.createPlan(tight,[{...hw,deadline:core.day(core.addDays(from,1)).toISOString()}],from,1,now);
 assert.ok(rt.events.every(e=>e.taskId!=='hw')||rt.events.filter(e=>e.taskId==='hw').every(e=>core.minutes(e.end)-core.minutes(e.start)===120),'no partial 1-hour piece');}
// User events become whole tasks through one shared builder; pending tasks name the precise reason.
{const s=core.blank();s.events.push({id:'hw2',title:'作業',type:'assignment',date:from,deadline:core.day(core.addDays(from,2)).toISOString(),estimate:90,importance:70,source:'user',updatedAt:1},{id:'zero',title:'零',type:'task',date:from,estimate:0,importance:10,source:'user',updatedAt:1});
 const built=core.eventTasks(s);assert.equal(built.length,1,'estimate 0 is skipped');assert.equal(built[0].minutes,120);assert.equal(built[0].whole,true);assert.equal(built[0].from,null,'assignments may start before their date');
 const blocked=core.createPlan(core.blank(),[{id:'a',title:'甲',minutes:60,prerequisites:[],deadline:core.day(from).toISOString()},{id:'b',title:'乙',minutes:60,prerequisites:['a']}],from,1,now);
 const why=Object.fromEntries(blocked.pending.map(t=>[t.id,t.reason]));assert.ok(why.a.includes('期限前'),'deadline reason');assert.ok(why.b.includes('先備「甲」'),'prerequisite reason names the blocker');}
// A preserved plan (weekly auto-fill) releases an old split 1-hour slot of a whole task and re-places it as one block.
{const s=core.blank();s.events.push({id:'old',title:'複變作業',type:'study',date:from,start:'20:00',end:'21:00',source:'plan',taskId:'hw3',courseId:'math',importance:0,completed:false,updatedAt:1});
 const r=core.createPlan(s,[{id:'hw3',title:'複變作業',minutes:120,prerequisites:[],courseId:'math',whole:true}],from,2,now,null,{preservePlans:true});
 assert.deepEqual(r.replacedIds,['old'],'split slot released');const b=r.events.filter(e=>e.taskId==='hw3');
 assert.equal(b.length,1);assert.equal(core.minutes(b[0].end)-core.minutes(b[0].start),120,'re-placed as one 2-hour block');
 s.events[0].end='22:00';const kept=core.createPlan(s,[{id:'hw3',title:'複變作業',minutes:120,prerequisites:[],courseId:'math',whole:true}],from,2,now,null,{preservePlans:true});
 assert.deepEqual(kept.replacedIds,[],'a full block is kept');assert.ok(!kept.events.some(e=>e.taskId==='hw3'),'nothing added when already whole');}
// Assignments: at most 2 different ones a day unless due by tomorrow; long ones are spread (≤ 2 h a sitting, one sitting a day).
{const mk=(id,h,dueDays)=>({id,title:id,minutes:h*60,prerequisites:[],whole:true,deadline:core.day(core.addDays(from,dueDays)).toISOString()});
 const r=core.createPlan(core.blank(),[mk('a',2,6),mk('b',2,6),mk('c',2,6),mk('long',5,6)],from,3,now);
 const byDay={};for(const e of r.events.filter(e=>e.type==='study'))(byDay[e.date]??=new Set()).add(e.taskId);
 assert.ok(Object.values(byDay).every(ids=>ids.size<=2),'at most 2 assignments a day');
 const longs=r.events.filter(e=>e.taskId==='long');assert.ok(longs.length>=2,'a 5-hour assignment is split');
 assert.ok(longs.every(e=>core.minutes(e.end)-core.minutes(e.start)<=120),'each sitting is at most 2 hours');
 assert.equal(new Set(longs.map(e=>e.date)).size,longs.length,'one sitting of a long assignment per day');
 const u=core.createPlan(core.blank(),[mk('x',1,1),mk('y',1,1),mk('z',1,1)],from,1,now);
 assert.equal(new Set(u.events.filter(e=>e.type==='study').map(e=>e.taskId)).size,3,'assignments due by tomorrow may exceed 2 a day');
 const two=core.createPlan(core.blank(),[mk('big',4,1)],from,1,now).events.filter(e=>e.taskId==='big').sort((a,b)=>core.minutes(a.start)-core.minutes(b.start));
 assert.ok(two.length===2&&core.minutes(two[1].start)>core.minutes(two[0].end),'urgent sittings of one task are never back to back');}
// Planning the next week remembers what earlier weeks already placed: kept sittings are not released or repeated.
{const s=core.blank(),t=[{id:'w',title:'長作業',minutes:300,prerequisites:[],whole:true}],sum=list=>list.filter(e=>e.taskId==='w').reduce((n,e)=>n+core.minutes(e.end)-core.minutes(e.start),0);
 const w1=core.createPlan(s,t,from,2,now,null,{preservePlans:true});for(const e of w1.events)s.events.push({...e,updatedAt:1});
 const w2=core.createPlan(s,t,core.addDays(from,3),2,now,null,{preservePlans:true});
 assert.deepEqual(w2.replacedIds,[],'last week\'s sittings are kept');assert.equal(sum(w1.events)+sum(w2.events),300,'next week continues without repeating');}
console.log('PASS: recurring classes, holiday exceptions, matrix filtering, dependencies, whole-hour study units, meal rests, reserved blank flex (no cards), deadlines, no past scheduling and explicit unallocated tasks.');

// Date fallback, continuous seven-day boundary, and non-saturating importance.
const dated={type:'exam',date:'2026-12-01',importance:95};
assert.equal(core.eventDeadline(dated),'2026-12-01T23:59:00');
assert.equal(core.priority({...dated,start:'09:00'},Date.parse('2026-12-01T10:00:00')).urgency,100);
for(const [h,low,high] of [[0,100,100],[24,90,90],[168,50,50],[720,20,20],[1000,10,20]]){const p=core.priority({...dated,deadline:new Date(now+h*3600000).toISOString()},now);assert.ok(p.urgency>=low&&p.urgency<=high);}
// Importance is exactly the user's value (no deadline bonus); workload pulls urgency right.
for(const h of [1,36,2400])assert.equal(core.priority({...dated,deadline:new Date(now+h*3600000).toISOString()},now).importance,95);
assert.equal(core.priority({type:'task'},now).importance,40);assert.deepEqual(core.DEFAULT_IMPORTANCE,{exam:80,report:65,assignment:55,meeting:45,task:40});
const due72={...dated,deadline:new Date(now+72*3600000).toISOString()};
assert.ok(core.priority({...due72,estimate:600},now).urgency>core.priority({...due72,estimate:0},now).urgency,'workload raises urgency');
assert.equal(core.priority({...due72,estimate:0},now).urgency,core.priority(due72,now).urgency);
assert.equal(core.priority({...due72,estimate:1440},now).urgency,100,'not enough time left');
assert.ok(core.priority({...due72,estimate:600},now,480).urgency<core.priority({...due72,estimate:600},now,240).urgency,'higher daily capacity lowers urgency');
assert.equal(core.gradeWeightImportance(0),20);assert.equal(core.gradeWeightImportance(20),55);assert.equal(core.gradeWeightImportance(100),95);
{const zero=core.blank();zero.events=[{id:'z',title:'Z',date:from,type:'task',source:'user',importance:20,estimate:0,gradeWeight:30}];core.validate(zero);zero.events[0].estimate=-5;assert.throws(()=>core.validate(zero),/預估工時/);zero.events[0].estimate=0;zero.events[0].gradeWeight=101;assert.throws(()=>core.validate(zero),/占總成績/);}
for(const [y,v] of [[28,100],[200-38,50],[204,45],[400-62,0]])assert.equal(core.matrixImportanceAt(y,400,200),v);
// Manual urgency holds until about one day of slack remains, then the deadline takes over.
assert.equal(core.priority({...dated,deadline:new Date(now+20*86400000).toISOString(),urgencyOverride:70},now).urgency,70);
assert.ok(core.priority({...dated,deadline:new Date(now+20*86400000).toISOString(),urgencyOverride:70},now).manualUrgency);
assert.ok(core.priority({...dated,deadline:new Date(now+3600000).toISOString(),urgencyOverride:10},now).urgency>95);
assert.equal(core.matrixUrgencyAt(1000-4-160,1000,160),100);assert.equal(core.matrixUrgencyAt(505,1000,160),50);assert.equal(core.matrixUrgencyAt(4,1000,160),0);assert.equal(core.matrixUrgencyAt(500-5-160,1000,160),45);
{const twin=[0,1,2].map(i=>({id:'t'+i,title:'同位置',deadline:new Date(now+5*86400000).toISOString(),importance:70}));const size=core.matrixSize(twin,900,now,{exact:true,minHalf:190});assert.deepEqual(size,{height:380,split:190});const pts=core.layoutMatrix(twin,900,size.height,now,size.split,{exact:true});assert.ok(pts.every(p=>p.x===pts[0].x&&p.y===pts[0].y),'exact mode stacks equal values on one spot');assert.ok(pts.every(p=>p.y>=28&&p.y+p.h<=190),'exact mode still avoids the watermark band');}
{const spot=n=>Array.from({length:n},(_,i)=>({id:'s'+i,x:600,y:100,w:150,h:34})),rank=id=>-Number(id.slice(1)),geo={width:1000,height:400,split:200};
  const fan=core.stackMatrix(spot(3),rank,geo);assert.equal(fan.length,3);assert.equal(new Set(fan.map(p=>p.x+','+p.y)).size,3,'2–3 labels on one spot fan out');
  for(let i=0;i<fan.length;i++)for(let j=i+1;j<fan.length;j++)assert.ok(Math.abs(fan[i].y-fan[j].y)>=24||Math.abs(fan[i].x-fan[j].x)>=40,'each fanned label start stays visible');
  assert.equal(fan[fan.length-1].ids[0],'s0','highest rank drawn on top');
  const merged=core.stackMatrix(spot(5),rank,geo);assert.equal(merged.length,1);assert.equal(merged[0].count,5);assert.deepEqual(merged[0].ids,['s0','s1','s2','s3','s4']);
  assert.equal(core.stackMatrix(spot(5),rank,{...geo,merge:false}).length,5,'adjust dialog never merges');
  const apart=[{id:'l',x:440,y:100,w:30,h:34},{id:'r',x:505,y:100,w:30,h:34}];assert.equal(core.stackMatrix(apart,()=>0,geo).length,2,'different quadrants never cluster');
  {const wide=Array.from({length:5},(_,i)=>({id:'w'+i,title:'閱讀心得'+i,deadline:new Date(now+30*86400000).toISOString(),importance:30}));const v=core.matrixView(wide,336,now,{exact:true,compact:false,minHalf:150,maxLabel:111},()=>0);assert.equal(v.size.height,300,'a merged label must not inflate the plot');assert.equal(v.entries.length,1);}
  const low=core.stackMatrix(spot(3).map(p=>({...p,y:150})),rank,geo);assert.ok(low.every(p=>p.y+p.h<=196&&p.y>=28),'fan flips upward near the midline');}
{const items=Array.from({length:12},(_,i)=>({id:'f'+i,title:'很長的事項名稱很長的事項名稱'+i,deadline:new Date(now+(1+i%3)*86400000).toISOString(),importance:90}));const f=core.fitMatrix(items,1000,now);assert.ok(f.points.every(p=>!p.overflow),'fitMatrix leaves no overflow');}
{const o=core.blank();o.events=[{id:'u',title:'U',date:from,type:'task',source:'user',importance:40,urgencyOverride:60}];core.validate(o);o.events[0].urgencyOverride=120;assert.throws(()=>core.validate(o),/手動緊急度/);}
const grouping=core.groupAgenda([{id:'exam',date:from,start:'15:00',end:'18:00'},{id:'course',date:from,start:'15:00',end:'18:00'},{id:'all',date:from},{id:'due',date:from,start:'15:00',end:'18:00',deadlineOnly:true},{id:'otherday',date:core.addDays(from,1),start:'15:00',end:'18:00'}]);
assert.equal(grouping.length,4);assert.deepEqual(grouping[0].items.map(e=>e.id),['exam','course']);
const scoped=core.blank();scoped.events=[{id:'other-plan',title:'別科原排程',type:'study',source:'plan',date:from,start:'10:00',end:'11:00',courseId:'other',importance:0,updatedAt:1},{id:'mine-old',title:'本科待更新',type:'study',source:'plan',date:from,start:'15:00',end:'16:00',courseId:'mine',importance:0,updatedAt:1},{id:'mine-manual',title:'手動未完成',type:'study',source:'plan',date:from,start:'16:30',end:'17:00',courseId:'mine',importance:0,manualIncomplete:true,updatedAt:1}];
const scopedPlan=core.createPlan(scoped,[{id:'mine:t',title:'本科',minutes:60,courseId:'mine',conceptId:'c',prerequisites:[]}],from,1,now,'mine');
assert.ok(scopedPlan.events.filter(e=>e.type==='study').every(e=>e.end<='10:00'||e.start>='11:00'));
let counter=0;const applied=core.applyCoursePlan(scoped,scopedPlan,'mine',now,()=> 'new-'+(++counter));
assert.ok(applied.events.some(e=>e.id==='other-plan'));assert.ok(applied.events.some(e=>e.id==='mine-manual'));assert.ok(!applied.events.some(e=>e.id==='mine-old'));assert.ok(applied.tombstones.includes('mine-old'));assert.ok(!applied.tombstones.includes('other-plan'));
assert.ok(core.retainPlan({...scoped.events[1],start:'09:00',end:'11:00'},now+10*3600000));
console.log('PASS: event-date priority fallback, continuous urgency/importance, exact-time groups, scoped plans retain other courses and manual/ongoing records.');

// Whole-hour runs, strict chapter order, weak-first order and single-slot rescheduling.
{const L=require('../assets/learning-core.js'),day0='2030-01-07',t0=core.day(day0).getTime(),blankState=()=>{const s=core.blank();s.prefs={dayStart:540,dayEnd:1320,maxStudyMinutes:360};return s;};
 const concept=id=>({id,title:'觀念 '+id,sections:[]}),pkg={courseId:'qa-plan',title:'排程課',lessons:[{id:'ch03',title:'第3章',concepts:[concept('c31'),concept('c32')]},{id:'ch04',title:'第4章',concepts:[concept('c41'),concept('c42')]}],study:[{chapterId:'ch03',tasks:[{conceptId:'c31',minutes:30,prerequisiteIds:[]},{conceptId:'c32',minutes:30,prerequisiteIds:[]}]},{chapterId:'ch04',tasks:[{conceptId:'c41',minutes:90,prerequisiteIds:[]},{conceptId:'c42',minutes:30,prerequisiteIds:[]}]}]};
 const ordered=plan=>plan.events.filter(e=>e.type==='study').sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
 const chapterTasks=L.courseTasks(pkg,[],{ch03:'B'},blankState(),{now:t0});
 assert.deepEqual(chapterTasks.map(t=>t.minutes),[60,120,60],'two 30-minute lessons share one hour; longer lessons round up to whole hours');
 assert.deepEqual(chapterTasks.map(t=>t.conceptIds),[['c31','c32'],['c41'],['c42']]);assert.equal(chapterTasks[0].id,'qa-plan:c31+c32');
 assert.deepEqual(chapterTasks[1].prerequisites,['qa-plan:c31+c32'],'chapter 4 lesson 1 waits for the last bundle of chapter 3');
 assert.ok(chapterTasks.every(t=>typeof t.reason==='string'&&t.reason.includes('照章節順序')&&Number.isInteger(t.chapterIndex)&&Number.isInteger(t.lessonIndex)));
 const chapterPlan=core.createPlan(blankState(),chapterTasks,day0,3,t0),studies=ordered(chapterPlan);
 assert.deepEqual([...new Set(studies.map(e=>e.conceptId))],['c31','c41','c42'],'chapter 4 never jumps ahead of chapter 3');assert.deepEqual(studies[0].conceptIds,['c31','c32'],'bundled study slot keeps both concepts');
 const lastCh3=studies.filter(e=>e.conceptIds?.includes('c32')).at(-1),firstCh4=studies.find(e=>e.conceptId==='c41');assert.ok(firstCh4.date+firstCh4.start>=lastCh3.date+lastCh3.end);
 for(const e of studies){const n=core.minutes(e.end)-core.minutes(e.start);assert.ok(n>=60&&n%60===0&&e.start.endsWith(':00')&&e.note,'whole-hour study with a reason note');}
 assert.ok(ordered(core.createPlan(blankState(),L.courseTasks(pkg,['c31','c32'],{ch03:'B'},blankState(),{now:t0}),day0,1,t0)).some(e=>e.conceptId==='c41'&&core.minutes(e.end)-core.minutes(e.start)===120),'a two-hour task is read in one continuous block');
 // Same-course runs never exceed two hours; no after-study rest cards are written.
 for(const date of [...new Set(studies.map(e=>e.date))]){const list=studies.filter(e=>e.date===date);let runStart=list[0].start,prevEnd=null;
  for(const e of list){if(prevEnd!==e.start)runStart=e.start;assert.ok(core.minutes(e.end)-core.minutes(runStart)<=120,'continuous study capped at two hours');prevEnd=e.end;}}
 assert.ok(!chapterPlan.events.some(e=>e.title==='讀書後休息'||e.type==='flex'));
 const three=core.createPlan(blankState(),['a','b','c'].map(id=>({id,title:id,minutes:60,prerequisites:[]})),day0,1,t0),first=ordered(three);
 assert.deepEqual(first.map(e=>e.start+'-'+e.end),['09:00-10:00','13:00-14:00','19:00-20:00'],'three one-hour blocks spread over morning, afternoon and evening');
 assert.ok(!three.events.some(e=>e.title==='讀書後休息'));
 const weak=L.courseTasks(pkg,[],{ch03:'A',ch04:'F'},blankState(),{order:'weak',now:t0});
 assert.deepEqual(weak.map(t=>t.conceptIds),[['c41'],['c42','c31'],['c32']],'weak chapter tail packs with the next pending 30-minute lesson');assert.deepEqual(weak[1].prerequisites,['qa-plan:c41']);assert.deepEqual(weak[2].prerequisites,['qa-plan:c42+c31'],'weak order chains bundles that share a chapter');assert.ok(weak[0].reason.startsWith('弱章優先（F）'));
 assert.deepEqual([...new Set(ordered(core.createPlan(blankState(),weak,day0,3,t0)).map(e=>e.conceptId))],['c41','c42','c32'],'weak chapter first, lessons in order');
 assert.deepEqual(L.courseTasks(pkg,['c31'],{},blankState(),{chapterIds:['ch03'],now:t0}).map(t=>t.conceptId),['c32'],'chapter selection limits tasks');
 // Reschedule one study slot.
 const moving=blankState();moving.events=[{id:'s1',title:'讀書 A',type:'study',source:'plan',date:day0,start:'09:00',end:'10:00',importance:0,includeMatrix:false,completed:false,updatedAt:1},{id:'r1',title:'讀書後休息',type:'rest',source:'plan',date:day0,start:'10:00',end:'10:30',importance:0,includeMatrix:false,completed:false,updatedAt:1},{id:'lunch',title:'午餐與休息',type:'rest',source:'plan',date:day0,start:'12:00',end:'13:00',importance:0,includeMatrix:false,completed:false,updatedAt:1},{id:'meet',title:'會議',type:'meeting',source:'user',date:day0,start:'10:00',end:'11:00',importance:50,updatedAt:1}];
 const moved=core.rescheduleStudySlot(moving,'s1',t0);
 assert.ok(moved.ok);assert.deepEqual(moved.newSlot,{date:day0,start:'11:00',end:'12:00'},'moves to the next whole-hour gap and reuses lunch as the rest');assert.equal(moved.addedRest,null);
 assert.ok(!moved.nextState.events.some(e=>e.id==='r1')&&moved.nextState.tombstones.includes('r1'),'orphan after-study rest removed');assert.ok(moved.nextState.events.some(e=>e.id==='lunch')&&moved.nextState.events.some(e=>e.id==='meet'));
 assert.deepEqual(moving.events.find(e=>e.id==='s1').start,'09:00','input state untouched');
 const later=core.rescheduleStudySlot(moved.nextState,'s1',t0);assert.ok(later.ok&&later.newSlot.start==='13:00'&&later.addedRest===null,'moves without adding an after-study rest');assert.ok(!later.nextState.events.some(e=>e.title==='讀書後休息'));
 assert.equal(core.rescheduleStudySlot(moving,'meet',t0).ok,false);
 const done=blankState();done.events=[{...moving.events[0],completed:true}];assert.equal(core.rescheduleStudySlot(done,'s1',t0).ok,false);
 const full=blankState();full.prefs.maxStudyMinutes=60;full.events=[{...moving.events[0]},...Array.from({length:7},(_,i)=>({id:'busy'+i,title:'滿檔',type:'meeting',source:'user',date:core.addDays(day0,i+1),start:'09:00',end:'21:00',importance:50,updatedAt:1}))];
 const none=core.rescheduleStudySlot(full,'s1',core.day(day0).getTime()+21*3600000);assert.equal(none.ok,false);assert.ok(none.reason.includes('找不到'));
 const half=blankState();half.events=[{...moving.events[0],start:'09:00',end:'09:30'}];const grown=core.rescheduleStudySlot(half,'s1',t0);assert.ok(grown.ok&&core.minutes(grown.newSlot.end)-core.minutes(grown.newSlot.start)===60,'moved slot keeps whole hours');
 console.log('PASS: whole-hour study runs up to two hours without rest cards, strict chapter order, weak chapters first with in-chapter lesson order, chapter selection and single-slot rescheduling.');}

// Same-course caps: at most 2 hours in a row and 3 hours a day; the day total follows the personal limit.
{const day0='2030-01-07',t0=core.day(day0).getTime(),blankState=()=>{const s=core.blank();s.prefs={dayStart:540,dayEnd:1320,maxStudyMinutes:300};return s;};
 const chain=(course,n,importance)=>Array.from({length:n},(_,i)=>({id:course+':'+i,title:course+' 第'+(i+1)+'課',minutes:60,courseId:course,conceptId:course+'-'+i,importance,prerequisites:i?[course+':'+(i-1)]:[]}));
 const sumBy=(plan,date)=>{const out={};for(const e of plan.events.filter(x=>x.type==='study'&&x.date===date))out[e.courseId]=(out[e.courseId]||0)+core.minutes(e.end)-core.minutes(e.start);return out;};
 const runs=(plan,date)=>{const list=plan.events.filter(x=>x.type==='study'&&x.date===date).sort((a,b)=>a.start.localeCompare(b.start));let best=0,course=null,len=0,end=null;for(const e of list){const n=core.minutes(e.end)-core.minutes(e.start);if(e.courseId===course&&e.start===end)len+=n;else{course=e.courseId;len=n;}end=e.end;best=Math.max(best,len);}return best;};
 const single=core.createPlan(blankState(),chain('A',5,80),day0,2,t0);
 assert.deepEqual(sumBy(single,day0),{A:180},'one course gets at most 3 hours a day');assert.ok(runs(single,day0)<=120,'one course runs at most 2 hours in a row');assert.equal(sumBy(single,core.addDays(day0,1)).A,120,'the rest moves to the next day');
 const two=core.createPlan(blankState(),[...chain('A',4,80),...chain('B',3,60)],day0,1,t0);
 assert.deepEqual(sumBy(two,day0),{A:180,B:120},'A 3 hours plus B 2 hours fills the 5-hour personal limit');assert.ok(runs(two,day0)<=120);
 const study=(id,start,end)=>({id,title:'A 讀書',type:'study',source:'plan',date:day0,start,end,courseId:'A',conceptId:id,importance:0,includeMatrix:false,completed:false,updatedAt:1});
 const capped=blankState();capped.events=[study('a1','09:00','11:00'),study('a2','13:00','14:00'),study('move','16:00','17:00')];
 const moved=core.rescheduleStudySlot(capped,'move',t0+16*3600000);assert.ok(moved.ok&&moved.newSlot.date>day0,'moving never pushes one course past 3 hours that day');
 const joined=blankState();joined.events=[study('a1','09:00','11:00'),study('move','14:00','15:00')];const next=core.rescheduleStudySlot(joined,'move',t0+8*3600000);assert.ok(next.ok&&!(next.newSlot.start==='11:00'),'moving never joins a same-course run past 2 hours');
 console.log('PASS: same-course caps of 2 hours in a row and 3 hours a day, personal daily total, and rescheduling within the caps.');}
{const s=core.blank(),d='2030-03-03',ev=(id,type,source,date,start,end,extra={})=>({id,title:id,date,start,end,type,source,importance:50,includeMatrix:false,updatedAt:1,...extra});
 s.courses.push({id:'fixed',title:'固定課',weekday:core.day(d).getDay(),start:'09:00',end:'10:00',from:d,to:'2030-12-31',exceptions:[],skipHolidays:true,updatedAt:1});
 s.events.push(ev('p1','study','plan',d,'10:00','11:00'),ev('p2','rest','plan',d,'11:00','11:30'),ev('p3','flex','plan',d,'16:00','16:30'),ev('p4','study','plan','2030-03-05','10:00','11:00'),ev('p5','study','plan','2030-03-12','10:00','11:00'),ev('done','study','plan',d,'13:00','14:00',{completed:true}),ev('miss','study','plan',d,'14:00','15:00',{manualIncomplete:true}),ev('mine','task','user',d,'15:00','16:00'),ev('exam','exam','user','2030-03-04','09:00','10:00'));
 core.validate(s);const before=JSON.stringify(s);
 const undo=core.clearPlanEvents(s,{ids:new Set(['p1','p2','done','mine','fixed']),now:0});assert.equal(undo.removedCount,2);assert.equal(undo.studyCount,1);assert.equal(undo.restFlexCount,1);assert.deepEqual(undo.state.events.map(e=>e.id).sort(),['done','exam','mine','miss','p3','p4','p5']);assert.equal(JSON.stringify(s),before,'clearPlanEvents must not mutate its input');assert.ok(undo.state.tombstones.includes('p1')&&undo.state.tombstones.includes('p2'));
 const week=core.clearPlanEvents(s,{from:d,to:core.addDays(d,6),now:0});assert.equal(week.removedCount,4);assert.equal(week.studyCount,2);assert.equal(week.restFlexCount,2);const left=week.state.events.map(e=>e.id).sort();assert.deepEqual(left,['done','exam','mine','miss','p5']);assert.equal(week.state.courses.length,1);assert.equal(core.forDay(week.state,d).filter(e=>e.type==='class').length,1,'fixed course survives');
 const again=core.clearPlanEvents({...week.state,tombstones:[...week.state.tombstones,'p1']},{ids:['p1']});assert.equal(again.removedCount,0);assert.equal(again.state.tombstones.filter(x=>x==='p1').length,1,'tombstones stay deduped');
 assert.equal(core.clearPlanEvents(s,{}).removedCount,0,'no scope removes nothing');
 const past=JSON.parse(JSON.stringify(s));past.events.push(ev('started','study','plan','2030-03-02','10:00','11:00'),ev('later','study','plan','2030-03-02','15:00','16:00'));core.validate(past);const atNoon=core.day('2030-03-02').getTime()+12*3600000;const kept=core.clearPlanEvents(past,{from:'2030-03-02',to:'2030-03-02',now:atNoon});assert.equal(kept.removedCount,1);assert.ok(kept.state.events.some(e=>e.id==='started')&&!kept.state.tombstones.includes('started'),'started or past unfinished plan rows are kept');assert.ok(!kept.state.events.some(e=>e.id==='later')&&kept.state.tombstones.includes('later'));assert.equal(core.clearPlanEvents(past,{ids:['started'],now:atNoon}).removedCount,0);
 console.log('PASS: clearPlanEvents undoes exact ids and date ranges, keeps fixed courses, manual events, exams, completed and manualIncomplete records, and dedupes tombstones.');}
{const s=core.blank(),d='2030-04-01',ev=(id,type,extra={})=>({id,title:id,date:d,start:'10:00',end:'11:00',type,source:'user',importance:50,includeMatrix:false,updatedAt:1,...extra}),later=core.day('2030-04-02').getTime();
 assert.equal(core.statusBadge(ev('a','assignment',{completed:true}),later).kind,'done');assert.equal(core.statusBadge(ev('b','assignment'),later).kind,'overdue');assert.equal(core.statusBadge(ev('c','study',{source:'plan'}),later).kind,'unfinished');assert.equal(core.statusBadge(ev('d','rest',{source:'plan'}),later),null);assert.equal(core.statusBadge(ev('e','task'),core.day('2030-03-30').getTime()),null);
 s.events.push(ev('keep','task'),ev('gone','task'),ev('plan','study',{source:'plan',taskId:'gone'}));core.validate(s);
 const after=JSON.parse(JSON.stringify(s));after.events=after.events.filter(e=>e.id!=='gone');after.tombstones.push('gone');after.events.find(e=>e.id==='keep').completed=true;after.events.find(e=>e.id==='keep').updatedAt=5;after.events.push(ev('added','rest',{source:'plan'}));
 const back=core.restoreSnapshot(s,after,100,()=>'fresh');const ids=back.events.map(e=>e.id).sort();assert.deepEqual(ids,['fresh','keep','plan']);assert.equal(back.events.find(e=>e.id==='keep').completed,undefined);assert.ok(back.events.find(e=>e.id==='keep').updatedAt>5);assert.equal(back.events.find(e=>e.id==='plan').taskId,'fresh');assert.ok(back.tombstones.includes('gone')&&back.tombstones.includes('added'));
 const merged=core.merge(back,after);assert.ok(merged.events.some(e=>e.id==='fresh')&&!merged.events.find(e=>e.id==='keep').completed,'undo survives a sync merge');
 console.log('PASS: status badges for done, overdue and unfinished; snapshot undo restores edits with newer stamps, re-ids deleted rows and tombstones added ones.');}
{const d0='2030-05-06',T0=core.day(d0).getTime(),base=()=>{const s=core.blank();s.prefs={dayStart:540,dayEnd:1320,maxStudyMinutes:600};return s;};
 const due=core.addDays(d0,5),hw=[{id:'hw',title:'作業',minutes:60,from:null,deadline:new Date(core.day(due).getTime()+(23*60+59)*60000).toISOString(),importance:80,prerequisites:[],courseId:null}];
 const early=core.createPlan(base(),hw,d0,7,T0).events.find(e=>e.type==='study');assert.equal(early.date,d0,'assignments due later are planned from the first free day');
 const capped=core.createPlan(base(),[{id:'big',title:'大作業',minutes:300,from:null,deadline:hw[0].deadline,importance:80,prerequisites:[],courseId:'k'}],d0,7,T0).events.filter(e=>e.type==='study'&&e.date===d0).reduce((n,e)=>n+core.minutes(e.end)-core.minutes(e.start),0);assert.ok(capped>0&&capped<=180,'course-linked assignments count toward the 3-hour course cap');
 const late=base();late.prefs.dayEnd=1440;const st=(id,start,end,extra={})=>({id,title:id,date:d0,start,end,type:'study',source:'plan',importance:0,includeMatrix:false,completed:false,updatedAt:1,...extra});late.events=[st('b1','22:30','23:30'),st('mv','23:30','23:55')];core.validate(late);
 const lateMove=core.rescheduleStudySlot(late,'mv',T0+8*3600000);assert.ok(lateMove.ok);assert.ok(!lateMove.nextState.events.some(e=>e.start==='24:00'||e.end==='24:00'),'late manual slots never produce 24:00');
 const night=base();night.prefs.dayEnd=1500;const last=core.addDays(d0,6),eighth=core.addDays(d0,7);night.events=[st('n7',undefined,undefined,{date:eighth,start:'00:00',end:'01:00'}),st('d8',undefined,undefined,{date:eighth,start:'10:00',end:'11:00'})];core.validate(night);
 const swept=core.clearPlanEvents(night,{from:d0,to:eighth,endAt:core.day(last).getTime()+night.prefs.dayEnd*60000,now:0});assert.equal(swept.removedCount,1);assert.ok(!swept.state.events.some(e=>e.id==='n7')&&swept.state.events.some(e=>e.id==='d8'),'day 7 early-morning plan is cleared, day 8 daytime is kept');
 const cls=base();cls.courses=[{id:'c',title:'課',weekday:core.day(d0).getDay(),start:'09:00',end:'10:00',from:d0,to:'2030-12-31',exceptions:[],updatedAt:T0}];cls.events=[st('s','13:00','14:00',{updatedAt:T0})];core.validate(cls);
 const c1=core.cancelClass(cls,'c',d0,T0),c2=core.undoClassChange(c1,'c',d0,T0),c3=core.cancelClass(c2,'c',d0,T0),u=x=>x.courses[0].updatedAt;assert.ok(u(cls)<u(c1)&&u(c1)<u(c2)&&u(c2)<u(c3),'class edits in the same millisecond still increase updatedAt');assert.doesNotThrow(()=>core.merge(c3,c2));assert.doesNotThrow(()=>core.merge(c2,c1));
 const m1=core.markStudy(cls,'s',true,T0),m2=core.markStudy(m1,'s',false,T0),v=x=>x.events.find(e=>e.id==='s').updatedAt;assert.ok(v(cls)<v(m1)&&v(m1)<v(m2));assert.doesNotThrow(()=>core.merge(m2,m1));
 console.log('PASS: assignments plan before their due day and count toward course caps, late manual slots avoid 24:00, past-midnight week clear, and same-millisecond updatedAt stays increasing.');}
{const d='2026-12-01',st=(id,extra)=>({id,title:id,date:d,start:'09:00',end:'10:00',type:'study',source:'plan',importance:0,courseId:'phy',updatedAt:5,...extra}),T=1e12;
 const s=core.blank();s.events=[st('late',{conceptId:'c1',date:'2026-11-20'}),st('early',{conceptId:'c1',date:'2030-01-01'}),st('ai',{source:'user',conceptId:'c1',start:'11:00',end:'12:00'}),st('miss',{conceptId:'c1',start:'13:00',end:'14:00',manualIncomplete:true}),st('multi',{conceptIds:['c1','c2'],start:'15:00',end:'16:00'}),st('legacy',{taskId:'phy:c1+c2',start:'17:00',end:'18:00'}),st('other',{conceptId:'c1',courseId:'chem',start:'19:00',end:'20:00'})];
 assert.deepEqual(core.eventConceptIds(s.events[4]),['c1','c2']);assert.deepEqual(core.eventConceptIds(s.events[5]),['c1','c2']);assert.deepEqual(core.eventConceptIds({id:'x'}),[]);
 const r1=core.completeStudyForConcept(s,'phy','c1',[],T),by=(st,id)=>st.events.find(e=>e.id===id);assert.ok(r1.changed);assert.deepEqual(r1.ids.sort(),['ai','early','late','miss']);
 for(const id of ['late','early','ai','miss']){assert.equal(by(r1.state,id).completed,true);assert.equal(by(r1.state,id).manualIncomplete,false);assert.equal(by(r1.state,id).updatedAt,T);}
 assert.ok(!by(r1.state,'multi').completed&&!by(r1.state,'legacy').completed&&!by(r1.state,'other').completed,'multi-concept slots need every concept; other courses untouched');
 const r2=core.completeStudyForConcept(r1.state,'phy','c2',['c1'],T);assert.deepEqual(r2.ids.sort(),['legacy','multi']);
 assert.equal(core.completeStudyForConcept(r2.state,'phy','c2',['c1'],T).changed,false);assert.equal(by(s,'late').completed,undefined,'pure function');
 const sy=core.syncCompletedStudyEvents(s,id=>id==='phy'?['c1','c2']:[],T);assert.deepEqual(sy.ids.sort(),['ai','early','late','legacy','multi']);assert.ok(!by(sy.state,'miss').completed,'sync respects manualIncomplete');
 assert.equal(core.syncCompletedStudyEvents(sy.state,id=>id==='phy'?['c1','c2']:[],T).changed,false);assert.equal(core.syncCompletedStudyEvents(s,()=>[],T).changed,false);
 const bad=core.blank();bad.events=[st('b',{conceptIds:[]})];assert.throws(()=>core.validate(bad),/觀念清單/);bad.events=[st('b',{conceptIds:['ok','']})];assert.throws(()=>core.validate(bad),/觀念清單/);
 console.log('PASS: finishing a concept completes its study slots (late, early, AI-imported, manual-incomplete, multi-concept), and passive sync respects manualIncomplete.');}
{const L=require('../assets/learning-core.js'),day0='2030-01-07',t0=core.day(day0).getTime(),bs=(max=360,end=1320)=>{const s=core.blank();s.prefs={dayStart:540,dayEnd:end,maxStudyMinutes:max};return s;};
 const concept=(id,title)=>({id,title:title||'觀念 '+id,sections:[]}),task=(conceptId,minutes)=>({conceptId,minutes,prerequisiteIds:[]});
 const pkg={courseId:'bun',title:'打包課',lessons:[{id:'ch1',title:'一',concepts:[concept('a1'),concept('a2'),concept('a3')]},{id:'ch2',title:'二',concepts:[concept('b1'),concept('b2')]}],study:[{chapterId:'ch1',tasks:[task('a1',30),task('a2',30),task('a3',30)]},{chapterId:'ch2',tasks:[task('b1',30),{conceptId:'b2',minutes:60,prerequisiteIds:['a1']}]}]};
 for(const grades of [{},{ch1:'F'},{ch1:'C',ch2:'C'}]){const t=L.courseTasks(pkg,[],grades,bs(),{now:t0});
  assert.deepEqual(t.map(x=>x.conceptIds),[['a1','a2'],['a3','b1'],['b2']],'30-minute lessons (weak chapters too) pack two per hour, across the chapter end; 60-minute lessons stand alone');
  assert.deepEqual(t.map(x=>x.minutes),[60,60,60]);assert.deepEqual(t[1].chapterIds,['ch1','ch2']);assert.equal(t[1].chapterId,'ch1');assert.equal(t[1].conceptId,'a3');
  assert.equal(t[0].title,'打包課・第1章・第1–2課 觀念 a1／觀念 a2');assert.equal(t[1].title,'打包課・第1章第3課＋第2章第1課 觀念 a3／觀念 b1');assert.equal(t[2].title,'打包課・第2章・第2課 觀念 b2');
  assert.deepEqual(t[2].prerequisites.sort(),['bun:a1+a2','bun:a3+b1'],'prerequisites map to bundle ids');}
 const longPkg=JSON.parse(JSON.stringify(pkg));longPkg.lessons[0].concepts[0].title='長'.repeat(150);longPkg.lessons[0].concepts[1].title='題'.repeat(150);const long=L.courseTasks(longPkg,[],{},bs(),{now:t0})[0];assert.ok(long.title.length<=181&&long.title.endsWith('…'),'titles stay within 200 characters');
 const plan=core.createPlan(bs(),L.courseTasks(pkg,[],{},bs(),{now:t0}),day0,1,t0),st=plan.events.filter(e=>e.type==='study');
 assert.deepEqual(st.map(e=>e.conceptIds),[['a1','a2'],['a3','b1'],['b2']]);assert.ok(st.every(e=>core.minutes(e.end)-core.minutes(e.start)===60));assert.doesNotThrow(()=>core.validate({...bs(),events:plan.events}));
 // Distribution: two courses → 2h blocks in different periods, the third course hour goes to the remaining period.
 const chain=(c,n,extra={})=>Array.from({length:n},(_,i)=>({id:c+':'+i,title:c+i,minutes:60,courseId:c,conceptId:c+i,prerequisites:i?[c+':'+(i-1)]:[],...extra}));
 const per=h=>h<720?'m':h<1080?'a':'e',hours=p=>p.events.filter(e=>e.type==='study'&&e.date===day0).map(e=>[core.minutes(e.start),e.courseId]);
 const mixed=core.createPlan(bs(300),[...chain('A',4,{importance:80}),...chain('B',3,{importance:60})],day0,1,t0),mh=hours(mixed);
 assert.deepEqual(mh,[[540,'A'],[600,'A'],[780,'A'],[1140,'B'],[1200,'B']],'A 2h morning, B 2h evening, A 1h afternoon');assert.equal(new Set(mh.map(([h])=>per(h))).size,3,'blocks spread over morning, afternoon and evening');
 // A coherent 2-hour block is never split; a lone course leaves one blank hour after reading 2 hours in a row.
 const evening=bs(300,1440);evening.courses=[{id:'day',title:'整天課',weekday:core.day(day0).getDay(),start:'09:00',end:'18:00',from:day0,to:'2030-12-31',exceptions:[],updatedAt:1}];
 const lone=core.createPlan(evening,chain('A',5),day0,1,t0),lh=hours(lone);
 assert.deepEqual(lh.map(([h])=>h),[1140,1200,1320],'19:00–21:00 together, 21:00 left blank, third hour at 22:00');assert.deepEqual(lone.reservedFlex.map(f=>[f.start,f.end]),[['23:00','23:30']]);
 // A deadline later today is never missed: urgent work takes the earliest free hour.
 const due=new Date(t0+11*3600000).toISOString(),urgent=core.createPlan(bs(300),[...chain('A',2,{importance:90}),{id:'hw',title:'作業',minutes:60,courseId:'H',deadline:due,importance:10,prerequisites:[]}],day0,1,t0);
 assert.ok(urgent.events.some(e=>e.taskId==='hw'&&core.minutes(e.end)<=660),'same-day deadline met');assert.equal(urgent.pending.length,0);
 // preservePlans counts a bundled slot as already allocated for any overlapping concept.
 const kept=bs();kept.events=[{id:'old',title:'舊排程',type:'study',source:'plan',date:day0,start:'09:00',end:'10:00',courseId:'bun',conceptIds:['a1','a2'],conceptId:'a1',importance:0,updatedAt:1}];
 const again=core.createPlan(kept,L.courseTasks(pkg,[],{},kept,{now:t0}),day0,1,t0,null,{preservePlans:true});assert.ok(!again.events.some(e=>e.conceptIds?.includes('a1')),'bundled concepts already planned are not planned twice');
 // Reschedule keeps the course caps, adds no rest cards and drops a legacy orphan rest.
 const mv=bs();mv.events=[{id:'s',title:'讀',type:'study',source:'plan',date:day0,start:'09:00',end:'10:00',courseId:'A',importance:0,updatedAt:1},{id:'r',title:'讀書後休息',type:'rest',source:'plan',date:day0,start:'10:00',end:'10:30',importance:0,updatedAt:1}];
 const moved=core.rescheduleStudySlot(mv,'s',t0);assert.ok(moved.ok&&moved.addedRest===null&&moved.newSlot.start==='10:00');assert.ok(moved.nextState.tombstones.includes('r')&&!moved.nextState.events.some(e=>e.type==='rest'));
 console.log('PASS: 30-minute lessons pack two per hour (weak chapters and chapter ends too), titles ≤200, no rest/flex cards with reserved blank flex, 2-hour blocks spread over the day, lone-course blank hour, same-day deadlines and bundled preservePlans.');}
