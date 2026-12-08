'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P=require('../assets/planner-core.js'),I=require('../assets/insights-core.js'),C=require('../assets/learning-core.js'),B=require('../assets/backup-core.js'),V=require('../skills/blanktime-course-schedule/scripts/validate-schedule.cjs');
const read=f=>fs.readFileSync(f,'utf8'),pkg=JSON.parse(read('scripts/fixtures/math-package.json'));
for(const [input,output] of [[' CO2013-* ','CO2013'],['TC5006 -*','TC5006'],['EE2001-B','EE2001-B'],['MT1011-E','MT1011-E'],['','']])assert.equal(P.normalizeCourseCode(input),output);
const raw=JSON.parse(read('skills/blanktime-course-schedule/examples/sample-schedule.json'));V.validateSchedule(raw);const badCode=structuredClone(raw);badCode.courses[0].code='TC5006-*';assert.throws(()=>V.validateSchedule(badCode),/不得/);
const state=P.blank();state.academicMarks={winterStart:'2026-12-25',winterEnd:'2027-02-14',summerStart:'',summerEnd:'',updatedAt:5};state.calendarPrefs={showTaiwanHolidays:true,updatedAt:5};state.courses=[{id:'fixed',title:'學期節點照常上課',weekday:5,start:'09:00',end:'10:00',from:'2026-12-01',to:'2027-01-31',exceptions:[],skipHolidays:true}];P.validate(state);
assert.ok(P.forDay(state,'2026-12-25').some(e=>e.type==='class'),'academic markers must not cancel classes');assert.ok(I.calendarLabels(state,'2026-12-25').some(e=>e.title==='寒假開始'));
state.events=[{id:'holiday',title:'行憲紀念日放假',type:'holiday',date:'2026-12-25',source:'user',importance:0}];assert.equal(I.calendarLabels(state,'2026-12-25').filter(e=>e.source!=='academic').length,1);assert.ok(!P.forDay(state,'2026-12-25').some(e=>e.type==='class'),'explicit holiday still cancels class');state.events=[];
assert.equal(I.calendarLabels({...state,calendarPrefs:{showTaiwanHolidays:false}},'2027-01-01').length,0);assert.equal(I.holidays['2027-09-15'],'中秋節');assert.equal(I.holidays['2026-06-19'],'端午節');
assert.equal(P.merge(state,P.blank()).academicMarks.winterEnd,'2027-02-14');const remote=structuredClone(state);remote.academicMarks={...state.academicMarks,winterEnd:'2027-02-13',updatedAt:6};assert.equal(P.merge(state,remote).academicMarks.winterEnd,'2027-02-13');assert.throws(()=>P.mergeSetting(state,remote,'academicMarks',{academicMarks:{winterEnd:'',updatedAt:1}}),/兩個裝置/);
for(const patch of [{winterStart:'2026-02-30'},{winterStart:'2027-02-15',winterEnd:'2026-12-25'}])assert.throws(()=>P.validate({...state,academicMarks:patch}));
const context={window:{}};vm.runInNewContext(read('assets/package-validator.js'),context);pkg.study[0].mastery='A+';context.window.BlanktimeValidate(pkg);assert.equal(C.courseTasks(pkg,[],{},P.blank())[0].importance,25);
const backup={format:'blanktime.backup/v2',library:{courses:{[pkg.courseId]:pkg}},progress:{},mastery:{[pkg.courseId]:{[pkg.lessons[0].id]:'A+'}},schedule:state,timerRecords:[],preferences:{font:'standard',reduced:false}};B.validate(backup,context.window.BlanktimeValidate);const restored=B.merge({...backup,schedule:P.blank()},backup,context.window.BlanktimeValidate);assert.equal(restored.schedule.academicMarks.winterEnd,'2027-02-14');assert.equal(restored.mastery[pkg.courseId][pkg.lessons[0].id],'A+');
const now=new Date(2026,10,29,18).getTime(),date='2026-11-29',records=[{id:'a',at:now-1000},{id:'a',at:now-1000},{id:'b',at:now-86400000},{id:'c',at:now-8*86400000},{id:'future',at:now+1000}];const before=JSON.stringify(records);assert.deepEqual(I.timerCounts(records,date,now),{today:1,week:2});assert.equal(JSON.stringify(records),before);assert.deepEqual(I.timerCounts({},date,now),{today:0,week:0});
state.events=[{id:'study',title:'讀書',date,type:'study',source:'plan',start:'09:00',end:'10:00',importance:0,completed:true}];const stats=I.learningStats({[pkg.courseId]:pkg},()=>[pkg.lessons[0].concepts[0].id],()=>({[pkg.lessons[0].id]:'A+'}),state,now);assert.equal(stats.grades['A+'],1);assert.equal(stats.percent,100);assert.equal(stats.planned,60);assert.equal(stats.finished,60);
const rows=[{courseId:'a',title:'電子學',done:1,total:2,at:null,classes:[{code:'EE2001-B',professor:'王老師'}]},{courseId:'b',title:'工程數學',done:0,total:2,at:'2026-12-01T09:00',classes:[{code:'CO2013-*',professor:'李老師'}]}];assert.equal(I.filterCourses(rows,'CO2013')[0].courseId,'b');assert.equal(I.filterCourses(rows,'王老師')[0].courseId,'a');assert.equal(I.filterCourses(rows,'','recent',['b','a'])[0].courseId,'b');assert.equal(I.filterCourses(rows,'','deadline')[0].courseId,'b');assert.equal(I.filterCourses(rows,'','progress')[0].courseId,'b');assert.equal(I.filterCourses(rows,'無此課程').length,0);
assert.equal(I.shortcutAllowed({target:{closest:()=>true}},false),false);assert.equal(I.shortcutAllowed({ctrlKey:true},false),false);assert.equal(I.shortcutAllowed({},true),false);assert.equal(I.shortcutAllowed({},false),true);
const html=read('index.html');for(const id of ['event-close','course-close','planner-import-close','account-close','settings-close']){const tag=html.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>[^<]*</button>'))?.[0];assert.ok(tag?.includes('dialog-close')&&tag.includes('aria-label="關閉"')&&tag.includes('>✕<'),id);}
assert.equal(P.TIMETABLE_HOUR,96);assert.match(read('assets/site.css'),/@container course-block/);assert.ok(!read('modules/pomodoro/index.html').includes('timer-foot'));assert.match(read('modules/pomodoro/timer.js'),/setProperty\('--work-bottom','0px'\)/);
console.log('PASS: code normalization/Skill, academic dates/merge/backup, holiday deduplication/class safety, A+ package/backup/plans/stats, read-only timer counts, search/sorts and shortcut guards.');

// Background positioning and the mask use the same cover transform at every aspect ratio.
const timerSource=read('modules/pomodoro/timer.js'),layoutContext={};let dimensions;const properties={};
layoutContext.$=id=>({getBoundingClientRect:()=>id==='app'?dimensions:{width:225,right:255}});
layoutContext.document={querySelector:()=>({getBoundingClientRect:()=>({width:300,left:dimensions.width-326})}),documentElement:{style:{setProperty:(key,value)=>properties[key]=value}}};
layoutContext.state={prefs:{activity:'writing'}};
vm.createContext(layoutContext);
vm.runInContext(timerSource.match(/^function sceneCover.*$/m)[0]+'\n'+timerSource.match(/^function fitWindowEffects\(\)\{[\s\S]*?^\}/m)[0],layoutContext);
for(const [width,height] of [[1920,910],[1920,848],[1440,800],[1440,738],[1280,720],[1280,658],[390,844]]){
 dimensions={width,height,left:0};layoutContext.fitWindowEffects();
 const r=layoutContext.sceneCover(width,height),scale=Math.max(width/1672,height/941),desk=r.top+r.height*.76,depth=Math.max(96,height-desk);
 assert.equal(r.top,(height-941*scale)*.85);assert.equal(parseFloat(properties['--scene-y']),r.top);assert.equal(properties['--work-bottom'],'0px');
 for(const activity of ['writing','laptop']){
  layoutContext.state.prefs.activity=activity;layoutContext.fitWindowEffects();
  const actual=parseFloat(properties['--work-width']);assert.equal(properties['--work-width'],properties['--'+activity+'-width']);
  if(width>760){
   const safe=Math.max(180,Math.min(width/2-267,width/2-338)*2);
   const expected=activity==='writing'?Math.max(200,Math.min(820,depth*1.76,safe)):Math.max(240,Math.min(920,depth*2.25,height*.56*1.5,safe));
   assert.equal(actual,expected);assert(height-actual/1.5*(activity==='writing'?.85:.50)>=desk-1);
  }else assert.equal(actual,Math.max(activity==='writing'?140:160,Math.min(560,width*(activity==='writing'?.62:.68),height*.68)));
 }
}
const sceneCSS=read('modules/pomodoro/scene.css');for(const selector of ['.painted-bg{','.painted-bg:after{'])assert.ok(sceneCSS.split(selector).slice(1).some(rule=>rule.split('}')[0].includes('background-position:center 85%')));
console.log('PASS: 85% cover/mask alignment, activity-specific desk depth, bottom anchoring and mobile widths.');
