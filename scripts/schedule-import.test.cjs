'use strict';
const assert=require('node:assert/strict');
const P=require('../assets/planner-core');
const S=require('../assets/schedule-import-core');
const I=require('../assets/ics-core');
const {validateSchedule}=require('../skills/blanktime-course-schedule/scripts/validate-schedule.cjs');
const now=2000;
const course={id:'class-a',title:'近代物理',code:'TEST100',professor:'',room:'A1',weekday:0,start:'09:00',end:'10:00',from:'2026-11-01',to:'2026-12-31',exceptions:['2026-11-29'],linkedCourseId:'physics',updatedAt:1000};
const fixture={...course,studentId:'omit-this'};
const doc=(courses=[],events=[],metadata={})=>({format:'blanktime.schedule/v1',courses,events,...metadata});
const msg=S.buildSchedulePrompt({mode:'new',school:'範例大學',semester:'115-1',skillUrl:'skill-local'});
for(const word of ['範例大學','115-1','整點排程','官方校曆','先判讀','姓名','skill-local'])assert(msg.includes(word),word);
const update=S.buildSchedulePrompt({mode:'update',existingCourses:[fixture],timeStyle:'actual'});
for(const word of ['學校實際鐘點','class-a','linkedCourseId','exceptions','取代本學期固定課表'])assert(update.includes(word),word);
assert(!update.includes('studentId')&&!update.includes('omit-this'));
assert.match(S.buildSchedulePrompt({mode:'ncu'}),/中央大學.*\n[\s\S]+ncucf\.zetaraku\.dev/);
const json=JSON.stringify(doc([course]));
for(const text of [json,'\uFEFF'+json,'前言\n\x60\x60\x60json\n'+json+'\n\x60\x60\x60\n說明','附上 {} 範例：'+json+' 完成'])assert.deepEqual(S.extractScheduleJson(text),doc([course]));
assert.throws(()=>S.extractScheduleJson(json.slice(0,-1)),/截斷/);
assert.throws(()=>S.extractScheduleJson('{"format":,}'),/語法/);
assert(S.buildScheduleFixPrompt('測試錯誤',json).includes(json));

const event={id:'personal',title:'我的作業',date:'2026-12-05',type:'assignment',source:'user',start:null,end:null,importance:60,completed:true,manualIncomplete:false,updatedAt:1300};
const old={...P.blank(),courses:[course,{...course,id:'class-b',code:'',title:'統計',linkedCourseId:'stats'}],events:[event],calendarPrefs:{autoSync:false,updatedAt:1900}};
const add=S.prepareScheduleImport(old,doc([],[{...event,id:'from-ai',type:'study',completed:false,courseId:'physics',conceptId:'ch01-c01'}]),'append',now);
assert.equal(add.summary.addedEvents,1);
assert.equal(add.nextState.events[1].conceptId,'ch01-c01');
assert.equal(add.nextState.courses.length,2);
assert.throws(()=>S.prepareScheduleImport(old,doc([course]),'append'),/依 ID 合併更新/);
assert.throws(()=>S.prepareScheduleImport(old,doc([fixture]),'merge'),/非課表欄位/);
assert.throws(()=>S.prepareScheduleImport(old,doc([],[{...event,id:'invalid',includeMatrix:'yes'}]),'append'),/布林值/);

const merged=S.prepareScheduleImport(old,doc([{id:course.id,room:'B1',code:'TEST100-*',linkedCourseId:'',exceptions:['2026-12-06']}],[
 {...event,title:'更新作業',completed:false,manualIncomplete:true},
 {id:'makeup',type:'class',title:'補課',date:'2026-12-08',start:'10:00',end:'11:00',rescheduledFrom:{courseId:course.id,date:'2026-12-13'}}
],{calendarPrefs:{showTaiwanHolidays:false}}),'merge',now);
assert.equal(merged.summary.updatedCourses,1);
assert.equal(merged.summary.updatedEvents,1);
assert.equal(merged.summary.preservedLinks,1);
assert.equal(merged.nextState.courses[0].linkedCourseId,'physics');
assert.equal(merged.nextState.courses[0].room,'B1');
assert.equal(merged.nextState.courses[0].code,'TEST100');
assert.deepEqual(merged.nextState.courses[0].exceptions,['2026-11-29','2026-12-06','2026-12-13']);
assert.deepEqual(merged.nextState.events[0],{...event,title:'更新作業',includeMatrix:true,updatedAt:now});
assert.deepEqual(merged.nextState.calendarPrefs,{showTaiwanHolidays:false,autoSync:false,updatedAt:now});
assert.equal(old.courses[0].exceptions.length,1);

const replaced=S.prepareScheduleImport(old,doc([
 {...course,id:'new-a',title:'課名改了',linkedCourseId:''},
 {...old.courses[1],id:'new-b',linkedCourseId:''}
],[{...event,title:'不得覆寫個人作業'},{...event,id:'new-event'}]),'replace',now);
assert.deepEqual(replaced.nextState.courses.map(c=>c.linkedCourseId),['physics','stats']);
assert.deepEqual(replaced.nextState.tombstones,['class-a','class-b']);
assert.deepEqual(replaced.nextState.events[0],event);
assert.equal(replaced.nextState.events[1].id,'new-event');
assert.equal(replaced.summary.removedCourses,2);
assert.equal(replaced.summary.preservedLinks,2);
assert.throws(()=>validateSchedule(doc([{...course,code:'TEST100-*'}])),/不得/);

const entry=(lines)=>['BEGIN:VEVENT',...lines,'END:VEVENT'].join('\r\n');
const input=['BEGIN:VCALENDAR',
 entry(['SUMMARY:整日行程','UID:day','DTSTART;VALUE=DATE:20261203','DTEND;VALUE=DATE:20261204']),
 entry(['UID:local','SUMMARY:實驗\\,授課','DTSTART;TZID="Asia/Taipei":20261203T093203','DTEND;TZID=Asia/Taipei:20261203T100101','DESCRIPTION:第一行\\n第二行\\;補充\\\\圖','LOCATION:教室',' A2']),
 entry(['UID:utc','SUMMARY:跨日','DTSTART:20261203T155100Z','DTEND:20261203T171000Z']),
 entry(['UID:west','SUMMARY:其他時區','DTSTART;TZID=America/New_York:20260703T090000','DTEND;TZID=America/New_York:20260703T100000']),
 entry(['UID:utc','SUMMARY:重複','DTSTART:20261203T120000Z']),
 entry(['SUMMARY:無效日期','DTSTART:20260230T120000Z']),
 entry(['DTSTART:20261203T120000Z']),
 'END:VCALENDAR'].join('\r\n');
const parsed=I.parseIcs(input,now);
assert.equal(parsed.invalid,2);
assert.equal(parsed.duplicates,1);
assert.deepEqual(parsed.events.map(e=>[e.date,e.start,e.end]),[
 ['2026-12-03',null,null],['2026-12-03','09:30','10:05'],['2026-12-03','23:50','23:55'],['2026-07-03','21:00','22:00']
]);
assert.equal(parsed.events[1].title,'實驗,授課');
assert.equal(parsed.events[1].note,'第一行\n第二行;補充\\圖\n地點：教室A2');
assert(parsed.warnings.some(x=>x.includes('跨午夜')));
const imported=I.prepareIcsImport({...P.blank(),events:[{...parsed.events[0],id:'manual'}]},input,'exam',now);
assert.equal(imported.duplicates,2);
assert(imported.events.every(e=>e.type==='exam'&&e.includeCalendar&&e.includeMatrix));
assert.equal(I.prepareIcsImport(imported.nextState,input).events.length,0);
{const ev=extra=>({id:'ci-1',date:'2026-11-29',start:'13:00',end:'14:00',title:'多單元讀書',type:'study',courseId:'physics',...extra});
 const ok=S.prepareScheduleImport(P.blank(),doc([],[ev({conceptIds:['c1','c2']})]),'append',now);assert.deepEqual(ok.nextState.events[0].conceptIds,['c1','c2']);
 for(const bad of [[],['c1',''],'c1',[1],Array.from({length:21},(_,i)=>'c'+i),['x'.repeat(201)]])assert.throws(()=>S.prepareScheduleImport(P.blank(),doc([],[ev({conceptIds:bad})]),'append',now),/conceptIds|觀念清單/);}
console.log('PASS: schedule prompts, tolerant extraction, append/merge/replace and privacy validation, ICS time zones, duplicates, escapes and invalid entries.');
