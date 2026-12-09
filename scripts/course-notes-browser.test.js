(async()=>{
  'use strict';
  const status=document.getElementById('result'),frame=document.getElementById('app');
  if(!['127.0.0.1','localhost'].includes(location.hostname)){status.textContent='只允許本機測試。';return;}
  const wait=(ms=30)=>new Promise(r=>setTimeout(r,ms)),assert=(v,m)=>{if(!v)throw Error(m);};
  async function until(test,message){for(let i=0;i<140;i++){if(test())return;await wait();}throw Error(message);}
  const w=frame.contentWindow;
  await until(()=>frame.contentDocument.readyState==='complete'&&w.BlanktimeCourseNotes&&w.BlanktimePlanner,'正常入口尚未完成載入');
  const d=w.document,$=id=>d.getElementById(id),D=w.BlanktimeData,U=w.BlanktimeLearningUI,S=w.BlanktimeStore,P=w.BlanktimePlannerCore;
  const id='qa-course-notes',empty='study:notes-fixture',firstId='ch01-c01',secondId='ch02-c01',key='blanktime:planner:v1';
  const keys=['blanktime:library:v1','blanktime:active-course:v1',key,...[id,empty].flatMap(id=>['blanktime:study-meta:'+id,'blanktime:learning:progress:'+id,'blanktime:learning:progress:'+id+':last','blanktime:mastery:'+id])],saved=keys.map(k=>[k,S.getItem(k)]),theme=d.documentElement.dataset.theme;
  const clickText=(parent,label)=>{const button=[...(typeof parent==='string'?$(parent):parent).querySelectorAll('button')].find(b=>b.textContent===label);assert(button,'找不到按鈕 '+label);button.click();};
  const type=(id,value)=>{$(id).value=value;$(id).dispatchEvent(new w.Event('input',{bubbles:true}));};
  const close=id=>$(id).close();
  const drop=(target,files)=>{const transfer=new w.DataTransfer();for(const [name,text] of files)transfer.items.add(new w.File([text],name));target.dispatchEvent(new w.DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));};
  try{
    const schedule={...P.blank(),studyCourses:[{id:empty,title:'待綁定測試課程',updatedAt:1}]};
    S.setItem(key,JSON.stringify(schedule));
    d.querySelector('[data-page=materials]').click();U.openHub(empty);$('hub-tab-notes').click();$('course-note-new').click();
    type('course-note-title','綁定前筆記');type('course-note-content','空白課程也能寫筆記。');
    await until(()=>Object.values(D.studyMeta(empty).courseNotes||{}).some(n=>n.content.includes('空白課程')),'無教材課程無法寫筆記');
    const pkg=await(await fetch('../skills/blanktime-study-coach/examples/chalkboard-package.json')).json();
    pkg.courseId=id;pkg.title='安全課程筆記測試';
    const first=pkg.lessons[0],second=structuredClone(first);
    second.id='ch02-course-notes';second.title='第二節圖解';second.concepts[0].id=secondId;second.concepts[0].title='第二個公式觀念';
    pkg.lessons.push(second);pkg.study.push({chapterId:second.id,mastery:null,tasks:[{conceptId:secondId,minutes:30,prerequisiteIds:[]}]});
    D.importPackage(pkg,empty);U.openHub(id);
    assert(Object.values(D.studyMeta(id).courseNotes||{}).some(n=>n.title==='綁定前筆記'),'綁定教材後筆記沒有遷移');
    for(const name of ['期中考','期末考']){
      $('hub-new-folder').click();clickText('chapter-folder-presets',name);$('chapter-folder-form').requestSubmit();
    }
    let folder=Object.keys(D.studyMeta(id).folders).find(k=>D.studyMeta(id).folders[k].name==='期中考');
    const group=()=>d.querySelector('.hub-folder-group[data-folder-id="'+folder+'"]');
    clickText(group(),'重新命名');$('chapter-folder-form').elements.name.value='公式資料夾';$('chapter-folder-form').requestSubmit();
    assert(group().textContent.includes('公式資料夾'),'資料夾改名未更新');
    clickText(group(),'下移');
    assert(D.studyMeta(id).folders[folder].order===1,'資料夾未下移');
    clickText(group(),'上移');
    const cards=()=>[...d.querySelectorAll('.hub-chapter')];
    cards().forEach((card,i)=>(i?card:card.querySelector('.hub-chapter-heading button')).dispatchEvent(new w.MouseEvent('click',{ctrlKey:true,bubbles:true,cancelable:true,button:0})));
    assert(cards().filter(c=>c.classList.contains('is-selected')).length===2&&!$('hub-bulk-bar').hidden,'Ctrl 多選兩章失敗');
    group().querySelector('.hub-folder-heading button').click();
    const dt=new w.DataTransfer();
    cards()[0].dispatchEvent(new w.DragEvent('dragstart',{dataTransfer:dt,bubbles:true,cancelable:true}));
    group().querySelector('.hub-folder-heading').dispatchEvent(new w.DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
    assert(Object.values(D.studyMeta(id).chapterFolders).every(v=>v.folderId===folder)&&$('hub-bulk-bar').hidden,'拖到收合資料夾未成功');
    group().querySelector('.hub-folder-heading button').click();
    const move=new w.DataTransfer();
    cards()[0].dispatchEvent(new w.DragEvent('dragstart',{dataTransfer:move,bubbles:true,cancelable:true}));
    d.querySelector('.hub-folder-bar [data-folder-id="__unassigned__"]').dispatchEvent(new w.DragEvent('drop',{dataTransfer:move,bubbles:true,cancelable:true}));
    assert(Object.values(D.studyMeta(id).chapterFolders).some(row=>row.folderId===null),'拖到未分類膠囊未成功');
    D.updateStudyMeta(id,m=>({...m,visited:{[firstId]:1,[secondId]:2}}));
    clickText(group(),'只考這資料夾');
    assert($('mock-exam-body').querySelector('select').value==='folder','模擬考未帶入資料夾模式');close('mock-exam-dialog');
    clickText(group(),'速查表');
    assert($('cheat-sheet-filters').elements.folder.value===folder&&$('cheat-sheet-body').querySelectorAll('.cheat-sheet-card').length===1,'速查表未限制資料夾');close('cheat-sheet-dialog');
    clickText(group(),'刪除資料夾');d.querySelector('.bt-confirm .danger-button').click();
    await until(()=>D.studyMeta(id).folders[folder].deleted,'資料夾刪除未寫入墓碑');
    assert(D.library().courses[id].lessons.length===2,'刪資料夾誤刪章節');

    const one={...structuredClone(pkg),lessons:[first],study:[pkg.study[0]]};
    U.importMaterial(id);
    drop($('package-dropzone'),[['第4章、測試標題.json',JSON.stringify(one)]]);
    await until(()=>!$('package-use-filename-field').hidden&&!$('package-confirm').hidden,'匯入單章沒有檔名選項');
    $('package-use-filename').click();assert($('package-filename-title').textContent==='第4章、測試標題','檔名預覽不正確');
    $('package-use-filename').click();$('package-confirm').click();
    await until(()=>!$('material-import-dialog').open,'單章匯入未完成');
    assert(D.library().courses[id].lessons[0].title==='第4章、測試標題','檔名未套用章節標題');
    U.openConcept(id,firstId);assert($('learning-chapter-nav').textContent.includes('第4章、測試標題'),'閱讀側欄章名不同');
    U.openHub(id);clickText(cards().find(c=>c.dataset.chapterId===first.id),'改名');$('rename-form').elements.title.value='自訂章名';
    $('rename-form').requestSubmit();assert(D.library().courses[id].lessons[0].title==='自訂章名','未儲存章名');
    U.openConcept(id,firstId);assert($('learning-chapter-nav').textContent.includes('第1章・自訂章名'),'閱讀章名缺少格式');
    U.openHub(id);$('learning-hub-header').querySelector('.learning-more-btn').click();
    const rename=[...d.querySelectorAll('button')].find(b=>b.textContent==='重新命名課程');assert(rename,'找不到課程改名動作');rename.click();$('rename-form').elements.title.value='改名後的課程';$('rename-form').requestSubmit();
    assert($('learning-hub-header').querySelector('h1').textContent==='改名後的課程'&&w.BlanktimePlanner.read().studyCourses[0].title==='改名後的課程','課程名未同步到課表');
    frame.style.width='1200px';await wait();
    const hub=$('learning-course-hub'),workspace=$('course-note-workspace'),mode=name=>$('course-note-modes').querySelector('[data-note-mode="'+name+'"]');
    const shown=el=>el.getBoundingClientRect().height>0;
    $('hub-tab-notes').click();
    assert(hub.dataset.hubTab==='notes'&&!shown($('hub-events-panel'))&&!shown($('hub-planning-panel'))&&!shown(d.querySelector('.hub-header-actions')),'筆記模式仍顯示課程活動及排程');
    mode('preview').click();
    assert($('course-note-tools').hidden,'預覽模式仍顯示工具列');
    $('course-note-new').click();
    assert(workspace.dataset.mode==='split'&&$('course-note-content').value===''&&d.activeElement===$('course-note-title'),'桌面新增筆記未切換分欄、空內文或聚焦');
    const areaRect=$('course-note-content').getBoundingClientRect(),previewRect=$('course-note-preview').getBoundingClientRect(),toolRect=$('course-note-tools').getBoundingClientRect(),workspaceRect=workspace.getBoundingClientRect();
    assert(Math.abs(areaRect.width-previewRect.width)<2&&Math.abs(areaRect.height-previewRect.height)<2,'桌面編輯與預覽未等寬等高');
    assert(toolRect.bottom<=workspaceRect.top&&Math.abs(toolRect.width-workspaceRect.width)<2,'工具列未橫跨工作區上方');
    assert(workspaceRect.height>=360&&workspaceRect.bottom>=w.innerHeight-100,'筆記工作區未延伸至頁面底部');
    assert([...$('course-note-modes').querySelectorAll('button')].map(b=>b.textContent).join('/')==='編輯/預覽/分欄','筆記模式按鈕順序不是 編輯／預覽／分欄');
    for(const id of ['course-note-new','course-note-focus']){const r=$(id).getBoundingClientRect(),clip=$(id).closest('.hub-chapters-panel').getBoundingClientRect();assert(r.height>0&&r.top>=clip.top-1&&getComputedStyle($(id).closest('.hub-chapters-panel')).overflowY==='visible','頂部按鈕被內層捲軸裁切：'+id);}
    {const area=$('course-note-content'),before=area.getBoundingClientRect().height;type('course-note-content',Array.from({length:30},(_,i)=>'第 '+(i+1)+' 行長文筆記內容，確認編輯框跟著內文自然長高。').join('\n\n'));
     assert(area.scrollHeight<=area.clientHeight+2&&area.getBoundingClientRect().height>before,'長文後編輯框未自動長高或仍有內層捲軸');
     assert(getComputedStyle($('course-note-preview')).overflowY==='visible','預覽區仍使用內層捲軸');
     const list=hub.querySelector('.course-notes-list');assert(getComputedStyle(list).position!=='sticky'&&getComputedStyle(list).position!=='fixed','桌面筆記清單不應跟著捲動');
     type('course-note-content','');}
    const sidebar=hub.querySelector('.learning-home-sidebar'),noteList=hub.querySelector('.course-notes-list');
    $('course-note-focus').click();
    assert(shown(sidebar)&&!shown(noteList)&&workspace.getBoundingClientRect().width>workspaceRect.width,'專注寫作應保留學習空間側欄、只隱藏筆記清單並加寬編輯區');
    $('course-note-focus').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    assert(shown(sidebar)&&shown(noteList)&&$('course-note-focus').getAttribute('aria-pressed')==='false','Esc 未還原專注寫作');
    type('course-note-title','公式與待辦');type('course-note-content','- 普通清單\n- [ ] 完成複習\n\n1. 編號清單\n\n==高亮== #重點\n\n[[綁定前筆記]]\n\n行內 $x^2$\n\n<script>window.fixtureUnsafe=true</script>');
    $('hub-tab-chapters').click();
    assert(shown($('hub-events-panel'))&&shown($('hub-planning-panel'))&&shown(d.querySelector('.hub-header-actions')),'切回章節時未還原課程區塊');
    $('hub-tab-notes').click();
    assert($('course-note-content').value.includes('完成複習'),'切換分頁遺失編輯中內容');
    $('course-note-source').click();
    const sourceRows=[...$('note-source-chapters').querySelectorAll('.note-source-chapter')];
    for(const row of sourceRows){row.querySelector('details').open=true;row.querySelector('.note-source-concept').click();}
    sourceRows[1].querySelector('.note-source-svg').click();
    const area=$('course-note-content');area.setSelectionRange(area.value.length,area.value.length);
    $('note-source-insert').click();
    await until(()=>$('course-note-preview').querySelector('.is-chalkboard-svg svg')&&$('course-note-preview').querySelector('mjx-container[jax="CHTML"]'),'本地 SVG 或公式未顯示');
    assert($('course-note-preview').querySelectorAll('.is-chalkboard-svg').length===1&&area.value.includes('![[diagram:'+secondId+'#')&&!area.value.includes('![[diagram:'+firstId+'#'),'逐課圖解選項失效');
    assert(!$('course-note-preview').querySelector('script')&&!w.fixtureUnsafe,'原始 HTML 意外執行');
    const rendered=$('course-note-preview');
    assert(w.getComputedStyle(rendered.querySelector('ul')).listStyleType==='disc'&&w.getComputedStyle(rendered.querySelector('ol')).listStyleType==='decimal','Markdown 清單標記遺失');
    assert(w.getComputedStyle(rendered.querySelector('.md-task-item')).listStyleType==='none','待辦項意外顯示圓點');
    $('course-note-preview').querySelector('input[type=checkbox]').click();
    assert(area.value.includes('- [x] 完成複習'),'預覽待辦未回寫原文');
    await until(()=>[...$('course-note-tags').querySelectorAll('button')].some(button=>button.textContent==='#重點'),'自動儲存後沒有出現內文標籤');
    clickText('course-note-tags','#重點');
    assert($('course-note-list').querySelectorAll('[data-note-id]').length===1,'標籤未篩選筆記');
    clickText('course-note-preview','綁定前筆記');
    assert($('course-note-title').value==='綁定前筆記','Wiki 連結沒有切換到筆記');
    $('course-note-import').click();drop($('md-import-drop'),[['驗收.md','---\ntags: [公式]\n---\n# 匯入'],['驗收.txt','另一份']]);
    await until(()=>!$('md-import-confirm').disabled,'多檔 Markdown 未預覽');
    $('md-import-confirm').click();
    assert(Object.values(D.studyMeta(id).courseNotes).some(n=>n.title==='驗收（2）'),'同名 Markdown 未另存編號');
    let download=null;
    const original=w.HTMLAnchorElement.prototype.click;
    try{w.HTMLAnchorElement.prototype.click=function(){download=this.download;};$('course-note-export').click();}
    finally{w.HTMLAnchorElement.prototype.click=original;}
    assert(download==='驗收.md','匯出檔名錯誤');
    type('course-note-content','[[並聯電阻]]');
    await until(()=>$('course-note-preview').querySelector('.md-wikilink.is-missing'),'尚未建立的 Wiki 連結無狀態標記');
    const missing=$('course-note-preview').querySelector('.md-wikilink.is-missing');
    assert(missing.textContent==='＋ 並聯電阻'&&missing.title.includes('點擊新建筆記'),'Wiki 未顯示新增提示');
    missing.click();
    assert($('course-note-title').value==='並聯電阻'&&area.value===''&&d.activeElement===area,'Wiki 新建未聚焦空內文');
    assert(!noteList.querySelector('[aria-label^="刪除"]'),'清單仍有外露刪除按鈕');
    $('course-note-delete').click();assert(d.querySelector('.bt-confirm[open]'),'編輯區刪除未經自訂確認');
    d.querySelector('.bt-confirm .danger-button').click();
    await until(()=>Object.values(D.studyMeta(id).courseNotes).some(n=>n.title==='並聯電阻'&&n.deleted),'確認後未刪除筆記');
    U.openConcept(id,firstId);
    type('concept-personal-note','閱讀時寫下的觀念筆記');
    clickText(d.querySelector('.concept-note-panel'),'前往課程筆記區');
    assert(hub.dataset.hubTab==='notes'&&!hub.hidden&&D.studyMeta(id).notes[firstId].text==='閱讀時寫下的觀念筆記','閱讀按鈕未先儲存或未到筆記頁');
    frame.style.width='390px';await wait();
    $('hub-tab-chapters').click();$('hub-tab-notes').click();
    assert(shown(noteList)&&!shown(hub.querySelector('.course-notes-editor')),'390px 預設未進入清單層');
    $('course-note-list').querySelector('[data-note-id]').click();
    assert(!shown(noteList)&&shown($('course-note-back')),'選筆記後未進入手機編輯層');
    mode('preview').click();
    $('course-note-back').click();
    assert(shown(noteList)&&!shown(hub.querySelector('.course-notes-editor')),'手機返回清單無效');
    $('course-note-new').click();
    assert(workspace.dataset.mode==='edit'&&area.value===''&&d.activeElement===$('course-note-title')&&!shown(noteList),'手機新增未進入編輯層或未聚焦');
    $('course-note-back').click();
    for(const width of [1200,390]){
      frame.style.width=width+'px';
      for(const {id:palette} of w.BlanktimeThemes.themes){
        w.BlanktimeThemes.apply(d,palette);await wait();
        assert(d.documentElement.scrollWidth<=w.innerWidth,'筆記頁溢出 '+palette+' '+width);
        $('hub-tab-chapters').click();
        assert(d.documentElement.scrollWidth<=w.innerWidth,'章節頁溢出 '+palette+' '+width);
        $('hub-tab-notes').click();
        $('course-note-import').click();
        const box=$('md-import-dialog').getBoundingClientRect();assert(box.left>=0&&box.right<=w.innerWidth,'筆記彈窗溢出');
        close('md-import-dialog');
      }
    }
    status.textContent='PASS：資料夾新增改名排序、Ctrl 多選與拖放、範圍連動、檔名與課程改名、空白課程筆記遷移、逐課 SVG／本地 CHTML、Markdown 安全、待辦、標籤、Wiki 連結、批次匯入與匯出、滿版等高、手機清單與編輯、刪除確認、閱讀直達、七套主題桌面／390px。';
  }finally{
    U.home();S.batch(saved);w.BlanktimeThemes.apply(d,theme);
  }
})().catch(error=>{document.getElementById('result').textContent='FAIL：'+error.message;console.error(error);});
