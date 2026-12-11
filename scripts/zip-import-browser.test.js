(async()=>{
'use strict';const result=document.getElementById('result'),frame=document.getElementById('app'),wait=()=>new Promise(r=>setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(r)),40)),assert=(v,m)=>{if(!v)throw Error(m);};if(!['127.0.0.1','localhost'].includes(location.hostname)){result.textContent='僅於本機驗收';return;}
for(let i=0;i<200&&!frame.contentWindow.BlanktimeMaterialWizard;i++)await wait();
const w=frame.contentWindow,d=w.document,S=w.BlanktimeStore,D=w.BlanktimeData,U=w.BlanktimeLearningUI,id='win-zip',pk='blanktime:learning:progress:'+id;
const keys=['blanktime:library:v1','blanktime:planner:v1','blanktime:active-course:v1','blanktime:recent-courses:v1',pk,pk+':last','blanktime:mastery:'+id,'blanktime:study-meta:'+id],saved=keys.map(k=>[k,S.getItem(k)]),theme=d.documentElement.dataset.theme;
const $=id=>d.getElementById(id);
const drop=files=>{const t=new w.DataTransfer();for(const f of files)t.items.add(f);$('package-dropzone').dispatchEvent(new w.DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:t}));};
async function ready(){for(let i=0;i<150&&$('package-confirm').hidden;i++)await wait();assert(!$('package-confirm').hidden,'未通過預覽：'+$('package-preview').textContent);}
const titles=()=>D.library().courses[id]?.lessons.map(l=>l.title).join('／');
try{
  assert(!D.library().courses[id],'測試課程 ID 已存在，請先清除');
  // 1. 檔案總管「傳送到壓縮資料夾」產生的 zip（Big5 檔名、無 UTF-8 旗標），三章一次匯入。
  const zip=await(await fetch('fixtures/explorer-big5-chapters.zip')).arrayBuffer();
  d.querySelector('[data-page=materials]').click();U.importMaterial();await wait();
  drop([new w.File([zip],'課程教材.zip',{type:'application/zip'})]);await ready();
  assert(/3 份教材/.test($('package-transfer-status').textContent),'未列出 3 份教材：'+$('package-transfer-status').textContent);
  assert(/第1章、電路測試1[\s\S]*第2章、電路測試2[\s\S]*第3章、電路測試3/.test($('package-preview').textContent),'預覽章名或順序錯誤：'+$('package-preview').textContent);
  for(const width of ['100%','390px']){frame.style.width=width;await wait();const dialog=$('material-import-dialog');assert(dialog.scrollWidth<=dialog.clientWidth+1&&d.documentElement.scrollWidth<=w.innerWidth,'預覽橫向溢出 '+width);}frame.style.width='100%';await wait();
  $('package-confirm').click();for(let i=0;i<100&&!D.library().courses[id];i++)await wait();
  assert(titles()==='第1章、電路測試1／第2章、電路測試2／第3章、電路測試3','匯入後章名錯誤：'+titles());
  // 2. 已理解第 1 章觀念並有複習排程，再拖入兩份散檔（更新第 1 章內容＋新增第 4 章）合併。
  S.setItem(pk,'["ch01-c01","ch02-c01"]');D.updateStudyMeta(id,m=>({...m,reviews:{'ch01-c01':{lastReviewedAt:1,streak:2,intervalDays:6,updatedAt:1}}}));
  const base=D.library().courses[id],make=(n,change)=>{const p=structuredClone(base);p.lessons=[structuredClone(base.lessons[0])];p.study=[structuredClone(base.study[0])];const pre='ch0'+n;p.lessons[0].id=pre+'-chapter';p.lessons[0].concepts[0].id=pre+'-c01';p.study[0].chapterId=pre+'-chapter';p.study[0].tasks[0].conceptId=pre+'-c01';if(change)p.lessons[0].concepts[0].title+='（勘誤版）';return p;};
  if($('material-import-dialog').open)$('material-import-dialog').close();U.importMaterial(id);await wait();
  assert($('material-import-mode').value==='merge','既有課程未預設合併');
  drop([new w.File([JSON.stringify(make(4))],'第4章、新章.json'),new w.File([JSON.stringify(make(1,true))],'第1章、電路測試1.json')]);await ready();
  assert(/新增章節：第4章、新章/.test($('package-preview').textContent)&&/原地更新：第1章、電路測試1/.test($('package-preview').textContent),'合併預覽錯誤：'+$('package-preview').textContent);
  assert(/保留 1 個已理解觀念/.test($('package-preview').textContent),'預覽未說明保留已理解觀念：'+$('package-preview').textContent);
  $('package-confirm').click();for(let i=0;i<100&&D.library().courses[id].lessons.length!==4;i++)await wait();
  assert(titles()==='第1章、電路測試1／第2章、電路測試2／第3章、電路測試3／第4章、新章','合併後章節錯誤：'+titles());
  assert(/勘誤版/.test(D.library().courses[id].lessons[0].concepts[0].title),'第 1 章內容未更新');
  assert(JSON.stringify(JSON.parse(S.getItem(pk)).sort())==='["ch01-c01","ch02-c01"]','已理解觀念未保留：'+S.getItem(pk));
  assert(D.studyMeta(id).reviews?.['ch01-c01']?.intervalDays===6,'複習排程未保留');
  // 3. 混入別門課的散檔要擋下。
  U.importMaterial(id);await wait();const other=make(5);other.courseId='another-course';
  drop([new w.File([JSON.stringify(make(5))],'a.json'),new w.File([JSON.stringify(other)],'b.json')]);for(let i=0;i<60&&!/另一門課/.test($('package-preview').textContent);i++)await wait();
  assert($('package-confirm').hidden&&/另一門課/.test($('package-preview').textContent),'未擋下混課匯入');
  result.textContent='PASS：檔案總管 zip（Big5 檔名）三章一次預覽與匯入、章名依檔名、桌面與390px無溢出、多份散檔合併更新保留已理解觀念與複習排程、混課擋下；測試資料已還原。';
}catch(e){result.textContent='FAIL：'+e.message;console.error(e);}
finally{if($('material-import-dialog').open)$('material-import-dialog').close();frame.style.width='100%';S.batch(saved);if(theme)d.documentElement.dataset.theme=theme;w.dispatchEvent(new w.Event('blanktime:library-refresh'));}
})();
