'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const C=require('../assets/learning-core.js'),Core=require('../modules/learning/assets/js/core.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),pkg=JSON.parse(read('scripts/fixtures/math-package.json'));
const state={deadlines:{[pkg.courseId]:{at:'2026-12-02T10:00:00+08:00'}},courses:[{linkedCourseId:pkg.courseId,professor:'測試教授',room:'測試教室'},{linkedCourseId:'other',room:'別科'}]};
const row=C.summary(pkg,['ch01-c01','unknown','ch01-c01'],{'ch01-ratio':'B'},state,Date.parse('2026-12-01T10:00:00+08:00'));
assert.equal(row.done,1);assert.equal(row.total,1);assert.equal(row.classes.length,1);assert.equal(row.classes[0].professor,'測試教授');assert.equal(row.chapters[0].mastery,'B');assert.equal(row.countdown,'剩餘 1 天');assert.equal(C.summary(pkg,[],{},{}).at,null);
const multi=structuredClone(pkg);multi.lessons[0].concepts.push({...multi.lessons[0].concepts[0],id:'ch01-c02'});assert.equal(C.next(multi,['ch01-c01'],'ch01-c01').conceptId,'ch01-c02');assert.equal(C.next(multi,[],'ch01-c02').conceptId,'ch01-c02');assert.equal(C.next(multi,['ch01-c01','ch01-c02']).conceptId,'ch01-c01');
const lessons=Array.from({length:7},(_,index)=>{
  const prefix='ch'+String(index+1).padStart(2,'0');
  return {id:prefix+'-test',concepts:Array.from({length:index===0?7:2},(_,i)=>({id:prefix+'-c'+String(i+1).padStart(2,'0')}))};
});
const allIds=lessons.flatMap(chapter=>chapter.concepts.map(concept=>concept.id));
const targets=[
  [['ch01-c06'],'ch01-c06','ch01-c07','ch01-test'],
  [['ch06-c02'],'ch06-c02','ch07-c01','ch07-test'],
  [['ch01-c02'],'ch01-c03','ch01-c03','ch01-test'],
  [['ch07-c02'],'ch07-c02','ch01-c01','ch01-test'],
  [allIds,'ch06-c02','ch06-c02','ch06-test'],
  [['ch01-c01'],'removed-id','ch01-c02','ch01-test']
];
for(const [completed,last,conceptId,chapterId] of targets)
  assert.deepEqual(C.next({lessons},completed,last),{chapterId,conceptId});
assert.equal(C.next({lessons:[]}),null);
assert.deepEqual(C.position(385,830,220,240,390,844),{left:162,top:596});assert.equal(C.moved({x:0,y:0},{x:6,y:8}),false);assert.equal(C.moved({x:0,y:0},{x:11,y:0}),true);
const html=read('index.html');assert.ok(!/learning-frame|bt-learning-toolbar|class="bt-import"|id="course-select"|resume-learning/.test(html));assert.match(html,/iframe id="pomodoro-frame"/);assert.match(html,/id="learning-overview"/);assert.match(html,/id="learning-reader"[^>]*hidden/);assert.match(html,/id="library-status"[^>]*role="status"[^>]*hidden/);
for(const file of ['assets/data.js','assets/library.js','assets/cloud-app.js','assets/settings.js','assets/learning-ui.js'])assert.ok(!read(file).includes('learning-frame'),file+' still reloads removed learning iframe');
for(const file of ['assets/learning-ui.js','assets/course-menu.js']){new vm.Script(read(file));assert.ok(!/\bconfirm\s*\(/.test(read(file)));}
// The actual menu controller: hold time, movement cancellation, click suppression and viewport clamping.
class El{constructor(){this.listeners={};this.style={};this.children=[];this.hidden=true;}addEventListener(t,f){(this.listeners[t]||=[]).push(f);}emit(t,e){for(const f of this.listeners[t]||[])f(e);}setAttribute(){}append(e){this.children.push(e);}replaceChildren(){this.children=[];}getBoundingClientRect(){return {width:220,height:240};}querySelector(){return this.children[0];}querySelectorAll(){return this.children;}focus(){}contains(e){return e===this||this.children.includes(e);}}
const doc=new El(),host=new El(),card=new El();doc.body=new El();doc.createElement=()=>new El();let timers=new Map(),serial=0,clock=0,called=0;const window={BlanktimeLearningCore:C};
vm.runInNewContext(read('assets/course-menu.js'),{window,document:doc,innerWidth:390,innerHeight:844,Date:{now:()=>clock},setTimeout:(f,ms)=>{assert.equal(ms,480);timers.set(++serial,f);return serial;},clearTimeout:id=>timers.delete(id)});
const menuApi=window.BlanktimeCourseMenu.bind(host,()=>({id:'course',element:card}),()=>[['課程詳細資訊',()=>called++]]),menu=doc.body.children[0];
let prevented=0;const event={target:card,button:0,clientX:385,clientY:830,preventDefault(){prevented++;},stopImmediatePropagation(){prevented++;}};
host.emit('pointerdown',event);host.emit('pointermove',{...event,clientX:370});assert.equal(timers.size,0);assert.equal(menu.hidden,true);
host.emit('pointerdown',event);const fire=[...timers.values()][0];fire();assert.equal(menu.hidden,false);assert.equal(menu.style.left,'162px');assert.equal(menu.style.top,'596px');host.emit('touchend',event);assert.equal(prevented,1);host.emit('click',event);assert.equal(prevented,3);menu.children[0].onclick();assert.equal(called,1);assert.equal(menu.hidden,true);
host.emit('contextmenu',event);assert.equal(menu.hidden,false);doc.emit('keydown',{key:'Escape',preventDefault(){}});assert.equal(menu.hidden,true);menuApi.show('course',5,5,card);doc.emit('scroll',{});assert.equal(menu.hidden,true);
// The real lazy loader must insert exactly one local script even for concurrent calls.
(async()=>{let appended=[];const w={},d={currentScript:{src:'http://127.0.0.1:8765/assets/local-math.js'},createElement:()=>({remove(){}}),head:{append:s=>appended.push(s)}};vm.runInNewContext(read('assets/local-math.js'),{window:w,document:d,URL});assert.equal(appended.length,0);assert.equal(w.MathJax.chtml.scale,1.04);assert.equal(w.MathJax.chtml.minScale,0.78);assert.equal(w.MathJax.chtml.fontURL,'http://127.0.0.1:8765/modules/learning/assets/vendor/mathjax/output/chtml/fonts/woff-v2');assert.equal(w.MathJax.chtml.adaptiveCSS,true);const a=w.ensureLocalMathJax(),b=w.ensureLocalMathJax();assert.equal(a,b);assert.equal(appended.length,1);assert.equal(appended[0].src,'http://127.0.0.1:8765/modules/learning/assets/vendor/mathjax/tex-chtml.js?v=3.2.2');w.MathJax.startup.promise=Promise.resolve();appended[0].onload();await a;await w.ensureLocalMathJax();assert.equal(appended.length,1);
const live={startup:{promise:Promise.resolve()},chtml:{scale:9}},liveW={MathJax:live};vm.runInNewContext(read('assets/local-math.js'),{window:liveW,document:d,URL});assert.equal(liveW.MathJax,live);assert.equal(liveW.MathJax.chtml.scale,9);assert.equal(liveW.ensureLocalMathJax(),live.startup.promise);
const nestedW={},nestedD={...d,currentScript:{src:'https://example.test/blanktime/assets/local-math.js?v=chtml1'}};vm.runInNewContext(read('assets/local-math.js'),{window:nestedW,document:nestedD,URL});assert.equal(nestedW.MathJax.chtml.fontURL,'https://example.test/blanktime/modules/learning/assets/vendor/mathjax/output/chtml/fonts/woff-v2');
const failW={},failD={...d,head:{append:s=>{appended=[s];}}};vm.runInNewContext(read('assets/local-math.js'),{window:failW,document:failD,URL});const failed=failW.ensureLocalMathJax();appended[0].onerror();await assert.rejects(failed,/無法載入/);failW.ensureLocalMathJax().catch(()=>{});assert.equal(appended.length,1);
console.log('PASS: native views/no learning iframe, card summaries, per-course progress/metadata, resume targets, context menu/480ms hold/movement/click suppression/Escape/scroll/viewport edges, MathJax lazy single local request and retry.');})();

const related={events:[{id:'later',type:'exam',title:'期末',courseId:pkg.courseId,date:'2026-12-10',importance:95},{id:'nearest',type:'assignment',title:'作業一',courseId:pkg.courseId,date:'2026-12-03',importance:75,note:'第一章'},{id:'done',type:'exam',courseId:pkg.courseId,date:'2026-12-01',completed:true}],deadlines:{[pkg.courseId]:{at:'2026-12-02T10:00:00+08:00'}}};
const summary=C.summary(pkg,[],{},related,Date.parse('2026-12-01T10:00:00+08:00'));assert.equal(summary.deadlineEventId,'nearest');assert.equal(summary.deadlineTitle,'作業一');assert.equal(summary.pending,summary.total);assert.equal(summary.warning,true);
const lessonTasks=C.courseTasks(pkg,[],{},related);assert.ok(lessonTasks.every(t=>t.deadline==='2026-12-03T23:59:00'));assert.ok(lessonTasks[0].title.includes('第1章・第1課'));
assert.match(html,/id="learning-course-hub"[^>]*hidden/);assert.match(html,/id="learning-all-courses"/);
