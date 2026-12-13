'use strict';
// Runs the real storage, Repository and account coordinator together. Auth/RPC
// are simulated here; these tests never sign in to the production service.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const clone=value=>JSON.parse(JSON.stringify(value));
const settle=async()=>{for(let i=0;i<25;i++)await new Promise(resolve=>setImmediate(resolve));};
function harness(search='',sharedRows=new Map()){
  const memory=new Map(),listeners=new Map(),nodes=new Map(),rows=sharedRows,writes=[],ownerChanges=[],frameLoads=[],homes=[],reads={full:0,versions:0,rows:[]},timers=[];
  let actor=A,networkDown=false,authChange,holdNextPut=null,failReads=false,verifyBlock=null,invalidUser=false,verificationCalls=0;
  const node=id=>{if(!nodes.has(id))nodes.set(id,{getAttribute(name){return name==='src'?'modules/pomodoro/index.html?v=current-test':null;},set src(value){frameLoads.push(value);},dataset:{},textContent:'',hidden:false,disabled:false,replaceChildren(){},append(){},showModal(){},close(){}});return nodes.get(id);};
  const window={
    document:{getElementById:node,querySelectorAll:()=>[],addEventListener:(name,fn)=>{listeners.set("doc:"+name,[fn]);},createElement:()=>({})},
    localStorage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,String(value)),removeItem:key=>memory.delete(key),key:index=>[...memory.keys()][index],get length(){return memory.size;}},
    addEventListener:(name,fn)=>{if(!listeners.has(name))listeners.set(name,[]);listeners.get(name).push(fn);},
    dispatchEvent:event=>{for(const fn of listeners.get(event.type)||[])fn(event);},
    BlanktimeLearningUI:{home(){homes.push(true);}},BlanktimeValidate(){},LectureWorkspace:{resetMaterials(){}},
  };
  window.parent=window;
  const context=vm.createContext({window,document:window.document,navigator:{onLine:true},location:{origin:'https://example.test',pathname:'/',search},crypto:{randomUUID},URL,URLSearchParams,console,
    CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail;}},Event:class{constructor(type){this.type=type;}},setInterval(){},setTimeout:(fn,ms)=>ms>=1000?timers.push({fn,ms}):setTimeout(fn,ms),
    fetch:async url=>{if(networkDown&&url!=='cloud/config.json')throw new TypeError('Failed to fetch');return {ok:true,json:async()=>url==='cloud/config.json'?{supabaseUrl:'https://test.supabase.co',publishableKey:'sb_publishable_test',redirectUrl:'https://example.test/'}:{external:{google:true}}};}});
  const run=file=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  for(const file of ['assets/value.js','assets/storage.js','assets/study-meta.js','assets/planner-core.js','assets/learning-core.js','assets/course-state.js','skills/blanktime-study-coach/scripts/svg-safety.js','assets/package-validator.js','assets/data.js','cloud/client.js'])run(file);
  const originalOwner=window.BlanktimeStore.setOwner;window.BlanktimeStore.setOwner=id=>{ownerChanges.push(id);originalOwner(id);};
  const rowKey=(owner,kind,id)=>owner+':'+kind+':'+id;
  const seed=(owner,kind,id,payload,revision=1)=>rows.set(rowKey(owner,kind,id),{user_id:owner,kind,document_id:id,payload:clone(payload),revision});
  const rpc=async(name,args)=>{
    if(networkDown)throw new TypeError('Failed to fetch');
    const owner=actor;
    if(name==='blanktime_read_documents'&&failReads)return {error:Error('simulated network failure')};
    if(name==='blanktime_read_documents')reads.full++;
    if(name==='blanktime_read_documents')return {data:{documents:[...rows.values()].filter(row=>row.user_id===owner).map(clone),server_now:Date.now()}};
    if(holdNextPut){const wait=holdNextPut;holdNextPut=null;await wait;}
    const key=rowKey(owner,args.p_kind,args.p_document_id),old=rows.get(key);
    if((old?.revision||0)!==args.p_expected_revision)return {data:{ok:false,conflict:true,document:clone(old),server_now:Date.now()}};
    seed(owner,args.p_kind,args.p_document_id,args.p_payload,(old?.revision||0)+1);
    writes.push({owner,...clone(args)});
    return {data:{ok:true,document:clone(rows.get(key)),server_now:Date.now()}};
  };
  // Minimal PostgREST stand-in: RLS scopes rows to the signed-in user; select() returns only the named columns.
  const from=table=>({select(columns){
    assert.equal(table,'blanktime_documents');const filters=[],owner=actor;
    const query={eq(name,value){filters.push(row=>row[name]===value);return query;},in(name,values){filters.push(row=>values.includes(row[name]));return query;},
      then(resolve,reject){return Promise.resolve().then(()=>{
        if(networkDown)return {error:new TypeError('Failed to fetch')};
        if(failReads)return {error:Error('simulated network failure')};
        const found=[...rows.values()].filter(row=>row.user_id===owner&&filters.every(test=>test(row)));
        if(columns.includes('payload'))reads.rows.push(...found.map(row=>row.kind+':'+row.document_id));else reads.versions++;
        return {data:found.map(row=>clone(Object.fromEntries(columns.split(',').filter(c=>row[c]!==undefined).map(c=>[c,row[c]]))))};
      }).then(resolve,reject);}};
    return query;}});
  const client={rpc,from,auth:{getUser:async()=>{verificationCalls++;if(networkDown)throw new TypeError('Failed to fetch');const id=actor;if(verifyBlock){const waiting=verifyBlock;verifyBlock=null;await waiting;}return invalidUser?{error:Error('invalid session'),data:{user:null}}:{data:{user:{id,email:id+'@example.test'}}};},getSession:async()=>({data:{session:{user:{id:actor}}}}),onAuthStateChange:fn=>{authChange=fn;}}};
  window.BlanktimeCloud.connect=async()=>({client,repository:new window.BlanktimeCloud.Repository({rpc:async(name,args)=>(await rpc(name,args)).data,uuid:randomUUID}),signIn:async()=>{},signOut:async()=>{actor=null;authChange('SIGNED_OUT',null);}});
  return {window,context,rows,writes,reads,timers,node,seed,ownerChanges,frameLoads,homes,async replay(event,session){authChange(event,session);await new Promise(r=>setTimeout(r,5));await settle();},async visible(){for(const fn of listeners.get("doc:visibilitychange")||[])fn();await settle();},start:async()=>{run('assets/cloud-app.js');await settle();},get:(owner,kind,id)=>clone(rows.get(rowKey(owner,kind,id))),
    async switchTo(owner){actor=owner;authChange(owner?'SIGNED_IN':'SIGNED_OUT',owner?{user:{id:owner}}:null);await new Promise(resolve=>setTimeout(resolve,5));await settle();},
    get verificationCalls(){return verificationCalls;},holdVerify(){let release;verifyBlock=new Promise(r=>release=r);return release;},invalidUser(value){invalidUser=value;},
    holdPut(){let release;holdNextPut=new Promise(resolve=>{release=resolve;});return release;},
    failReads(value){failReads=value;},
    network(up){networkDown=!up;context.navigator.onLine=up;},
    async online(){for(const fn of listeners.get('online')||[])fn();await new Promise(r=>setTimeout(r,5));await settle();},
    async retry(){await node('account-retry').onclick();await settle();}
  };
}
async function main(){
  const h=harness(),key='blanktime:learning:progress:course-a';
  h.seed(A,'progress','course-a',{completed:['old'],lastId:'old',generation:'g1'});
  await h.start();
  const store=h.window.BlanktimeStore;
  assert.equal(store.owner,A);assert.deepEqual(JSON.parse(store.getItem(key)),['old']);
  const baseline={owners:h.ownerChanges.length,frames:h.frameLoads.length,homes:h.homes.length};
  for(const event of ['SIGNED_IN','SIGNED_IN','USER_UPDATED'])await h.replay(event,{user:{id:A}});
  await h.visible();await h.retry();
  assert.equal(h.ownerChanges.length,baseline.owners,'same account replay must not call setOwner');assert.equal(h.frameLoads.length,baseline.frames,'focus sync must not reload timer iframe');assert.equal(h.homes.length,baseline.homes,'focus sync must not reset learning view');assert.equal(h.frameLoads[0],'modules/pomodoro/index.html?v=current-test');
  // Exact UI reset sequence: clearing two keys must not turn reset into union.
  store.removeItem(key);store.removeItem(key+':last');await settle();await h.retry();
  assert.deepEqual(h.get(A,'progress','course-a').payload.completed,[]);
  assert.equal(h.get(A,'progress','course-a').payload.lastId,null);
  assert.notEqual(h.get(A,'progress','course-a').payload.generation,'g1');
  assert.deepEqual(JSON.parse(store.getItem('blanktime:sync:pending:v1')),{});
  // Another lesson completed while a reset is waiting for its server response.
  store.setItem(key,'["before-reset"]');await settle();await h.retry();
  const release=h.holdPut();store.removeItem(key);store.removeItem(key+':last');await settle();
  store.setItem(key,'["after-reset"]');store.setItem(key+':last','after-reset');
  release();await settle();await h.retry();
  assert.deepEqual(h.get(A,'progress','course-a').payload.completed,['after-reset']);
  assert.equal(h.get(A,'progress','course-a').payload.lastId,'after-reset');
  // A reset on a different device must not be undone by an offline completion.
  h.context.navigator.onLine=false;store.setItem(key,'["after-reset","offline"]');
  const old=h.get(A,'progress','course-a');h.seed(A,'progress','course-a',{completed:[],lastId:null,generation:'remote-reset'},old.revision+1);
  h.context.navigator.onLine=true;await h.retry();
  assert.deepEqual(h.get(A,'progress','course-a').payload.completed,[]);
  assert.ok(JSON.parse(store.getItem('blanktime:sync:pending:v1'))['progress:course-a']);
  assert.match(h.node('account-status').textContent,/重設過進度/);
  // Account switching keeps pending work and private caches with their owner.
  h.seed(B,'progress','course-a',{completed:['b-only'],lastId:'b-only',generation:'b1'});
  await h.switchTo(B);assert.equal(h.ownerChanges.filter(x=>x===null).length,0);assert.equal(store.owner,B);assert.deepEqual(JSON.parse(store.getItem(key)),['b-only']);
  assert.equal(store.getItem('blanktime:sync:pending:v1'),null);
  await h.switchTo(A);assert.deepEqual(JSON.parse(store.getItem(key)),['after-reset','offline']);
  assert.ok(JSON.parse(store.getItem('blanktime:sync:pending:v1'))['progress:course-a']);
  // A late reply for A cannot change B's DOM/cache/repository.
  const late=harness();await late.start();const unblock=late.holdPut();
  late.window.BlanktimeStore.setItem(key,'["late-a"]');await settle();await late.switchTo(B);
  unblock();await settle();
  assert.equal(late.window.BlanktimeStore.owner,B);assert.equal(late.window.BlanktimeStore.getItem(key),null);
  assert.equal(late.get(A,'progress','course-a').payload.completed[0],'late-a');
  const verifying=harness();await verifying.start();const verifiedBefore=verifying.frameLoads.length,releaseVerify=verifying.holdVerify();await verifying.switchTo(B);assert.equal(verifying.window.BlanktimeStore.owner,A,'keep the previous owner until identity is verified');assert.equal(verifying.frameLoads.length,verifiedBefore);const calls=verifying.verificationCalls;await verifying.replay('SIGNED_IN',{user:{id:B}});assert.equal(verifying.verificationCalls,calls,'same pending identity must reuse verification');releaseVerify();await settle();assert.equal(verifying.window.BlanktimeStore.owner,B);assert.equal(verifying.frameLoads.length,verifiedBefore+1);assert.ok(!verifying.ownerChanges.includes(null));
  const lateIdentity=harness();await lateIdentity.start();const releaseIdentity=lateIdentity.holdVerify();await lateIdentity.switchTo(B);await lateIdentity.replay('SIGNED_IN',{user:{id:A}});releaseIdentity();await settle();assert.equal(lateIdentity.window.BlanktimeStore.owner,A,'late verification must not override the latest identity event');
  const invalid=harness();await invalid.start();invalid.invalidUser(true);await invalid.switchTo(B);assert.equal(invalid.window.BlanktimeStore.owner,null,'verified invalid session must clear private identity');
  const signedOut=harness();await signedOut.start();const beforeLogout=signedOut.frameLoads.length;await signedOut.switchTo(null);assert.equal(signedOut.window.BlanktimeStore.owner,null);assert.equal(signedOut.frameLoads.length,beforeLogout+1);await signedOut.replay('SIGNED_OUT',null);assert.equal(signedOut.frameLoads.length,beforeLogout+1,'duplicate guest session must not reset');
  const offline=harness();offline.failReads(true);await offline.start();
  offline.context.navigator.onLine=false;
  offline.window.BlanktimeStore.setItem(key,'["saved-during-outage"]');
  assert.ok(JSON.parse(offline.window.BlanktimeStore.getItem('blanktime:sync:pending:v1'))['progress:course-a'],'initial pull failure must not discard subsequent edits');
  offline.failReads(false);offline.context.navigator.onLine=true;await offline.retry();
  assert.deepEqual(offline.get(A,'progress','course-a').payload.completed,['saved-during-outage']);
  const expired=harness('?error=invalid_request&error_code=bad_oauth_state');await expired.start();
  assert.match(expired.node('account-status').textContent,/授權已逾時/);
  assert.equal(expired.node('account-login').disabled,false,'a failed callback must still allow a fresh sign-in');
  // Course lifecycle uses the existing course/progress/mastery document kinds.
  const pkg=JSON.parse(fs.readFileSync(path.join(__dirname,'../skills/blanktime-study-coach/examples/minimal-package.json'),'utf8'));
  const svgExample=JSON.parse(fs.readFileSync(path.join(__dirname,'../skills/blanktime-study-coach/examples/chalkboard-package.json'),'utf8'));const svgBlock=svgExample.lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg');pkg.lessons[0].concepts[0].sections[0].blocks.push(svgBlock);const microConcept=pkg.lessons[0].concepts[0];microConcept.sourceSummary='自編同步測試';microConcept.takeaway='**一個觀念**';microConcept.nextPreview='下一課';microConcept.practice={prompt:'短題',referenceSteps:['一步'],examShortcut:'精簡'};microConcept.quiz.solution='完整解法';microConcept.quiz.examShortcut='最短列式';microConcept.sections.push({title:'擴充區塊',blocks:[{type:'table',headers:['量','值'],rows:[['$I$','1']]},{type:'list',items:['**步驟**']},{type:'box',lines:['結論']}]});
  const life=harness();life.seed(A,'course',pkg.courseId,pkg);life.seed(A,'progress',pkg.courseId,{completed:['ch01-c01'],lastId:'ch01-c01'});life.seed(A,'mastery',pkg.courseId,{'ch01-ratio':'C'});await life.start();
  life.window.BlanktimeData.lifecycle(pkg.courseId,'trash');await settle();await life.retry();
  assert.equal(life.get(A,'course',pkg.courseId).payload.status,'trashed');
  assert.deepEqual(life.get(A,'progress',pkg.courseId).payload.completed,['ch01-c01']);
  life.window.BlanktimeData.lifecycle(pkg.courseId,'restore');await settle();await life.retry();
  assert.equal(life.get(A,'course',pkg.courseId).payload.status,'active');
  assert.ok(life.window.BlanktimeData.library().courses[pkg.courseId]);assert.equal(life.window.BlanktimeData.library().courses[pkg.courseId].lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg').svg,svgBlock.svg);
  const expiredDoc=life.window.BlanktimeCourseState.trash(pkg,Date.now()-31*86400000,randomUUID());
  const oldCourse=life.get(A,'course',pkg.courseId);life.seed(A,'course',pkg.courseId,expiredDoc,oldCourse.revision+1);
  await life.retry();await settle();await life.retry();await life.retry();
  assert.equal(life.get(A,'course',pkg.courseId).payload.status,'purged');
  assert.equal(life.get(A,'course',pkg.courseId).payload.package,null);
  assert.ok(life.get(A,'progress',pkg.courseId).payload._coursePurged);
  assert.ok(life.get(A,'mastery',pkg.courseId).payload._coursePurged);
  assert.equal(life.window.BlanktimeData.progress(pkg.courseId).length,0);
  assert.throws(()=>life.window.BlanktimeData.importPackage(pkg),/永久清除/);
  assert.ok(life.writes.every(w=>['course','progress','mastery','timer','schedule'].includes(w.p_kind)));
  // Two independent stores/Repositories share only the simulated remote database.
  const db=new Map(),deviceA=harness('',db),deviceB=harness('',db);
  deviceA.seed(A,'course',pkg.courseId,pkg);deviceA.seed(A,'progress',pkg.courseId,{completed:['ch01-c01'],lastId:'ch01-c01'});
  deviceA.seed(A,'mastery',pkg.courseId,{'ch01-ratio':'F'});
  await deviceA.start();await deviceB.start();
  const conceptId='ch01-c01',da=deviceA.window.BlanktimeData,dbd=deviceB.window.BlanktimeData;
  da.updateStudyMeta(pkg.courseId,()=>({notes:{[conceptId]:{text:'筆記',updatedAt:30}},bookmarks:{[conceptId]:{starred:true,updatedAt:30}},reviews:{[conceptId]:{lastReviewedAt:30,intervalDays:1,streak:0,updatedAt:30}}}));
  await settle();await deviceA.retry();await deviceB.retry();
  assert.equal(dbd.studyMeta(pkg.courseId).notes[conceptId].text,'筆記');
  dbd.updateStudyMeta(pkg.courseId,m=>({...m,notes:{[conceptId]:{text:'',updatedAt:40}}}));
  await settle();await deviceB.retry();await deviceA.retry();
  assert.equal(da.studyMeta(pkg.courseId).notes[conceptId].text,'');
  deviceB.context.navigator.onLine=false;
  dbd.updateStudyMeta(pkg.courseId,m=>({...m,folders:{exam:{name:'課程資料夾',order:0,updatedAt:50}},
    chapterFolders:{[pkg.lessons[0].id]:{folderId:'exam',updatedAt:50}},courseNotes:{sync:{title:'離線課程筆記',content:'驗證保存',updatedAt:50}}}));
  da.resetStudyProgress(pkg.courseId);await settle();await deviceA.retry();await deviceB.retry();
  assert.equal(dbd.studyMeta(pkg.courseId).bookmarks[conceptId].starred,true);assert.equal(dbd.studyMeta(pkg.courseId).notes[conceptId].text,'');
  deviceB.context.navigator.onLine=true;
  await deviceB.retry();await deviceB.retry();await deviceA.retry();
  assert.equal(da.studyMeta(pkg.courseId).folders.exam.name,'課程資料夾');
  assert.equal(da.studyMeta(pkg.courseId).chapterFolders[pkg.lessons[0].id].folderId,'exam');
  assert.equal(da.studyMeta(pkg.courseId).courseNotes.sync.content,'驗證保存');
  assert.equal(da.progress(pkg.courseId).length,0);
  assert.equal(dbd.progress(pkg.courseId).length,0);assert.equal(dbd.studyMeta(pkg.courseId).reviews,undefined);
  deviceA.window.BlanktimeStore.setItem('blanktime:learning:progress:'+pkg.courseId,JSON.stringify([conceptId]));await settle();await deviceA.retry();await deviceB.retry();
  deviceA.window.BlanktimeData.lifecycle(pkg.courseId,'trash');await settle();await deviceA.retry();await deviceB.retry();
  assert.ok(deviceB.window.BlanktimeData.library().trash[pkg.courseId]);
  assert.deepEqual(Array.from(deviceB.window.BlanktimeData.progress(pkg.courseId)),['ch01-c01']);
  deviceB.window.BlanktimeData.lifecycle(pkg.courseId,'restore');await settle();await deviceB.retry();await deviceA.retry();
  assert.ok(deviceA.window.BlanktimeData.library().courses[pkg.courseId]);assert.equal(deviceA.window.BlanktimeData.library().courses[pkg.courseId].lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg').svg,svgBlock.svg);assert.deepEqual(JSON.parse(JSON.stringify(deviceA.window.BlanktimeData.library().courses[pkg.courseId].lessons[0].concepts[0])),microConcept);
  assert.equal(JSON.parse(deviceA.window.BlanktimeStore.getItem('blanktime:mastery:'+pkg.courseId))['ch01-ratio'],'F');
  const scheduleKey='blanktime:planner:v1',pa=deviceA.window.BlanktimePlannerCore;
  let sa=pa.blank();sa.reminderPrefs={examEnabled:true,updatedAt:3};sa.deadlines={[pkg.courseId]:{at:'2026-12-03T10:00:00+08:00',updatedAt:1}};
  deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(sa));await settle();await deviceA.retry();await deviceB.retry();
  assert.equal(JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey)).deadlines[pkg.courseId].at,sa.deadlines[pkg.courseId].at);
  assert.equal(JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey)).reminderPrefs.examEnabled,true);
  deviceB.context.navigator.onLine=false;
  const offlinePlan=JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey));
  offlinePlan.timerTags={'tag-same':{courseId:'older',updatedAt:10},'tag-other':{courseId:pkg.courseId,updatedAt:10}};
  deviceB.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(offlinePlan));await settle();
  const latestPlan=JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey));
  latestPlan.timerTags={'tag-same':{courseId:pkg.courseId,updatedAt:20}};
  deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(latestPlan));await settle();await deviceA.retry();
  deviceB.context.navigator.onLine=true;await deviceB.retry();await deviceB.retry();await deviceA.retry();
  assert.deepEqual(JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey)).timerTags,{'tag-same':{courseId:pkg.courseId,updatedAt:20},'tag-other':{courseId:pkg.courseId,updatedAt:10}});

  sa=JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey));
  sa.courses=[{id:'fixed',title:'固定課程',weekday:4,start:'09:00',end:'12:00',from:'2026-11-01',to:'2026-12-31',exceptions:[],skipHolidays:true,updatedAt:1}];
  sa=pa.reschedule(sa,'fixed','2026-11-26','2026-11-27','10:05','12:05',Date.now(),'makeup');
  deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(sa));await settle();await deviceA.retry();await deviceB.retry();
  const sb=JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey));assert.ok(sb.courses[0].exceptions.includes('2026-11-26'));assert.equal(sb.events[0].start,'10:05');
  const localSchedule=device=>()=>JSON.parse(device.window.BlanktimeStore.getItem(scheduleKey));
  deviceA.window.BlanktimePlanner={read:localSchedule(deviceA)};
  deviceB.window.BlanktimePlanner={read:localSchedule(deviceB)};
  const empty=deviceA.window.BlanktimeLearningCore.catalog(localSchedule(deviceA)(),{})[0].courseId;
  da.updateStudyMeta(empty,()=>({courseNotes:{before:{title:'綁定前筆記',content:'先寫的內容',updatedAt:60}}}));
  await settle();await deviceA.retry();await deviceB.retry();
  assert.equal(dbd.studyMeta(empty).courseNotes.before.content,'先寫的內容');
  da.renameCourse(empty,'新的固定課程');
  assert.equal(localSchedule(deviceA)().courses[0].title,'新的固定課程');
  assert.equal(deviceA.window.BlanktimeLearningCore.catalog(localSchedule(deviceA)(),{})[0].courseId,empty);
  const material={...clone(pkg),courseId:'bonded-note-course'};
  da.importPackage(material,empty);
  await settle();await deviceA.retry();await deviceB.retry();
  assert.equal(da.studyMeta(material.courseId).courseNotes.before.content,'先寫的內容');
  assert.equal(dbd.studyMeta(material.courseId).courseNotes.before.content,'先寫的內容');
  da.renameChapter(material.courseId,material.lessons[0].id,'新的章節名稱');
  da.renameCourse(material.courseId,'課表與教材同名');
  assert.equal(da.library().courses[material.courseId].lessons[0].title,'新的章節名稱');
  assert.equal(da.library().courses[material.courseId].title,'課表與教材同名');
  assert.equal(localSchedule(deviceA)().courses[0].title,'課表與教材同名');
  assert.equal(da.studyMeta(material.courseId).courseNotes.before.content,'先寫的內容');
  await settle();await deviceA.retry();await deviceB.retry();
  assert.equal(dbd.library().courses[material.courseId].title,'課表與教材同名');
  // Manual incomplete is distinct from an upcoming default state and is synced.
  let currentSchedule=JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey));
  currentSchedule.events.push({id:'study-slot',title:'同步讀書時段',type:'study',source:'plan',date:'2026-12-01',start:'13:00',end:'14:00',importance:0,completed:false,updatedAt:1});
  currentSchedule=pa.markStudy(currentSchedule,'study-slot',false,Date.now());deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(currentSchedule));await settle();await deviceA.retry();await deviceB.retry();
  assert.equal(JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey)).events.find(e=>e.id==='study-slot').manualIncomplete,true);
  currentSchedule=pa.undoClassChange(JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey)),'fixed','2026-11-26',Date.now());deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(currentSchedule));await settle();await deviceA.retry();await deviceB.retry();
  assert.ok(!JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey)).events.some(e=>e.id==='makeup'));
  currentSchedule=pa.cancelClass(JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey)),'fixed','2026-11-26',Date.now());deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(currentSchedule));await settle();await deviceA.retry();await deviceB.retry();
  assert.ok(JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey)).courses[0].exceptions.includes('2026-11-26'));
  deviceA.window.BlanktimeStore.setItem('blanktime:mastery:'+pkg.courseId,JSON.stringify({[pkg.lessons[0].id]:'A+'}));await settle();await deviceA.retry();await deviceB.retry();assert.equal(JSON.parse(deviceB.window.BlanktimeStore.getItem('blanktime:mastery:'+pkg.courseId))[pkg.lessons[0].id],'A+');
  deviceB.context.navigator.onLine=false;
  const stale=clone(pkg);stale.revision=2;deviceB.window.BlanktimeData.importPackage(stale);
  deviceA.window.BlanktimeData.lifecycle(pkg.courseId,'trash');await settle();await deviceA.retry();
  deviceA.window.BlanktimeData.lifecycle(pkg.courseId,'purge');await settle();await deviceA.retry();await deviceA.retry();
  deviceB.context.navigator.onLine=true;await deviceB.retry();await deviceB.retry();
  assert.ok(deviceB.window.BlanktimeData.library().removed[pkg.courseId]);
  assert.equal(deviceB.window.BlanktimeData.progress(pkg.courseId).length,0);
  assert.equal(db.get(A+':course:'+pkg.courseId).payload.status,'purged');
  assert.equal(deviceB.window.BlanktimeStore.getItem('blanktime:study-meta:'+pkg.courseId),null);
  assert.equal(JSON.parse(deviceB.window.BlanktimeStore.getItem('blanktime:sync:pending:v1'))['course:'+pkg.courseId],undefined);
  // New event metadata follows the existing schedule CAS path across clients.
  let linkedState=JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey));
  linkedState.events.push({id:'linked-course-exam',title:'關聯期中考',type:'exam',source:'user',date:'2026-12-02',importance:95,courseId:pkg.courseId,note:'第1至3章',updatedAt:Date.now()});
  deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(linkedState));await settle();await deviceA.retry();await deviceB.retry();
  const linkedOnB=JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey));assert.equal(linkedOnB.events.find(e=>e.id==='linked-course-exam').note,'第1至3章');assert.equal(linkedOnB.events.find(e=>e.id==='linked-course-exam').courseId,pkg.courseId);
  const onB=linkedOnB.events.find(e=>e.id==='linked-course-exam');onB.note='第1至4章';onB.completed=true;onB.updatedAt=Date.now()+100;
  deviceB.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(linkedOnB));await settle();await deviceB.retry();await deviceA.retry();
  const backOnA=JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey)).events.find(e=>e.id==='linked-course-exam');assert.equal(backOnA.note,'第1至4章');assert.equal(backOnA.completed,true);
  const calendarState=JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey));calendarState.academicMarks={winterStart:'2026-12-25',winterEnd:'2027-02-14',summerStart:'',summerEnd:'',updatedAt:Date.now()};calendarState.calendarPrefs={showTaiwanHolidays:false,updatedAt:Date.now()};
  deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(calendarState));await settle();await deviceA.retry();await deviceB.retry();const calendarOnB=JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey));assert.equal(calendarOnB.academicMarks.winterEnd,'2027-02-14');assert.equal(calendarOnB.calendarPrefs.showTaiwanHolidays,false);
  const sharedAppearance=JSON.parse(deviceA.window.BlanktimeStore.getItem(scheduleKey));sharedAppearance.uiPrefs={theme:'paper',font:'large',reduced:true,updatedAt:Date.now()};sharedAppearance.studyCourses=[{id:'study:sync-test',title:'未放教材的課程',code:'EE2001-B',professor:'測試',room:'R101',updatedAt:Date.now()}];sharedAppearance.prefs.dayEnd=1500;
  deviceA.window.BlanktimeStore.setItem(scheduleKey,JSON.stringify(sharedAppearance));await settle();await deviceA.retry();await deviceB.retry();const appearanceOnB=JSON.parse(deviceB.window.BlanktimeStore.getItem(scheduleKey));assert.equal(appearanceOnB.uiPrefs.theme,'paper');assert.equal(appearanceOnB.uiPrefs.font,'large');assert.equal(appearanceOnB.studyCourses[0].code,'EE2001-B');assert.equal(appearanceOnB.prefs.dayEnd,1500);
  // Idle sync asks for versions only; a remote change downloads just that document.
  const light=harness();light.seed(A,'course',pkg.courseId,pkg);light.seed(A,'progress',pkg.courseId,{completed:['ch01-c01'],lastId:'ch01-c01'});await light.start();await light.retry();
  const base={full:light.reads.full,rows:light.reads.rows.length,versions:light.reads.versions};
  await light.retry();await light.visible();
  assert.equal(light.reads.full,base.full,'idle sync must not download everything');assert.equal(light.reads.rows.length,base.rows,'idle sync must not download any document');assert.ok(light.reads.versions>base.versions);
  light.seed(A,'mastery',pkg.courseId,{[pkg.lessons[0].id]:'B'},9);await light.retry();
  assert.deepEqual(light.reads.rows.slice(base.rows),['mastery:'+pkg.courseId]);assert.equal(light.reads.full,base.full);
  assert.equal(JSON.parse(light.window.BlanktimeStore.getItem('blanktime:mastery:'+pkg.courseId))[pkg.lessons[0].id],'B');
  // Notes are grouped: local at once, one cloud write per window; everything else is sent immediately.
  let stamp=Date.now();
  const metaKey='blanktime:study-meta:'+pkg.courseId,ls=light.window.BlanktimeStore,pend=()=>JSON.parse(ls.getItem('blanktime:sync:pending:v1')||'{}');
  const write=(text,extra={})=>ls.setItem(metaKey,JSON.stringify({...JSON.parse(ls.getItem(metaKey)||'{}'),courseNotes:{'note-a':{title:'筆記',content:text,updatedAt:++stamp}},...extra}));
  const cloudNote=()=>light.get(A,'progress',pkg.courseId).payload.studyMeta?.courseNotes?.['note-a']?.content;
  let count=light.writes.length;
  for(const text of ['a','ab','abc']){write(text);await settle();await light.visible();}
  assert.equal(light.writes.length,count,'typing must not write to the cloud each time');assert.equal(light.timers.length,1);
  assert.match(light.node('account-status').textContent,/保存中/);
  await light.retry();assert.equal(light.writes.length,count+1);assert.equal(cloudNote(),'abc');assert.deepEqual(pend(),{});
  count=light.writes.length;write('abcd');await settle();assert.equal(light.writes.length,count);
  light.context.document.hidden=true;await light.visible();light.context.document.hidden=false;
  assert.equal(light.writes.length,count+1,'leaving the page sends waiting notes');assert.equal(cloudNote(),'abcd');
  count=light.writes.length;write('abcde');await settle();
  write('abcde',{bookmarks:{'ch01-c01':{starred:true,updatedAt:Date.now()}}});await settle();
  assert.equal(light.writes.length,count+1,'other study changes are not delayed and carry the note');assert.equal(cloudNote(),'abcde');
  // A forced send during another send still delivers the note afterwards.
  const releaseLight=light.holdPut();ls.setItem('blanktime:mastery:'+pkg.courseId,JSON.stringify({[pkg.lessons[0].id]:'A'}));await settle();
  write('abcdef');light.context.document.hidden=true;await light.visible();releaseLight();await settle();light.context.document.hidden=false;
  assert.equal(cloudNote(),'abcdef');assert.deepEqual(pend(),{});
  // The timer itself delivers a note once its window has passed.
  write('timer');await settle();const clock=vm.runInContext('Date',light.context),realNow=clock.now;clock.now=()=>realNow()+10050;
  for(const timer of light.timers.splice(0))timer.fn();await settle();clock.now=realNow;
  assert.equal(cloudNote(),'timer');
  // Signing out sends waiting notes first rather than refusing.
  write('logout');await light.node('account-logout').onclick();await new Promise(r=>setTimeout(r,5));await settle();
  assert.equal(cloudNote(),'logout');assert.equal(ls.owner,null);
  // Opening the site offline keeps the signed-in account's own copy instead of falling back to guest data.
  const off=harness();off.seed(A,'progress','course-a',{completed:['seen-online'],lastId:'seen-online'});await off.start();
  const offStore=off.window.BlanktimeStore;assert.deepEqual(JSON.parse(offStore.getItem(key)),['seen-online']);
  const reopened=harness('',off.rows);
  for(const [k,v] of [...Array(off.window.localStorage.length).keys()].map(i=>[off.window.localStorage.key(i),off.window.localStorage.getItem(off.window.localStorage.key(i))]))reopened.window.localStorage.setItem(k,v);
  reopened.network(false);await reopened.start();
  const rs=reopened.window.BlanktimeStore;
  assert.equal(rs.owner,A,'offline start must open the signed-in account, not guest data');assert.deepEqual(JSON.parse(rs.getItem(key)),['seen-online']);
  assert.match(reopened.node('account-status').textContent,/離線/);assert.equal(reopened.node('account-login').textContent,'離線・連線後可登入');
  rs.setItem(key,'["seen-online","done-offline"]');await settle();
  assert.ok(JSON.parse(rs.getItem('blanktime:sync:pending:v1'))['progress:course-a'],'offline edits wait to sync');
  reopened.network(true);await reopened.online();
  assert.deepEqual(reopened.get(A,'progress','course-a').payload.completed,['seen-online','done-offline'],'reconnecting confirms the account and sends offline edits');
  assert.equal(rs.owner,A);assert.equal(reopened.node('account-name').textContent,A+'@example.test');
  // If the sign-in turns out to be invalid once online, fall back to guest; the account's unsent edits stay in its own cache.
  const expiredOffline=harness();await expiredOffline.start();expiredOffline.network(false);
  const eo=harness('',expiredOffline.rows);for(let i=0;i<expiredOffline.window.localStorage.length;i++){const k=expiredOffline.window.localStorage.key(i);eo.window.localStorage.setItem(k,expiredOffline.window.localStorage.getItem(k));}
  eo.network(false);await eo.start();assert.equal(eo.window.BlanktimeStore.owner,A);
  eo.window.BlanktimeStore.setItem(key,'["unsent"]');await settle();eo.invalidUser(true);eo.network(true);await eo.online();
  assert.equal(eo.window.BlanktimeStore.owner,null,'invalid sign-in after reconnecting returns to guest');
  assert.match(eo.node('account-status').textContent,/登入已失效/);
  assert.ok(JSON.parse(eo.window.localStorage.getItem('blanktime:user:'+A+':blanktime:sync:pending:v1'))['progress:course-a'],'unsent edits are kept for that account');
  console.log('PASS: offline start opens the signed-in account, keeps offline edits pending, confirms identity and syncs on reconnect, invalid sign-in falls back to guest without losing edits.');
  console.log('PASS: version-only idle sync, single-document download, grouped note uploads, and flush on hide/timer/sign-out.');
  console.log('PASS: independent device trash/restore/progress/mastery, course deadline and reschedule sync; permanent purge blocks offline stale course updates.');
  console.log('PASS: real account coordinator/storage/repository integration: reset ordering, edits during reset, remote reset conflicts, offline preservation, account isolation and late responses.');
  console.log('Auth/RPC are simulated; actual Google sign-in and physical cross-device checks remain required.');
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={harness,settle,A,B};
