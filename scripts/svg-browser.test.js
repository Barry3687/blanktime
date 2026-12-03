(async()=>{'use strict';const frame=document.getElementById('app'),result=document.getElementById('result'),wait=()=>new Promise(r=>setTimeout(r,60)),assert=(v,m)=>{if(!v)throw Error(m);};if(!['127.0.0.1','localhost'].includes(location.hostname)){result.textContent='僅供本機驗收';return;}for(let i=0;i<200&&!frame.contentWindow.BlanktimeSettings;i++)await wait();const w=frame.contentWindow,d=w.document,S=w.BlanktimeStore,U=w.BlanktimeLearningUI,D=w.BlanktimeData,id='chalkboard-svg-qa';const keys=['blanktime:library:v1','blanktime:active-course:v1','blanktime:recent-courses:v1','blanktime:view:v1','blanktime:learning:progress:'+id,'blanktime:learning:progress:'+id+':last','blanktime:mastery:'+id,'blanktime:study-meta:'+id],saved=keys.map(k=>[k,S.getItem(k)]);let ok=false,standalone;
try{const pkg=await(await fetch('../skills/blanktime-study-coach/examples/chalkboard-package.json')).json();pkg.courseId=id;const block=pkg.lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg');
const concept=pkg.lessons[0].concepts[0],{type:diagramType,...diagram}=block;
concept.quiz.diagram={...diagram,alt:'驗證題的已知節點',caption:'驗證題示意'};
concept.practice={prompt:'請依圖列式',referenceSteps:['先標示節點'],diagram:{...diagram,type:diagramType,alt:'短題的已知節點',caption:'短題示意'}};
concept.quiz.options[concept.quiz.answer]+=' $x^2$';
d.querySelector('[data-page=materials]').click();U.importMaterial();d.getElementById('package-text').value=JSON.stringify(pkg);d.getElementById('package-check').click();assert(!d.getElementById('package-confirm').hidden,'合法圖解匯入預覽失敗');d.getElementById('package-confirm').click();assert(!d.getElementById('material-import-dialog').open,'圖解教材匯入失敗');U.openCourse(id);await wait();const figure=d.querySelector('#lesson-content .is-chalkboard-svg'),svg=figure?.querySelector('svg');assert(svg,'正常教材入口未渲染SVG');assert(!figure.textContent.includes('待修正'),'圖解驗證失敗');assert(svg.getAttribute('role')==='img','缺少圖片角色');assert(svg.querySelector('title').textContent===block.alt&&svg.querySelector('desc').textContent===block.caption,'無障礙alt/caption未寫入');assert(svg.querySelector('line[marker-end]').getAttribute('marker-end')!=='url(#arrow)','內部ID未隔離');
function checkFigure(host,spec){
 const fig=host?.querySelector('.lesson-figure.is-chalkboard-svg'),image=fig?.querySelector('svg');
 assert(image&&image.namespaceURI==='http://www.w3.org/2000/svg','題目圖未安全重建 '+spec.caption);
 assert(image.querySelector('title').textContent===spec.alt&&fig.querySelector('figcaption').textContent===spec.caption,'題目圖缺替代說明或圖說');
 assert(!fig.querySelector('script, [onload], image'),'題目圖含不應出現的元素或屬性');
 return fig;
}
const quizForm=d.querySelector('#lesson-content .quiz-panel form'),questionFigure=checkFigure(quizForm,concept.quiz.diagram);
assert(questionFigure.previousElementSibling.tagName==='LEGEND'&&questionFigure.nextElementSibling.classList.contains('option'),'驗證題圖未放在題幹與選項之間');
const practice=d.querySelector('.practice-panel'),practiceFigure=checkFigure(practice,concept.practice.diagram);
assert(practiceFigure.previousElementSibling.textContent===concept.practice.prompt,'短題圖未放在題幹後');
const fallback=w.LectureFigures.figure({...concept.quiz.diagram,svg:'<svg viewBox="0 0 1 1" onload="throw 1"/>'});
assert(!fallback.querySelector('svg')&&fallback.querySelector('p').textContent===concept.quiz.diagram.alt,'壞圖須安全退回替代文字');
const radios=[...quizForm.querySelectorAll('input[type="radio"]')],right=radios[concept.quiz.answer],wrong=radios[(concept.quiz.answer+1)%radios.length];
wrong.click();quizForm.requestSubmit();
const wrongOption=wrong.closest('.option');
right.click();assert(!quizForm.querySelector('.is-correct,.is-wrong'),'改選應清除標記');
quizForm.requestSubmit();
const rightOption=right.closest('.option');
function verifyOption(option,radio,outcome,character){
 const doc=option.ownerDocument,view=doc.defaultView;
 const mark=option.querySelector('.option-mark'),a=mark.getBoundingClientRect(),b=radio.getBoundingClientRect();
 assert(mark.textContent===character&&Math.abs((a.top+a.bottom-b.top-b.bottom)/2)<2.5,'勾叉與 radio 未置中 '+outcome);
 const probe=doc.createElement('span');probe.style.borderColor='var(--quiz-'+outcome+'-border)';probe.style.backgroundColor='var(--quiz-'+outcome+'-bg)';option.append(probe);
 const actual=view.getComputedStyle(option),expected=view.getComputedStyle(probe);
 assert(actual.borderTopColor===expected.borderTopColor&&actual.backgroundColor===expected.backgroundColor,'選中外框或底色未採用答題色票 '+outcome);
 probe.remove();
}
const detached=w.LectureFigures.render(block);const firstIds=new Set([...svg.querySelectorAll('[id]')].map(e=>e.id));assert([...detached.querySelectorAll('[id]')].every(e=>!firstIds.has(e.id)),'多圖重複ID');
for(const raw of ['<svg viewBox="0 0 10 10"><script>throw 1</script></svg>','<svg viewBox="0 0 10 10" onload="throw 1"/>','<svg viewBox="0 0 10 10"><foreignObject/></svg>','<svg viewBox="0 0 10 10"><image href="https://example.test/x"/></svg>','<svg viewBox="0 0 10 10" style="color:red"/>']){let rejected=false;try{w.LectureFigures.render({...block,svg:raw});}catch{rejected=true;}assert(rejected,'渲染端未拒絕危險SVG');}
// Without xmlns is still rebuilt into the SVG namespace; inherited defaults stay white.
const minimal=w.LectureFigures.render({...block,svg:'<svg viewBox="0 0 100 50"><line x1="5" y1="30" x2="95" y2="30"/><text x="10" y="20">安全標籤</text></svg>'});assert(minimal.namespaceURI==='http://www.w3.org/2000/svg','未安全重建命名空間');assert(minimal.querySelector('text').getAttribute('fill')==='#F4F4F6','預設文字不是白色');
await w.ensureLocalMathJax();for(let i=0;i<100&&!d.querySelector('#lesson-content mjx-container[jax="CHTML"] mjx-math');i++)await wait();assert(d.querySelector('#lesson-content mjx-container[jax="CHTML"] mjx-math'),'本機公式未排版');
for(const theme of w.BlanktimeThemes.themes){w.BlanktimeThemes.apply(d,theme.id);for(const width of [1200,390]){frame.style.width=width+'px';await wait();const bg=w.getComputedStyle(figure).backgroundColor,stroke=w.getComputedStyle(svg.querySelector('g path')).stroke,text=w.getComputedStyle(svg.querySelector('text')).fill;assert(bg==='rgb(13, 14, 18)',theme.id+' 黑底被主題改色');assert(stroke==='rgb(244, 244, 246)'&&text==='rgb(244, 244, 246)',theme.id+' 白線或文字被覆寫');assert(w.getComputedStyle(svg).minWidth==='0px','SVG仍強制最小560px');assert(svg.getBoundingClientRect().width<=figure.clientWidth,'SVG未等比縮放');assert(d.documentElement.scrollWidth<=w.innerWidth,'圖解整頁溢出');
verifyOption(rightOption,right,'correct','✓');
wrong.click();quizForm.requestSubmit();verifyOption(wrongOption,wrong,'wrong','✕');
right.click();quizForm.requestSubmit();}}
for(const scope of ['neighbors','quick5']){
 w.BlanktimeStudySession.openExam(id,scope);
 const exam=d.getElementById('mock-exam-dialog');
 const click=label=>[...exam.querySelectorAll('button')].find(b=>b.textContent.trim()===label).click();
 if(scope==='neighbors')click('開始模擬考');
 const examFigure=checkFigure(exam.querySelector('fieldset'),concept.quiz.diagram);
 assert(examFigure.previousElementSibling.tagName==='LEGEND'&&examFigure.nextElementSibling.classList.contains('mock-option'),'交卷前題目圖位置錯誤');
 assert(!exam.querySelector('.quiz-result-badge'),'作答時提前顯示解析');
 exam.querySelector('input[type="radio"]').click();click('提交考卷');
 const reviewFigure=checkFigure(exam.querySelector('.study-tool-card'),concept.quiz.diagram);
 assert(reviewFigure.previousElementSibling.textContent===concept.quiz.prompt,'檢討題目圖位置錯誤');
 assert(exam.scrollWidth<=exam.clientWidth+1,'模擬考圖解溢出');
 d.getElementById('mock-exam-close').click();
}
standalone=document.createElement('iframe');standalone.title='獨立觀念閱讀驗收';
standalone.style.cssText='display:block;width:390px;height:800px;border:0';
standalone.src='../modules/learning/chapters/lesson.html?chapter='+encodeURIComponent(pkg.lessons[0].id)+'#'+concept.id;
document.body.append(standalone);
const standaloneView=standalone.contentWindow;
for(let i=0;i<100&&!standaloneView.document.querySelector('.quiz-panel form input[type="radio"]');i++)await wait();
const standaloneDoc=standaloneView.document,standaloneForm=standaloneDoc.querySelector('.quiz-panel form');
checkFigure(standaloneForm,concept.quiz.diagram);
checkFigure(standaloneDoc.querySelector('.practice-panel'),concept.practice.diagram);
const standaloneRadio=[...standaloneForm.querySelectorAll('input[type="radio"]')][concept.quiz.answer];
for(const theme of ['dusk','paper']){
 w.BlanktimeThemes.apply(standaloneDoc,theme);
 standaloneRadio.click();standaloneForm.requestSubmit();
 verifyOption(standaloneRadio.closest('.option'),standaloneRadio,'correct','✓');
 assert(standaloneDoc.documentElement.scrollWidth<=standaloneView.innerWidth,'獨立閱讀頁橫向溢出');
}
assert(!standaloneView.performance.getEntriesByType('resource').some(r=>/^https?:/.test(r.name)&&new URL(r.name).origin!==location.origin),'獨立閱讀頁發出外部請求');
standalone.remove();
const snap=w.BlanktimeSettings.snapshot();w.BlanktimeBackup.validate(snap,w.BlanktimeValidate);assert(snap.library.courses[id].lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg').svg===block.svg,'備份遺失SVG');assert(snap.library.courses[id].lessons[0].concepts[0].quiz.diagram.svg===diagram.svg,'備份遺失題目圖');assert(!w.performance.getEntriesByType('resource').some(r=>/^https?:/.test(r.name)&&new URL(r.name).origin!==location.origin),'離線驗收發出外部請求');if(new URLSearchParams(location.search).has('hold')){frame.style.width='100%';w.BlanktimeThemes.apply(d,'dusk');result.textContent='等待目視驗收（測試資料尚未還原）';const done=document.createElement('button');done.textContent='完成驗收並還原';document.body.insertBefore(done,frame);await new Promise(resolve=>done.onclick=()=>{done.remove();resolve();});}ok=true;
}catch(e){result.textContent='FAIL：'+e.message;console.error(e);}finally{standalone?.remove();S.batch(saved);w.dispatchEvent(new w.Event('blanktime:library-refresh'));U.home();frame.style.width='100%';if(ok)result.textContent='PASS：正常入口匯入／逐觀念、短題、模擬考及快刷SVG安全重建／勾叉置中與對錯外框／惡意內容拒絕／本地箭頭ID隔離／alt與圖說／七主題桌面390px黑底白線／本地MathJax與零外部請求／備份保留；測試資料已還原。';}
})();
