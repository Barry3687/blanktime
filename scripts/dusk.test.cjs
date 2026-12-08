'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../assets/course-state.js'),P=require('../assets/planner-core.js'),B=require('../assets/backup-core.js'),T=require('../modules/learning/assets/js/study-tools.js');
const {validatePackage:validate}=require('../skills/blanktime-study-coach/scripts/validate-package.cjs');
const pkg=JSON.parse(fs.readFileSync(__dirname+'/../skills/blanktime-study-coach/examples/minimal-package.json','utf8'));
const now=new Date('2026-11-26T08:00:00+08:00').getTime(),trash=C.trash(pkg,now,'delete-one');
assert.equal(trash.purgeAt-now,30*C.DAY);C.validate(trash,validate);
assert.equal(C.status(C.restore(trash,now+29*C.DAY,'restore-one')),'active');assert.throws(()=>C.restore(trash,trash.purgeAt,'too-late'),/期限/);
const purged=C.purge(trash,trash.purgeAt,'purge-one');assert.equal(purged.package,null);assert.throws(()=>C.resolve(purged,pkg,pkg),/永久清除/);
assert.throws(()=>C.resolve(C.restore(trash,now+1,'other-restore'),purged,trash),/另一裝置/);
let lib=C.apply({courses:{}},pkg);lib=C.apply(lib,trash);assert.equal(Object.keys(lib.courses).length,0);assert.ok(lib.trash[pkg.courseId]);lib=C.apply(lib,C.restore(trash,now+1,'restore-two'));assert.ok(lib.courses[pkg.courseId]);
const state=P.blank();state.deadlines={'course-a':{at:'2026-11-27T10:00:00+08:00',updatedAt:1},'course-b':{at:'2026-12-03T10:00:00+08:00',updatedAt:1}};P.validate(state);
state.events=[{id:'done',title:'done',date:'2026-11-25',start:'09:00',end:'10:00',type:'study',source:'plan',importance:0,completed:true,taskId:'work'}];
assert.equal(P.remainingMinutes(state,'work',90),30);
const plan=P.createPlan(state,[{id:'work',title:'剩餘工作',minutes:90,prerequisites:[]},{id:'soon',title:'先到期',minutes:30,deadline:state.deadlines['course-a'].at,prerequisites:[]}],'2026-11-26',7,now);
assert.equal(plan.events.filter(e=>e.taskId==='work').reduce((n,e)=>n+P.minutes(e.end)-P.minutes(e.start),0),60,'remaining 30 minutes rounds up to one whole hour');assert.equal(plan.events.find(e=>e.type==='study').taskId,'soon');
state.courses=[{id:'fixed',title:'課程',weekday:4,start:'09:00',end:'12:00',from:'2026-11-01',to:'2026-12-31',exceptions:[],skipHolidays:true,updatedAt:1}];
const moved=P.reschedule(state,'fixed','2026-11-26','2026-11-27','10:05','12:05',now,'make-up');assert.ok(moved.courses[0].exceptions.includes('2026-11-26'));assert.equal(P.forDay(moved,'2026-11-26').filter(e=>e.type==='class').length,0);assert.equal(P.forDay(moved,'2026-11-27')[0].start,'10:05');
assert.ok(P.createPlan(moved,[{id:'task',title:'工作',minutes:240,prerequisites:[]}],'2026-11-27',1,now).events.filter(e=>e.type==='study').every(e=>P.minutes(e.end)<=605||P.minutes(e.start)>=725));
const base={format:'blanktime.backup/v2',library:{courses:{}},progress:{},mastery:{},lastPositions:{},schedule:P.blank(),timerRecords:[{id:'focus-1',at:now}],preferences:{font:'standard',reduced:false}};
const old={format:'blanktime.backup/v1',library:{courses:{[pkg.courseId]:pkg}},progress:{[pkg.courseId]:['ch01-c01']},mastery:{[pkg.courseId]:{'ch01-ratio':'B'}}};
const restored=B.merge(base,old,validate);assert.equal(restored.progress[pkg.courseId][0],'ch01-c01');
const full={...restored,library:C.apply(restored.library,trash),schedule:moved,timerRecords:[{id:'focus-2',at:now+1}]};B.validate(full,validate);
const result=B.merge(base,full,validate);assert.ok(result.library.trash[pkg.courseId]);assert.equal(result.timerRecords.length,2);assert.ok(result.schedule.deadlines['course-a']);
const dead={...base,library:C.apply(base.library,purged)};assert.equal(B.merge(dead,old,validate).library.courses[pkg.courseId],undefined);
const wrong=JSON.parse(JSON.stringify(old));wrong.library.courses[pkg.courseId].title='不同教材';assert.throws(()=>B.merge(restored,wrong,validate),/衝突/);
const prompt=T.reviewPrompt(pkg.lessons[0],pkg.lessons[0].concepts[0],0,'我的步驟');assert.match(prompt,/我的步驟/);assert.match(prompt,/頁碼 1/);assert.match(prompt,/A\. 7 顆/);
const points=P.layoutMatrix(Array.from({length:6},(_,i)=>({id:String(i),title:'相近事項',deadline:'2026-11-26T10:00:00+08:00',importance:85})),320,600,now);
for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){const a=points[i],b=points[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'matrix labels overlap');}
for(const width of [320,900])for(const n of [0,1,6,12]){const items=Array.from({length:n},(_,i)=>({id:'m'+i,title:'矩陣事項'+i,deadline:'2026-11-26T10:00:00+08:00',importance:i%3?85:40}));const size=P.matrixSize(items,width,now),pts=P.layoutMatrix(items,width,size.height,now,size.split);
  assert.ok(size.split>=120&&size.height-size.split>=120,'matrix halves too short');
  for(const a of pts){assert.ok(!a.overflow&&a.x>=0&&a.x+a.w<=width,'matrix label outside plot');assert.ok(a.y<size.split?a.y>=28&&a.y+a.h<=size.split:a.y>=size.split&&a.y+a.h<=size.height-28,'matrix label in watermark band or across midline');if(width<480)assert.equal(a.w,width/2-9);}
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const a=pts[i],b=pts[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'matrix labels overlap at '+width+'px/'+n);}}
{const top=Array.from({length:6},(_,i)=>({id:'t'+i,title:'上方',deadline:'2026-11-26T10:00:00+08:00',importance:90})),size=P.matrixSize(top,320,now);assert.ok(size.height-size.split<=130,'empty bottom half should stay short');}
const lesson=fs.readFileSync(__dirname+'/../modules/learning/chapters/lesson.html','utf8'),ctx={window:{}};vm.runInNewContext(lesson.match(/<script>(window.MathJax=[\s\S]*?)<\/script>/)[1],ctx);assert.equal(ctx.window.MathJax.tex.inlineMath[0][0],'\\(');assert.equal(ctx.window.MathJax.tex.displayMath[0][0],'\\[');
assert.ok(fs.statSync(__dirname+'/../modules/learning/assets/vendor/mathjax/tex-chtml.js').size>1000000);assert.ok(!lesson.includes('cdn.jsdelivr'));const vendor=__dirname+'/../modules/learning/assets/vendor/mathjax/';assert.ok(!fs.readFileSync(vendor+'tex-chtml.js','utf8').includes('cdn.jsdelivr'));const fonts=fs.readdirSync(vendor+'output/chtml/fonts/woff-v2');assert.equal(fonts.filter(f=>f.endsWith('.woff2')).length,23);for(const file of fonts)assert.equal(fs.readFileSync(vendor+'output/chtml/fonts/woff-v2/'+file).subarray(0,4).toString(),'wOF2');assert.equal(ctx.window.MathJax.chtml.fontURL,'../assets/vendor/mathjax/output/chtml/fonts/woff-v2');assert.equal(ctx.window.MathJax.chtml.scale,1.04);assert.ok(!fs.readFileSync(__dirname+'/../modules/learning/assets/js/lesson.js','utf8').includes('/api/'));
assert.ok(!fs.existsSync(vendor+'tex-svg.js'));assert.ok(fs.readFileSync(__dirname+'/preview-offline.py','utf8').includes("font-src 'self'"));
console.log('PASS: 30-day lifecycle, stale-device protection, v1/v2 backup merge, course deadlines, completed minutes, rescheduling, quadrant collisions, review prompt and local MathJax configuration.');
