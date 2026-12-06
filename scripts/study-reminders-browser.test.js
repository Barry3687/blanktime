(async()=>{
  'use strict';
  const frame=document.querySelector('iframe'),result=document.getElementById('result');
  if(!['127.0.0.1','localhost'].includes(location.hostname))return;
  const wait=(ms=30)=>new Promise(r=>setTimeout(r,ms)),assert=(ok,message)=>{if(!ok)throw Error(message);};
  const w=frame.contentWindow;
  let S,saved;
  try{
    for(let i=0;i<200&&!w.BlanktimeSettings;i++)await wait();
    const d=w.document,$=id=>d.getElementById(id),D=w.BlanktimeData,U=w.BlanktimeLearningUI,P=w.BlanktimePlanner;
    S=w.BlanktimeStore;
    const pkg=await(await fetch('../skills/blanktime-study-coach/examples/chalkboard-package.json')).json();
    pkg.courseId='qa-study-review';const id=pkg.courseId,c=pkg.lessons[0].concepts[0];
    const keys=['blanktime:library:v1','blanktime:planner:v1','blanktime:recent-courses:v1','blanktime:active-course:v1','blanktime:reminders-fired:v1','blanktime:study-meta:'+id,'blanktime:mastery:'+id,'blanktime:quiz-state:'+id,'blanktime:learning:progress:'+id,'blanktime:learning:progress:'+id+':last'];
    saved=keys.map(key=>[key,S.getItem(key)]);
    D.importPackage(pkg);d.querySelector('[data-page="materials"]').click();U.openHub(id);
    $('hub-mock-exam').click();assert($('mock-exam-body').textContent.includes('已看過 0'),'未讀課程可以被抽考');$('mock-exam-close').click();
    D.openConcept(id,c.id);await wait();
    assert(!!D.studyMeta(id).visited[c.id],'開啟閱讀沒有記錄已看過');
    $('concept-bookmark').click();assert($('concept-bookmark').textContent.includes('已收藏'),'收藏狀態沒有更新');
    const note=$('concept-personal-note');
    note.focus();note.value='測試口訣 $x^2$';note.dispatchEvent(new w.Event('input'));
    D.updateStudyMeta(id,m=>({...m,notes:{[c.id]:{text:'遠端舊內容',updatedAt:1}}}));
    w.dispatchEvent(new w.Event('blanktime:library-refresh'));
    assert(d.activeElement===note&&note.value.includes('測試口訣'),'背景同步改寫聚焦中的筆記');
    await wait(410);assert(D.studyMeta(id).notes[c.id].text.includes('測試口訣'),'防抖未寫入');
    const form=d.querySelector('#lesson-content form'),wrong=form.querySelector('input[name="answer"]:not([value="'+c.quiz.answer+'"])');
    wrong.click();form.dispatchEvent(new w.Event('submit',{cancelable:true}));assert(D.studyMeta(id).mistakes[c.id].active,'閱讀答錯未進錯題本');
    const reviewNow=Date.now(),day=86400000,examAt=reviewNow+3.9*day,smState=P.read();
    smState.events.push({id:'qa-sm2-exam',title:'考前複習考試',type:'exam',source:'user',date:w.BlanktimeRemindersCore.taipeiDate(examAt),deadline:new Date(examAt).toISOString(),courseId:id,importance:95});
    P.replace(smState);
    S.setItem('blanktime:learning:progress:'+id,JSON.stringify([c.id]));
    D.updateStudyMeta(id,m=>({...m,reviews:{[c.id]:{lastReviewedAt:reviewNow-3*day,intervalDays:14,streak:2,updatedAt:reviewNow}}}));
    U.openHub(id);const search=$('hub-concept-search');search.value='測試口訣';search.dispatchEvent(new w.Event('input'));assert($('hub-concept-results').querySelector('.hub-search-result'),'觀念搜尋找不到筆記');
    for(const theme of w.BlanktimeThemes.themes){
      w.BlanktimeThemes.apply(d,theme.id);
      for(const width of [1200,390]){
        frame.style.width=width+'px';await wait();
        const due=$('hub-due-review'),info=d.querySelector('.hub-header-info');
        assert(due?.closest('.hub-header-actions')&&!info.contains(due),'待複習沒有放在右側按鈕列');
        if(width===1200&&w.innerWidth>=1100)assert(due.getBoundingClientRect().left>=info.getBoundingClientRect().right-1,'待複習沒有排在標題右側');
        assert(d.documentElement.scrollWidth<=w.innerWidth,'待複習按鈕橫向溢出 '+theme.id+' '+width);
      }
    }
    $('hub-due-review').click();
    assert($('mock-exam-body').querySelector('select').value==='due','待複習按鈕沒有開啟到期題目');
    [...$('mock-exam-body').querySelectorAll('button')].find(b=>b.textContent==='開始模擬考').click();
    assert(!$('mock-exam-body').textContent.includes('正確答案'),'交卷前劇透答案');
    assert($('mock-exam-body').querySelector('.mock-review-reason')?.textContent==='距考試剩 4 天，這題提前到今天複習','作答頁缺少提前複習原因');
    const answer=[...$('mock-exam-body').querySelectorAll('input[type="radio"]')].find(r=>r.closest('label').textContent.includes(c.quiz.options[c.quiz.answer]));
    assert(answer,'找不到模擬考正確選項');answer.click();
    [...$('mock-exam-body').querySelectorAll('button')].find(b=>b.textContent==='提交考卷').click();
    assert($('mock-exam-body').textContent.includes('正確答案')&&D.studyMeta(id).mock[c.id],'交卷沒有結算與顯示解析');
    const review=D.studyMeta(id).reviews[c.id];
    assert(review.intervalDays===36&&review.easeFactor===2.6,'SM-2 間隔與 EF 計算不符');
    assert($('mock-exam-body').querySelector('.mock-next-review')?.textContent==='下次複習：2 天後（SM-2 係數 EF 2.60）','結算未顯示考前間隔或 EF');
    assert($('mock-exam-body').querySelector('.study-tool-card .mock-review-reason')?.textContent==='距考試剩 4 天，這題提前到今天複習'&&!d.querySelector('dialog.bt-confirm[open]'),'檢討卡缺少提前複習原因或答對仍跳詢問');
    $('mock-exam-close').click();
    $('hub-cheat-sheet').click();
    for(let i=0;i<100&&!$('cheat-sheet-body').querySelector('mjx-math');i++)await wait();
    assert($('cheat-sheet-body').querySelector('.is-chalkboard-svg svg'),'速查表缺少安全 SVG');
    assert($('cheat-sheet-body').querySelector('mjx-container[jax="CHTML"] mjx-math'),'速查表未用本地 CommonHTML');
    assert($('cheat-sheet-body').textContent.includes('測試口訣'),'速查表缺筆記');
    for(const theme of w.BlanktimeThemes.themes){
      w.BlanktimeThemes.apply(d,theme.id);
      for(const width of [1200,390]){
        frame.style.width=width+'px';await wait();
        const dialog=$('cheat-sheet-dialog');
        assert(dialog.scrollWidth<=dialog.clientWidth+1&&d.documentElement.scrollWidth<=w.innerWidth,'速查表横向溢出 '+theme.id+' '+width);
        assert(w.getComputedStyle(dialog.querySelector('.is-chalkboard-svg')).backgroundColor==='rgb(13, 14, 18)','黑板圖底色變更');
      }
    }
    $('cheat-sheet-body').querySelector('button').click();assert(!$('learning-reader').hidden&&!$('cheat-sheet-dialog').open,'速查表無法跳入觀念');
    D.resetStudyProgress(id);assert(D.studyMeta(id).notes[c.id].text.includes('測試口訣')&&D.studyMeta(id).bookmarks[c.id].starred,'重設進度遺失筆記或收藏');
    w.BlanktimeSettings.open('preferences');
    [...d.querySelectorAll('#settings-dialog button')].find(b=>b.textContent==='提醒與通知').click();
    assert($('reminder-dialog').open&&$('reminder-permission').textContent,'沒有提醒偏好或權限說明');
    const prefs=$('reminder-form').elements;prefs.examEnabled.checked=true;prefs.examLeadMinutes.value='60';
    $('reminder-form').requestSubmit();
    assert(P.read().reminderPrefs.examEnabled&&P.read().reminderPrefs.examLeadMinutes===60,'提醒偏好未保存');
    const now=Date.now(),date=w.BlanktimeRemindersCore.taipeiDate(now),state=P.read();
    state.events.push({id:'qa-urgent',title:'即將到期作業',type:'assignment',source:'user',date,deadline:new Date(now+3600000).toISOString(),importance:70});
    P.replace(state);assert(!$('urgent-deadline').hidden,'缺 24 小時焦點條');$('urgent-deadline-open').click();
    assert($('event-detail-dialog').querySelector('a[href^="https://calendar.google.com/"]'),'缺 Google 行事曆連結');
    assert($('event-detail-dialog').textContent.includes('匯出至待辦'),'缺單筆待辦匯出');
    assert(!w.performance.getEntriesByType('resource').some(r=>r.name.startsWith('http')&&new URL(r.name).origin!==location.origin),'離線預覽發出外部請求');
    result.textContent='PASS: mock exam, search, notes, local CommonHTML and safe SVG, reminder preferences and calendar details, seven themes at 1200 and 390 pixels.';
  }catch(error){console.error(error);result.textContent='FAIL: '+error.message;}
  finally{if(saved)S.batch(saved,'remote');}
})();
