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
for(const w of work){const length=core.minutes(w.end)-core.minutes(w.start);assert.ok([30,60].includes(length));assert.ok(new Date(w.date+'T'+w.end).getTime()<=Date.parse(deadline));const rest=result.events.find(e=>e.date===w.date&&e.type==='rest'&&core.minutes(e.start)<=core.minutes(w.end)&&core.minutes(e.end)>=core.minutes(w.end)+30);assert.ok(rest,'each work session has at least 30 minutes of rest');}
for(let i=0;i<7;i++){const date=core.addDays(from,i),flex=result.events.filter(e=>e.date===date&&e.type==='flex');assert.equal(flex.length,1);assert.ok(core.minutes(flex[0].end)-core.minutes(flex[0].start)>=30);}
for(const w of work)for(const fixed of core.forDay(state,w.date).filter(e=>e.start))assert.ok(core.minutes(w.end)<=core.minutes(fixed.start)||core.minutes(w.start)>=core.minutes(fixed.end),'work must not overlap classes');
const noTime=core.createPlan(state,[{id:'deadline',title:'已無可用時段',minutes:60,deadline:new Date(now+12*3600000).toISOString(),prerequisites:[]}],from,1,now);assert.equal(noTime.pending.length,1);
const packed=core.blank();packed.courses=[{...state.courses[0],end:'21:45'}];const blocked=core.createPlan(packed,tasks,from,1,now);assert.equal(blocked.events.filter(e=>e.type==='study').length,0);assert.ok(blocked.warnings.length>0);
const late=core.createPlan(core.blank(),tasks,from,1,now+15*3600000+17*60000);assert.ok(late.events.filter(e=>e.type==='study').every(e=>core.minutes(e.start)>=930));
const small=core.blank();small.prefs.maxStudyMinutes=30;assert.ok(core.createPlan(small,tasks,from,1,now).events.filter(e=>e.type==='study').every(e=>core.minutes(e.end)-core.minutes(e.start)===30));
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
console.log('PASS: recurring classes, holiday exceptions, matrix filtering, dependencies, 30/60-minute units, 30-minute rests/flex, deadlines, no past scheduling and explicit unallocated tasks.');

// Date fallback, continuous seven-day boundary, and non-saturating importance.
const dated={type:'exam',date:'2026-12-01',importance:95};
assert.equal(core.eventDeadline(dated),'2026-12-01T23:59:00');
assert.equal(core.priority({...dated,start:'09:00'},Date.parse('2026-12-01T10:00:00')).urgency,100);
for(const [h,low,high] of [[0,100,100],[24,90,90],[168,50,50],[720,20,20],[1000,10,20]]){const p=core.priority({...dated,deadline:new Date(now+h*3600000).toISOString()},now);assert.ok(p.urgency>=low&&p.urgency<=high);}
assert.ok(core.priority({...dated,deadline:new Date(now+24*3600000).toISOString()},now).importance>core.priority({...dated,deadline:new Date(now+36*3600000).toISOString()},now).importance);
assert.ok(core.priority({...dated,deadline:new Date(now+100*86400000).toISOString()},now).importance>=55);
const grouping=core.groupAgenda([{id:'exam',date:from,start:'15:00',end:'18:00'},{id:'course',date:from,start:'15:00',end:'18:00'},{id:'all',date:from},{id:'due',date:from,start:'15:00',end:'18:00',deadlineOnly:true},{id:'otherday',date:core.addDays(from,1),start:'15:00',end:'18:00'}]);
assert.equal(grouping.length,4);assert.deepEqual(grouping[0].items.map(e=>e.id),['exam','course']);
const scoped=core.blank();scoped.events=[{id:'other-plan',title:'別科原排程',type:'study',source:'plan',date:from,start:'10:00',end:'11:00',courseId:'other',importance:0,updatedAt:1},{id:'mine-old',title:'本科待更新',type:'study',source:'plan',date:from,start:'15:00',end:'16:00',courseId:'mine',importance:0,updatedAt:1},{id:'mine-manual',title:'手動未完成',type:'study',source:'plan',date:from,start:'16:30',end:'17:00',courseId:'mine',importance:0,manualIncomplete:true,updatedAt:1}];
const scopedPlan=core.createPlan(scoped,[{id:'mine:t',title:'本科',minutes:60,courseId:'mine',conceptId:'c',prerequisites:[]}],from,1,now,'mine');
assert.ok(scopedPlan.events.filter(e=>e.type==='study').every(e=>e.end<='10:00'||e.start>='11:00'));
let counter=0;const applied=core.applyCoursePlan(scoped,scopedPlan,'mine',now,()=> 'new-'+(++counter));
assert.ok(applied.events.some(e=>e.id==='other-plan'));assert.ok(applied.events.some(e=>e.id==='mine-manual'));assert.ok(!applied.events.some(e=>e.id==='mine-old'));assert.ok(applied.tombstones.includes('mine-old'));assert.ok(!applied.tombstones.includes('other-plan'));
assert.ok(core.retainPlan({...scoped.events[1],start:'09:00',end:'11:00'},now+10*3600000));
console.log('PASS: event-date priority fallback, continuous urgency/importance, exact-time groups, scoped plans retain other courses and manual/ongoing records.');
