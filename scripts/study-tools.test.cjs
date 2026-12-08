const assert=require('node:assert/strict');
const C=require('../assets/learning-core.js'),M=require('../assets/study-meta.js'),P=require('../assets/planner-core.js');
const {mergeProgress}=require('../cloud/client.js'),B=require('../assets/backup-core.js');
const sample=require('../skills/blanktime-study-coach/examples/minimal-package.json');
const original=sample.lessons[0].concepts[0],id=original.id,ch=sample.lessons[0].id,day=86400000;
const make=(chapter,n)=>({id:chapter+'-sample',title:'章 '+chapter,concepts:Array.from({length:n},(_,i)=>({...original,id:chapter+'-c'+String(i+1).padStart(2,'0')}))});
const first=C.sm2Review({}, {correct:true,now:1});
const second=C.sm2Review(first,{correct:true,chapterGrade:'A',now:2});
const third=C.sm2Review(second,{correct:true,now:3});
assert.deepEqual(first,{lastReviewedAt:1,intervalDays:1,streak:1,easeFactor:2.5,updatedAt:1});
assert.deepEqual([second.intervalDays,second.streak,second.easeFactor],[6,2,2.6]);
assert.deepEqual([third.intervalDays,third.streak,third.easeFactor],[Math.round(6*2.7),3,2.7]);
assert.equal(C.sm2Review(first,{correct:true,chapterGrade:'C'}).intervalDays,4);
assert.equal(C.sm2Review({intervalDays:60,streak:10,easeFactor:3},{correct:true}).intervalDays,60);
assert.equal(C.sm2Review({easeFactor:3,streak:1},{correct:true}).easeFactor,3);
assert.equal(C.sm2Review(first,{correct:false,quality:3}).streak,2);
assert.deepEqual(C.sm2Review({streak:9,easeFactor:1.31},{correct:false,now:4}),{lastReviewedAt:4,intervalDays:1,streak:0,easeFactor:1.3,updatedAt:4});
const legacy={lastReviewedAt:10,intervalDays:14,streak:2,updatedAt:10};
const legacyMeta={reviews:{[id]:legacy}};
assert.deepEqual(M.clean(legacyMeta),legacyMeta);
assert.deepEqual(M.merge(legacyMeta,{}),legacyMeta);
const upgraded=C.sm2Review(legacy,{correct:true,now:11});
assert.equal(upgraded.easeFactor,2.6);
assert.deepEqual(mergeProgress({studyMeta:legacyMeta},{studyMeta:{reviews:{[id]:upgraded}}}).studyMeta.reviews[id],upgraded);
assert.equal(M.clean({reviews:{[id]:{...upgraded,easeFactor:1.29}}}).reviews?.[id],undefined);
assert.equal(M.clean({reviews:{[id]:{...upgraded,intervalDays:61}}}).reviews?.[id],undefined);
const wrongReview=C.recordLessonQuiz({reviews:{[id]:third}},id,{correct:false,now:4}).reviews[id];
assert.deepEqual([wrongReview.intervalDays,wrongReview.streak,wrongReview.easeFactor],[1,0,2.16]);

let meta=C.recordLessonQuiz({},id,{correct:false,now:1});
assert.equal(meta.mistakes?.[id],undefined,'a wrong lesson answer never fills the mistake book');
meta=C.applyMockExamResults(sample,meta,{},[{conceptId:id,correct:false}],1).meta;
assert.equal(meta.mistakes[id].wrongCount,1,'mock exam mistakes still fill the mistake book');
assert.equal(C.recordLessonQuiz(meta,id,{correct:true,now:2}).mistakes[id].recoveryStreak,0);
const apply=(m,correct,now)=>C.applyMockExamResults(sample,m,{},[{conceptId:id,correct},{conceptId:id,correct}],now);
let result=apply(meta,true,2);
assert.equal(result.meta.mistakes[id].recoveryStreak,1);
assert.equal(result.meta.mock[id].correctCount,1);
result=apply(result.meta,false,3);assert.equal(result.meta.mistakes[id].recoveryStreak,0);
result=apply(result.meta,true,4);assert.equal(result.mastery[ch],'A');
result=apply(result.meta,true,5);assert.equal(result.graduated,1);assert.equal(result.mastery[ch],'A+');
assert.equal(M.merge(result.meta,meta).mistakes[id].active,false);
assert.equal(C.dueReviews(sample,[id],{},C.recordConceptUnderstood({},id,{now:1}),day+1).length,1);
assert.equal(C.dueReviews(sample,[id],{}, {},day+1).length,0);

const lesson=make('ch02',10);
const makeScores=n=>({mock:Object.fromEntries(lesson.concepts.slice(0,n).map(c=>[c.id,{correctCount:1,streak:1,lastResult:'correct'}]))});
for(const [n,grade] of [[0,''],[2,'F'],[5,'C'],[8,'B'],[10,'A']])assert.equal(C.computeChapterMastery(lesson,makeScores(n)).grade,grade);
const pkg={lessons:[make('ch01',4),make('ch02',4),make('ch03',4),make('ch04',4),make('ch05',4)]};
const visited=Object.fromEntries(pkg.lessons.flatMap(l=>l.concepts).slice(0,-1).map(c=>[c.id,1]));
const mistakes=Object.fromEntries(pkg.lessons[4].concepts.map(c=>[c.id,{active:true}]));
const exam=C.buildMockExam(pkg,{anchorChapterId:'ch02-sample',count:10,meta:{visited,mistakes},rng:()=>.2});
assert.equal(exam.questions.length,10);
assert.equal(exam.questions.filter(q=>q.chapterId==='ch05-sample').length,2);
for(const q of exam.questions){assert(q.conceptId in visited);assert.deepEqual([...q.optionOrder].sort(),[0,1,2,3]);assert.equal(q.optionOrder[q.optionOrder.indexOf(q.concept.quiz.answer)],q.concept.quiz.answer);}
assert.equal(C.buildMockExam(pkg).questions.length,0);

const notes={notes:{[id]:{text:'專屬口訣',updatedAt:100}},bookmarks:{[id]:{starred:true,updatedAt:100}}};
const cleared={notes:{[id]:{text:'',updatedAt:200}},bookmarks:{[id]:{starred:false,updatedAt:200}}};
assert.equal(mergeProgress({studyMeta:notes},{studyMeta:cleared}).studyMeta.notes[id].text,'');
assert.equal(mergeProgress({studyMeta:cleared},{studyMeta:notes}).studyMeta.bookmarks[id].starred,false);
assert.deepEqual(mergeProgress({completed:[id]},null),{completed:[id],lastId:null});
assert.deepEqual(M.clean(notes,new Set()),{});
assert.equal(C.searchCourseConcepts(sample,'專屬口訣',{notes:notes.notes})[0].conceptId,id);
const withFigures=structuredClone(sample);
withFigures.lessons[0].concepts[0].sections[0].blocks.push({type:'diagram',kind:'svg',svg:'<svg viewBox="0 0 1 1"/>',alt:'示意',caption:'圖'},{type:'table',headers:['比較'],rows:[['內容']]});
const sheet=C.buildCheatSheet(withFigures,{studyMeta:notes,focusOnly:true,notesOnly:true,includeTables:true});
assert.equal(sheet[0].personalNote,'專屬口訣');assert.equal(sheet[0].diagrams[0].kind,'svg');assert.equal(sheet[0].tables.length,1);
assert.deepEqual(C.buildCheatSheet(withFigures,{mastery:{[ch]:'A'},weakOnly:true}),[]);
assert.equal(C.buildCheatSheet(withFigures,{includeDiagrams:false})[0].diagrams.length,0);
const base={format:'blanktime.backup/v2',library:{courses:{[sample.courseId]:sample}},schedule:P.blank(),timerRecords:[]};
assert.equal(B.merge({...base,studyMeta:{[sample.courseId]:cleared}},{...base,studyMeta:{[sample.courseId]:notes}},()=>{}).studyMeta[sample.courseId].notes[id].text,'');
const reviewBackup=studyMeta=>({...base,studyMeta:{[sample.courseId]:studyMeta}});
assert.deepEqual(B.merge(base,reviewBackup(legacyMeta),()=>{}).studyMeta[sample.courseId],legacyMeta);
assert.deepEqual(B.merge(reviewBackup(legacyMeta),reviewBackup({reviews:{[id]:upgraded}}),()=>{}).studyMeta[sample.courseId].reviews[id],upgraded);
assert.doesNotThrow(()=>B.merge(base,{format:'blanktime.backup/v1',library:{courses:{}}},()=>{}));

const date='2026-12-03',now=P.day(date).getTime()+9*3600000,schedule=P.blank();
schedule.deadlines={[sample.courseId]:{at:new Date(now+10*day).toISOString(),updatedAt:1}};
const examSchedule=P.blank();
const datedEvent=(id,type,days,completed=false)=>({id,title:id,type,source:'user',courseId:sample.courseId,date:P.dateKey(new Date(now+days*day)),deadline:new Date(now+days*day).toISOString(),importance:80,completed});
examSchedule.events=[
  datedEvent('earlier-assignment','assignment',1),
  datedEvent('completed-exam','exam',1,true),
  datedEvent('future-exam','exam',4),
];
const reviewMeta={reviews:{[id]:{...legacy,lastReviewedAt:now-2*day}}};
assert.equal(C.examDaysRemaining(examSchedule,sample.courseId,now),4);
assert.equal(C.examDaysRemaining(schedule,sample.courseId,now),null);
assert.equal(C.dueReviews(sample,[id],{},reviewMeta,now).length,0);
assert.equal(C.dueReviews(sample,[id],{},reviewMeta,now,{examDaysLeft:4})[0].dueAt,now);
assert.equal(C.dueReviews(sample,[id],{},reviewMeta,now,{examDaysLeft:8}).length,0);
assert.equal(C.buildMockExam(sample,{scope:'due',completed:[id],meta:reviewMeta,now,examDaysLeft:4}).questions[0].conceptId,id);
assert.equal(C.dueReviews(sample,[id],{},reviewMeta,now,{examDaysLeft:4})[0].reviewReason,'距考試剩 4 天，這題提前到今天複習');
assert.equal(C.buildMockExam(sample,{scope:'due',completed:[id],meta:reviewMeta,now,examDaysLeft:4}).questions[0].reviewReason,'距考試剩 4 天，這題提前到今天複習');
assert.equal(C.reviewReason(reviewMeta,id,0,true),'今日考試，這題提前複習');
{const lateMeta={reviews:{[id]:{...reviewMeta.reviews[id],lastReviewedAt:now-90*day}}};assert.equal(C.dueReviews(sample,[id],{},lateMeta,now)[0].reviewReason,'SM-2 記憶間隔到期複習');
 const wrongMeta={...reviewMeta,mistakes:{[id]:{active:true,recoveryStreak:0,updatedAt:now}}};assert.equal(C.buildMockExam(sample,{scope:'mistakes',completed:[id],meta:wrongMeta,now}).questions[0].reviewReason,'錯題本加強複習（連對 2 次移出）');
 assert.equal(C.reviewReason({},id,null,false),'');assert.deepEqual(Object.keys(C.dueReviews(sample,[id],{},lateMeta,now)[0]).slice(-3),['dueAt','mastery','reviewReason']);}
assert.equal(C.buildDailyStudyGuide({catalogRows:[{courseId:sample.courseId,title:'考試科'}],packages:{[sample.courseId]:sample},getProgress:()=>[id],getMastery:()=>({}),getMeta:()=>reviewMeta,schedule:examSchedule,now}).review[0].due,1);
const self={...sample,courseId:'self-study'};
const guide=C.buildDailyStudyGuide({catalogRows:[{courseId:self.courseId,title:'自學'},{courseId:sample.courseId,title:'考試科'}],packages:{[sample.courseId]:sample,[self.courseId]:self},getProgress:()=>[],getMastery:()=>({}),getMeta:()=>({}),schedule,now});
assert.equal(guide.learn[0].learningDays,8);assert.equal(guide.learn[1].quota,1);
const plan=P.createPlan(schedule,guide.learn.flatMap(x=>x.recommended),date,1,now,null,{preservePlans:true});
assert(plan.events.some(e=>e.type==='rest'&&P.minutes(e.end)-P.minutes(e.start)>=30));
assert(!plan.events.some(e=>e.type==='flex'||e.title==='讀書後休息'),'daily preview writes no flex or after-study rest cards');
assert(plan.reservedFlex.length===1&&plan.reservedFlex[0].forDate===date&&P.minutes(plan.reservedFlex[0].end)-P.minutes(plan.reservedFlex[0].start)>=30,'daily preview reports the reserved blank flex gap');
for(const e of plan.events.filter(x=>x.type==='study'))assert(P.minutes(e.end)<=P.minutes(plan.reservedFlex[0].start)||P.minutes(e.start)>=P.minutes(plan.reservedFlex[0].end));
{const two=JSON.parse(JSON.stringify(sample));two.courseId='bundle-guide';const c0=two.lessons[0].concepts[0];two.lessons[0].concepts.push({...JSON.parse(JSON.stringify(c0)),id:c0.id+'-b',title:c0.title+'（續）'});two.study[0].tasks.push({...two.study[0].tasks[0],conceptId:c0.id+'-b',prerequisiteIds:[]});
 const args={catalogRows:[{courseId:two.courseId,title:'合排'}],packages:{[two.courseId]:two},getProgress:()=>[],getMastery:()=>({}),getMeta:()=>({}),now};
 const g=C.buildDailyStudyGuide({...args,schedule:P.blank()}),task=g.learn[0].recommended[0];
 assert.deepEqual(task.conceptIds,[c0.id,c0.id+'-b'],'two 30-minute lessons are one bundled recommendation');assert.equal(task.minutes,60,'recommended minutes match createPlan whole hours');
 const booked=P.blank();booked.events=[{id:'b',title:'已排',type:'study',source:'plan',date,start:'15:00',end:'16:00',courseId:two.courseId,conceptIds:[c0.id+'-b'],conceptId:c0.id+'-b',importance:0,updatedAt:1}];
 assert.equal(C.buildDailyStudyGuide({...args,schedule:booked}).learn[0].recommended[0].event?.id,'b','an existing slot sharing any bundled concept is recognized as already scheduled');}
console.log('PASS: study state, mock graduation and coverage, mastery, notes LWW and backup, search, cheat sheet, daily scheduling.');
