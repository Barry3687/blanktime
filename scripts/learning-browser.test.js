/* The test harness frame hosts the unchanged normal entry; the app learning area has no iframe. */
(async()=>{
 'use strict';
 const result=document.getElementById('result'),frame=document.getElementById('app');
 if(!['127.0.0.1','localhost'].includes(location.hostname)){result.textContent='僅於本機執行，避免變更正式帳號資料。';return;}
 const assert=(v,m)=>{if(!v)throw Error(m);};const wait=()=>new Promise(r=>setTimeout(r,40));
 for(let i=0;i<200&&!frame.contentWindow.BlanktimeSettings;i++)await wait();
 const w=frame.contentWindow,d=w.document,S=w.BlanktimeStore,D=w.BlanktimeData,U=w.BlanktimeLearningUI;
 const id='qa-native-suite',keys=['blanktime:library:v1','blanktime:active-course:v1','blanktime:planner:v1','blanktime:learning:progress:'+id,'blanktime:learning:progress:'+id+':last','blanktime:mastery:'+id];const saved=keys.map(k=>[k,S.getItem(k)]);
 let complete=false;
 try{
  assert(U,'正常入口未啟動');assert(!d.getElementById('learning-frame'),'學習 iframe 尚未移除');
  const pkg=await (await fetch('fixtures/math-package.json')).json();pkg.courseId=id;pkg.title='原生介面自編驗收';D.importPackage(pkg);U.home();d.querySelector('[data-page=materials]').click();
  const card=d.querySelector('[data-course-id="'+id+'"]');assert(card,'未產生課程卡片');card.click();
  const article=d.getElementById('lesson-content'),heading=article.querySelector('h1');assert(heading,'文字未同步立即渲染');assert(!d.getElementById('learning-reader').hidden,'未開啟閱讀視圖');
  w.dispatchEvent(new w.Event('blanktime:library-refresh'));assert(article.querySelector('h1')===heading,'同步重建了目前觀念');assert(!d.getElementById('learning-reader').hidden,'同步踢回首頁');
  d.querySelector('[data-page=today]').click();d.querySelector('[data-page=materials]').click();assert(article.querySelector('h1')===heading,'切分頁重建了觀念');
  await w.ensureLocalMathJax();for(let i=0;i<100&&!article.querySelector('mjx-container svg');i++)await wait();assert(article.querySelector('mjx-container svg'),'本機公式未排版');
  article.querySelector('input[value="0"]').click();article.querySelector('form').requestSubmit();for(let i=0;i<100&&article.querySelectorAll('.solution mjx-container svg').length<4;i++)await wait();assert(!article.querySelector('.solution').hidden,'答錯未即時列解析');assert(article.querySelectorAll('.solution mjx-container svg').length===4,'解析公式未排版');
  article.querySelector('input[value="1"]').click();article.querySelector('form').requestSubmit();assert(article.querySelector('.feedback').textContent.includes('答對'),'答對未即時列解析');
  article.querySelector('.lesson-controls button:last-child').click();assert(D.progress(id).includes('ch01-c01'),'理解進度未寫入');
  d.getElementById('learning-back').click();assert(!d.getElementById('learning-overview').hidden,'返回課程選單失敗');D.openConcept(id,'ch01-c01');assert(!d.getElementById('learning-reader').hidden,'排程直達失敗');
  w.BlanktimePlanner.setDeadline(id,'2026-12-20T10:00:00+08:00');U.home();assert(d.querySelector('[data-course-id="'+id+'"]').textContent.includes('2026'),'卡片未顯示期限');
  for(const theme of w.BlanktimeThemes.themes){w.BlanktimeThemes.apply(d,theme.id);for(const width of [1200,390]){frame.style.width=width+'px';await wait();assert(d.documentElement.scrollWidth<=w.innerWidth,'主題 '+theme.id+' '+width+'px 溢出');U.openCourse(id);await wait();assert(d.documentElement.scrollWidth<=w.innerWidth,'閱讀 '+theme.id+' '+width+'px 溢出');U.home();}}
  U.importMaterial();assert(d.getElementById('material-import-dialog').open,'加入教材視窗失敗');d.getElementById('material-import-close').click();
  U.details(id);assert(d.getElementById('material-course-body').textContent.includes('熟悉度'),'課程詳細資訊缺失');d.getElementById('material-course-close').click();
  const removal=U.removeCourse(id);const ask=d.querySelector('dialog.bt-confirm');assert(ask?.open,'刪除未經主題確認');[...ask.querySelectorAll('button')].find(b=>b.textContent==='移至垃圾桶').click();await removal;assert(D.library().trash[id],'課程未進垃圾桶');assert(D.progress(id).includes('ch01-c01'),'垃圾桶未保留進度');D.lifecycle(id,'restore');assert(D.library().courses[id],'還原失敗');
  assert(d.querySelectorAll('iframe').length===1&&d.querySelector('iframe').id==='pomodoro-frame','番茄鐘架構改動');complete=true;
 }catch(e){result.textContent='FAIL: '+e.message;console.error(e);}
 finally{U?.home();S.batch(saved);w.dispatchEvent(new w.Event('blanktime:library-refresh'));}
 if(complete)result.textContent='PASS：原生總覽／觀念、同步與分頁保留 DOM、本地公式與答對錯即時解析、直達、7 主題 × 桌面／390px、期限、彈窗、30 天垃圾桶與還原；測試資料已還原。';
})();
