(async()=>{
'use strict';const result=document.getElementById('result'),frame=document.getElementById('app'),wait=()=>new Promise(r=>setTimeout(r,40)),assert=(v,m)=>{if(!v)throw Error(m);};if(!['127.0.0.1','localhost'].includes(location.hostname)){result.textContent='僅於本機執行，避免變更正式帳號資料。';return;}
for(let i=0;i<200&&!frame.contentWindow.BlanktimeLearningUI;i++)await wait();const w=frame.contentWindow,d=w.document,S=w.BlanktimeStore,D=w.BlanktimeData,U=w.BlanktimeLearningUI,a='qa-recent-a',b='qa-recent-b',resumeId='qa-resume-course',key='blanktime:recent-courses:v1';const keys=['blanktime:library:v1','blanktime:active-course:v1',key,...[a,b,resumeId].flatMap(id=>['blanktime:learning:progress:'+id,'blanktime:learning:progress:'+id+':last','blanktime:mastery:'+id,'blanktime:study-meta:'+id,'blanktime:quiz-state:'+id])],saved=keys.map(k=>[k,S.getItem(k)]),theme=d.documentElement.dataset.theme;let success=false;
const order=()=>S.getItem(key),reset=()=>{S.setItem(key,JSON.stringify([a,b]));U.home();},recent=host=>[...d.querySelectorAll('#'+host+' button')].map(x=>x.dataset.courseId),firstCard=()=>d.querySelector('.learning-course-card')?.dataset.courseId;
try{
const pkg=await(await fetch('../skills/blanktime-study-coach/examples/minimal-package.json')).json();for(const id of [a,b]){const p=structuredClone(pkg);p.courseId=id;p.title=id===a?'最近課程驗收A':'最近課程驗收B・長課程名稱與VeryLongCourseNameWithoutSpaces'.repeat(4);p.lessons[0].concepts[0].numeric={prompt:'三份各四顆共有幾顆',answer:12,tolerance:0,unit:'顆'};D.importPackage(p);}d.querySelector('[data-page=materials]').click();d.getElementById('course-search').value='';d.getElementById('course-sort').value='recent';reset();const original=order();assert(firstCard()===a,'總覽初始排序錯誤');U.openHub(b);assert(order()===original,'openHub 純瀏覽改寫順序');U.openConcept(b,'ch01-c01');assert(order()===original,'openConcept 純瀏覽改寫順序');for(const host of ['overview-recent','hub-recent']){assert(recent(host)[0]===a,'側欄純瀏覽跳動');assert(d.querySelector('#'+host+' [data-course-id="'+b+'"]').getAttribute('aria-current')==='true','目前課程未高亮');}
let article=d.getElementById('lesson-content');article.querySelector('form').requestSubmit();assert(order()===original,'未選答案仍置頂');article.querySelector('input[value="0"]').click();article.querySelector('form').requestSubmit();assert(JSON.parse(order())[0]===b,'答錯沒有置頂');assert(!d.getElementById('reader-recent'),'閱讀頁仍有最近課程');assert(recent('hub-recent')[0]===b&&recent('overview-recent')[0]===b&&firstCard()===b,'外層側欄與總覽排序不一致');
reset();U.openConcept(b,'ch01-c01');article=d.getElementById('lesson-content');article.querySelector('input[value="1"]').click();article.querySelector('form').requestSubmit();assert(JSON.parse(order())[0]===b,'答對沒有置頂');
reset();U.openConcept(b,'ch01-c01');article=d.getElementById('lesson-content');const number=article.querySelector('#numeric-answer');number.value='invalid';number.form.requestSubmit();assert(order()===original,'無效數值改寫順序');number.value='11';number.form.requestSubmit();assert(JSON.parse(order())[0]===b,'有效數值練習沒有置頂');
reset();U.openConcept(b,'ch01-c01');article=d.getElementById('lesson-content');article.querySelector('input[value="1"]').click();article.querySelector('form').requestSubmit();S.setItem(key,original);U.refresh();article.querySelector('.confirm-understood').click();assert(JSON.parse(order())[0]===b&&D.progress(b).includes('ch01-c01'),'確認理解未置頂／未儲存進度');
// The real hub button must use the saved position even before any progress is marked.
const resumePackage=structuredClone(pkg),lastKey='blanktime:learning:progress:'+resumeId+':last',quizKey='blanktime:quiz-state:'+resumeId;
resumePackage.courseId=resumeId;resumePackage.title='接續閱讀驗收課程';
const firstChapter=resumePackage.lessons[0],firstTask=resumePackage.study[0].tasks[0];
const lastConcept={...structuredClone(firstChapter.concepts[0]),id:'ch01-c02',title:'第一章最後一課'};
firstChapter.concepts.push(lastConcept);
resumePackage.study[0].tasks.push({...structuredClone(firstTask),conceptId:lastConcept.id});
const nextConcept={...structuredClone(firstChapter.concepts[0]),id:'ch02-c01',title:'第二章第一課'};
resumePackage.lessons.push({...structuredClone(firstChapter),id:'ch02-resume',title:'第二章',concepts:[nextConcept]});
resumePackage.study.push({chapterId:'ch02-resume',mastery:null,tasks:[{...structuredClone(firstTask),conceptId:nextConcept.id}]});
D.importPackage(resumePackage);
const controls=()=>d.querySelector('#lesson-content .lesson-controls'),understood=()=>controls().querySelector('.confirm-understood'),skip=()=>controls().querySelector('.skip-next');
const resume=()=>{
 U.openHub(resumeId);
 const btn=[...d.querySelectorAll('#learning-hub-header button')].find(button=>button.textContent==='接續閱讀教材 →');
 assert(btn,'已有閱讀位置卻沒有接續閱讀按鈕');
 btn.click();
};
U.openConcept(resumeId,'ch01-c01');
assert(understood().disabled&&understood().title.includes('請先答對')&&!skip().disabled&&skip().textContent==='下一課 →','未作答時應鎖定理解確認並保留跳過');
article.querySelector('input[value="0"]').click();
U.refresh();
assert(understood().disabled&&!S.getItem(quizKey),'選擇未提交時誤解鎖或寫入紀錄');
skip().click();
assert(!D.progress(resumeId).includes('ch01-c01')&&S.getItem(lastKey)==='ch01-c02','跳過誤記理解，或未更新閱讀位置');
resume();
assert(S.getItem(lastKey)==='ch01-c02'&&d.querySelector('#lesson-content h1').textContent===lastConcept.title,'跳過後接續讀回舊課');
assert(understood().disabled&&!skip().disabled&&skip().textContent==='前往下一章 →','章末未作答時應鎖定確認但允許跨章');
for(const width of [1200,390]){
 frame.style.width=width+'px';await wait();
 const bar=controls(),layout=w.getComputedStyle(bar);
 assert(bar.children.length===3&&layout.flexWrap==='wrap'&&layout.gap==='10px','閱讀導覽排版不正確');
 assert(d.documentElement.scrollWidth<=w.innerWidth&&bar.scrollWidth<=bar.clientWidth+1,'閱讀導覽橫向溢出 '+width);
}
skip().click();
assert(S.getItem(lastKey)==='ch02-c01'&&!D.progress(resumeId).includes('ch01-c02'),'章末跳過應前往下一章且保留未理解');
U.openConcept(resumeId,'ch01-c02');
article.querySelector('.quiz-panel input[value="0"]').click();
article.querySelector('.quiz-panel form').requestSubmit();
assert(understood().disabled&&article.querySelector('.option.is-wrong input').checked&&article.querySelector('.option.is-correct .option-mark').textContent==='✓'&&!article.querySelector('.quiz-panel .solution').hidden&&!D.progress(resumeId).includes('ch01-c02'),'答錯應顯示解析與勾叉，理解確認保持鎖定');
assert(JSON.parse(S.getItem(quizKey))['ch01-c02'].passed===false,'答錯不得取得通過紀錄');
resume();
assert(understood().disabled&&article.querySelector('.option.is-wrong input').checked,'答錯後重新開啟仍需答對才解鎖');
article.querySelector('.quiz-panel input[value="1"]').click();
article.querySelector('.quiz-panel form').requestSubmit();
assert(!understood().disabled&&!understood().title,'答對未即時解鎖');
article.querySelector('.quiz-panel input[value="0"]').click();
assert(!understood().disabled,'答對後重新選擇不得重鎖');
article.querySelector('.quiz-panel form').requestSubmit();
assert(!understood().disabled&&JSON.stringify(JSON.parse(S.getItem(quizKey))['ch01-c02'])===JSON.stringify({choice:0,submittedChoice:0,attempted:true,passed:true,correct:false}),'新一次答錯不應清除曾經答對的紀錄');
// Returning to the hub invalidates the reader and clears its in-memory attempts.
resume();
assert(!understood().disabled&&article.querySelector('.option.is-wrong input').checked&&article.querySelector('.option.is-correct .option-mark').textContent==='✓'&&!article.querySelector('.quiz-panel .solution').hidden,'重開觀念未從本機恢復答案、解析或確認狀態');
const standalone=document.createElement('iframe');
standalone.title='獨立閱讀頁重新載入驗收';
standalone.style.cssText='position:absolute;width:390px;height:720px;left:-10000px';
try {
  const loaded=new Promise(resolve=>standalone.addEventListener('load',resolve,{once:true}));
  standalone.src='../modules/learning/chapters/lesson.html?chapter='+encodeURIComponent(firstChapter.id)+'&v=schedule-wizard1#ch01-c02';
  document.body.append(standalone);
  await loaded;
  const doc=standalone.contentDocument;
  for(let i=0;i<100&&!doc.querySelector('.confirm-understood');i++)await wait();
  assert(doc.querySelector('.option.is-wrong input')?.checked&&!doc.querySelector('.confirm-understood')?.disabled,'新載入的閱讀頁未恢復提交紀錄');
} finally { standalone.remove(); }
understood().click();
assert(D.progress(resumeId).includes('ch01-c02')&&!D.progress(resumeId).includes('ch01-c01'),'手動確認應只記錄本課理解');
assert(S.getItem(lastKey)==='ch02-c01','章末確認理解未直接前往下一章');
resume();
assert(S.getItem(lastKey)==='ch02-c01'&&d.querySelector('#lesson-content h1').textContent===nextConcept.title,'完成本章後接續倒退至舊章');
assert(skip().textContent==='返回課程頁'&&!skip().disabled,'最後一課應可直接返回課程頁');
skip().click();
assert(!d.getElementById('learning-course-hub').hidden&&!D.progress(resumeId).includes('ch02-c01'),'返回課程頁誤記理解');
S.removeItem(quizKey);
U.openConcept(resumeId,'ch01-c02');
assert(!understood().disabled,'已理解的舊觀念沒有本機作答紀錄時應可確認');
article.querySelector('.quiz-panel input[value="1"]').click();
article.querySelector('.quiz-panel form').requestSubmit();
assert(!understood().disabled&&article.querySelector('.option.is-correct input').checked,'正確提交應維持解鎖與綠勾');
U.openHub(resumeId);
U.details(resumeId);
[...d.querySelectorAll('#material-course-dialog button')].find(b=>b.textContent==='重設本課學習進度').click();
d.querySelector('.bt-confirm .danger-button').click();
for(let i=0;i<100&&S.getItem(quizKey);i++)await wait();
assert(!S.getItem(quizKey)&&!D.progress(resumeId).length,'重設課程沒有清除本機作答快取與理解進度');
d.getElementById('material-course-dialog').close();
U.openConcept(resumeId,'ch01-c02');
assert(understood().disabled&&!skip().disabled&&!article.querySelector('.option.is-correct'),'重設後仍顯示舊答案或鎖定跳過');
frame.style.width='100%';await wait();
// Wait for local font/layout settlement before measuring a hold; delayed focus scrolling correctly cancels gestures.
await w.ensureLocalMathJax();await d.fonts.ready;await new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r)));
// The shared menu controller still handles recent buttons rather than opening a course on a hold.
U.openHub(b);const recentButton=d.querySelector('#hub-recent [data-course-id="'+a+'"]');recentButton.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:30,clientY:120}));assert(!d.querySelector('.learning-context-menu').hidden,'最近按鈕右鍵選單失效');d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));recentButton.focus();await new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r)));recentButton.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:30,clientY:120}));await new Promise(r=>setTimeout(r,520));assert(!d.querySelector('.learning-context-menu').hidden,'最近按鈕480ms長按失效');recentButton.dispatchEvent(new w.PointerEvent('pointerup',{bubbles:true,pointerType:'touch'}));d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
for(const theme of w.BlanktimeThemes.themes){w.BlanktimeThemes.apply(d,theme.id);for(const width of [1200,390]){frame.style.width=width+'px';await wait();U.home();d.getElementById('overview-recent').classList.add('is-open');const button=d.querySelector('#overview-recent button'),style=w.getComputedStyle(button);assert(style.backgroundColor!=='rgba(0, 0, 0, 0)'&&style.borderStyle==='solid'&&parseFloat(style.borderWidth)>=1,'按鈕缺少底色或邊框');assert(parseFloat(style.minHeight)>=44,'觸控區不足');button.focus();assert(w.getComputedStyle(button).outlineStyle==='solid','鍵盤焦點不清楚');assert(d.documentElement.scrollWidth<=w.innerWidth,theme.id+' '+width+'px 總覽溢出');U.openHub(b);d.getElementById('hub-recent').classList.add('is-open');assert(d.documentElement.scrollWidth<=w.innerWidth,theme.id+' '+width+'px Hub 溢出');const current=d.querySelector('#hub-recent [aria-current=true]');assert(current.dataset.courseId===b,'目前課程標示錯誤');U.openConcept(b,'ch01-c01');d.getElementById('sidebar').classList.add('is-open');assert(d.documentElement.scrollWidth<=w.innerWidth,theme.id+' '+width+'px 閱讀頁溢出');}}
success=true;
}catch(e){result.textContent='FAIL：'+e.message;console.error(e);}finally{U.home();S.batch(saved);w.BlanktimeThemes.apply(d,theme);w.dispatchEvent(new w.Event('blanktime:library-refresh'));}
if(success){result.textContent='PASS：正常入口純瀏覽不置頂／外層兩側欄目前課程標示／閱讀頁已移除最近課程／答對答錯與有效數值提交才置頂／我已理解置頂／答對解鎖、重載保留、跳過與跨章續讀／總覽排序一致／右鍵及480ms長按／7主題×桌面及390px按鈕底色邊框與長課名零溢出；測試資料已還原。';document.title='PASS · 最近課程';}
})();
