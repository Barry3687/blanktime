(() => {
  'use strict';
  const $=id=>document.getElementById(id),D=window.BlanktimeData,S=window.BlanktimeStore,C=window.BlanktimeLearningCore;
  const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  const button=(text,fn)=>{const e=node('button',text);e.type='button';e.onclick=fn;return e;};
  let toastTimer;
  function toast(message){clearTimeout(toastTimer);const e=$('library-status');e.textContent=message;e.hidden=false;toastTimer=setTimeout(()=>{e.hidden=true;},6000);}
  function overview(){const schedule=window.BlanktimePlanner?.read()||JSON.parse(S.getItem('blanktime:planner:v1')||'{}');return Object.values(D.library().courses).map(pkg=>C.summary(pkg,D.progress(pkg.courseId),JSON.parse(S.getItem('blanktime:mastery:'+pkg.courseId)||'{}'),schedule));}
  let reader=null,rendering=false,lastPackage=null,accountOwner=S.owner;
  function refresh(){
    if(rendering)return;rendering=true;
    try{renderOverview();
      if(accountOwner!==S.owner){accountOwner=S.owner;home();}
      if(reader?.courseId){const pkg=D.library().courses[reader.courseId];if(!pkg){home();}else if(pkg!==lastPackage&&!window.BlanktimeValue.equal(pkg,lastPackage)){const concept=pkg.lessons.flatMap(l=>l.concepts).find(c=>c.id===reader.conceptId);if(concept){lastPackage=pkg;reader.open(pkg,concept.id);}else openCourse(pkg.courseId);}else reader.syncProgress();}
    }catch(e){toast('無法更新課程：'+e.message);}finally{rendering=false;}
  }
  function home(){reader?.invalidate();lastPackage=null;$('learning-reader').hidden=true;$('learning-overview').hidden=false;document.title='留白日程 · Blanktime';renderOverview();}
  function openConcept(id,conceptId){
    const pkg=D.library().courses[id];if(!pkg)throw Error('課程已刪除或尚未同步');
    D.select(id);reader ||= window.BlanktimeLessonView.create($('learning-reader'),true);
    $('learning-reader').hidden=false;$('learning-overview').hidden=true;$('learning-course-title').textContent=pkg.title;
    $('learning-course-title').dataset.courseId=id;$('learning-chapter-nav').replaceChildren();
    for(const lesson of pkg.lessons){const b=button(lesson.title,()=>openConcept(id,(lesson.concepts.find(c=>!D.progress(id).includes(c.id))||lesson.concepts[0]).id));b.setAttribute('aria-current',String(lesson.concepts.some(c=>c.id===conceptId)));$('learning-chapter-nav').append(b);}
    let history=[];try{history=JSON.parse(S.getItem('blanktime:recent-courses:v1')||'[]');}catch{}try{S.setItem('blanktime:recent-courses:v1',JSON.stringify([id,...C.recent(history,D.library().courses).filter(x=>x!==id)]));}catch{toast('最近課程順序無法保存，仍可繼續閱讀。');}
    lastPackage=pkg;reader.open(pkg,conceptId);renderRecent();$('sidebar').classList.remove('is-open');$('menu-toggle').setAttribute('aria-expanded','false');$('learning-reader').querySelector('.learning-reading-area').scrollTop=0;
  }
  function renderRecent(){
    const courses=D.library().courses;let ids=[];try{ids=JSON.parse(S.getItem('blanktime:recent-courses:v1')||'[]');}catch{}if(!Array.isArray(ids))ids=[];
    for(const name of ['overview-recent','reader-recent']){const host=$(name);host.replaceChildren();for(const id of C.recent(ids,courses)){const b=button(courses[id].title,()=>openCourse(id));b.dataset.courseId=id;b.setAttribute('aria-current',String(reader?.courseId===id));host.append(b);}if(!host.children.length)host.append(node('p','加入教材後，可在這裡快速切換課程。'));}
  }
  function renderOverview(){
    renderRecent();
    const host=$('learning-course-grid'),rows=overview();$('learning-count').textContent=rows.length+' 門課程 · 點選課程接續學習';
    // Progress notifications must not replace a focused card or interrupt a gesture.
    const signature=JSON.stringify(rows);if(host.dataset.signature===signature)return;host.dataset.signature=signature;host.replaceChildren();
    if(!rows.length){const empty=document.createElement('section');empty.className='learning-empty';empty.append(node('h2','加入第一份教材，從一個觀念開始。'),node('p','把 ChatGPT／Gemini 整理好的教材包匯入，就能在這裡接續學習。'),button('＋ 加入教材',importMaterial));host.append(empty);}
    for(const row of rows){const card=document.createElement('article');card.className='learning-course-card';card.dataset.courseId=row.courseId;card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','進入學習：'+row.title);card.onclick=e=>{if(!e.target.closest('button'))openCourse(row.courseId);};card.onkeydown=e=>{if(e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();openCourse(row.courseId);}};
      const head=document.createElement('div');head.className='learning-card-heading';head.append(node('h2',row.title),node('span','v'+row.revision));
      const more=button('⋯',e=>{e.stopPropagation();const r=more.getBoundingClientRect();menu.show(row.courseId,r.left,r.bottom,more);});more.setAttribute('aria-label','編輯課程：'+row.title);head.append(more);card.append(head,node('p',row.chapters.length+' 章 · 已理解 '+row.done+' / '+row.total+' 觀念'));
      const progress=document.createElement('progress');progress.max=row.total||1;progress.value=row.done;progress.setAttribute('aria-label',row.title+'理解進度');card.append(progress);
      if(row.at){const deadline=node('p','考試／複習 '+new Date(row.at).toLocaleString('zh-TW')+' · '+row.countdown);deadline.className='learning-card-deadline';card.append(deadline);}else card.append(node('p','尚未設定考試／複習期限'));
      for(const cls of row.classes)card.append(node('p',[cls.professor,cls.room].filter(Boolean).join(' · ')||'已綁定固定課表'));card.append(node('span','進入學習 →'));host.append(card);
    }
  }
  function openCourse(id){try{const pkg=D.library().courses[id];if(!pkg)throw Error('課程已刪除或尚未同步');const target=C.next(pkg,D.progress(id),S.getItem('blanktime:learning:progress:'+id+':last'));if(!target)throw Error('這門課尚未提供觀念');D.openConcept(id,target.conceptId);}catch(e){toast(e.message);}}
  function importMaterial(){const e=$('material-import-dialog');if(!e.open)e.showModal();}
  async function removeCourse(id){const pkg=D.library().courses[id];if(!pkg)return;if(!await BlanktimeDialogs.ask('將「'+pkg.title+'」移至垃圾桶？保留 30 天，理解進度與熟悉度會保留。',{accept:'移至垃圾桶',danger:true}))return;try{const active=D.activeId()===id;D.lifecycle(id,'trash');if(active)home();toast('已移至 30 天垃圾桶，可在設定中還原。');refresh();}catch(e){toast(e.message);}}
  function details(id){
    const pkg=D.library().courses[id];if(!pkg){toast('課程已刪除或尚未同步');return;}
    const info=overview().find(c=>c.courseId===id),host=$('material-course-body');host.replaceChildren();$('material-course-status').textContent='';
    host.append(node('h3',pkg.title),node('p','v'+pkg.revision+' · '+info.chapters.length+' 章 · 已理解 '+info.done+' / '+info.total+' 觀念'));
    const label=node('label','考試／複習期限'),input=document.createElement('input');label.className='material-deadline';input.type='datetime-local';input.setAttribute('aria-label','考試／複習期限');if(info.at){const d=new Date(info.at);input.value=window.BlanktimePlannerCore.dateKey(d)+'T'+window.BlanktimePlannerCore.time(d.getHours()*60+d.getMinutes());}label.append(input);host.append(label);
    host.append(button('儲存期限',()=>{try{window.BlanktimePlanner.setDeadline(id,input.value?new Date(input.value).toISOString():null);$('material-course-status').textContent='期限已儲存，行事曆與讀書計畫已更新。';refresh();}catch(e){$('material-course-status').textContent=e.message;}}));
    for(const c of info.chapters){const row=document.createElement('section');row.className='material-chapter';row.append(node('h3',c.title),node('p','已理解 '+c.done+' / '+c.total+' 觀念 · 熟悉度 '+c.mastery));const bar=document.createElement('progress');bar.max=c.total||1;bar.value=c.done;bar.setAttribute('aria-label',c.title+'理解進度');row.append(bar);host.append(row);}
    for(const cls of info.classes)host.append(node('p',[cls.professor,cls.room].filter(Boolean).join(' · ')||'已綁定固定課表'));
    const warnings=document.createElement('section');warnings.append(node('h3','教材待核對'));for(const w of pkg.warnings||[]){const e=node('p',w);e.className='material-warning';warnings.append(e);}if(!pkg.warnings?.length)warnings.append(node('p','教材包未列出待核對警告。'));host.append(warnings);
    host.append(button('進入學習',()=>{$('material-course-dialog').close();openCourse(id);}),button('重設本課學習進度',async()=>{
      if(!await BlanktimeDialogs.ask('重設「'+pkg.title+'」全部理解進度與上次閱讀位置？教材與熟悉度會保留。',{accept:'重設進度',danger:true}))return;
      try{S.batch([['blanktime:learning:progress:'+id,null],['blanktime:learning:progress:'+id+':last',null]]);window.dispatchEvent(new Event('blanktime:study'));refresh();details(id);$('material-course-status').textContent='本課理解進度已重設。';}catch(e){$('material-course-status').textContent=e.message;}
    }));
    if(!$('material-course-dialog').open)$('material-course-dialog').showModal();
  }
  $('material-import-close').onclick=()=>$('material-import-dialog').close();$('material-course-close').onclick=()=>$('material-course-dialog').close();
  window.BlanktimeLearningUI=Object.freeze({overview,home,openConcept,openCourse,importMaterial,details,removeCourse,backup:()=>window.BlanktimeSettings.open('backup'),toast,refresh});
  const menu=window.BlanktimeCourseMenu.bind(document.querySelector('[data-panel="materials"]'),target=>{const card=target.closest('[data-course-id]');if(card)return {id:card.dataset.courseId,element:card};if(target.closest('#concept-nav')&&reader?.courseId)return {id:reader.courseId,element:$('learning-course-title')};return null;},id=>[['進入學習',()=>openCourse(id)],['課程詳細資訊',()=>details(id)],['加入／更新教材',importMaterial],['完整備份',()=>window.BlanktimeSettings.open('backup')],['刪除課程',()=>removeCourse(id)]]);
  $('learning-add').onclick=importMaterial;$('learning-home').onclick=home;$('learning-overview-menu').onclick=()=>{const b=$('learning-overview-menu'),open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));$('overview-recent').classList.toggle('is-open',open);};$('learning-back').onclick=()=>{home();$('learning-add').focus();};$('learning-course-menu').onclick=()=>{const b=$('learning-course-menu'),r=b.getBoundingClientRect();menu.show(reader.courseId,r.left,r.bottom,b);};
  window.addEventListener('blanktime:page',()=>menu.close());
  renderOverview();if(new URLSearchParams(location.search).get('learn')==='import'){document.querySelector('[data-page=materials]').click();importMaterial();}
  window.addEventListener('blanktime:store-change' ,e=>{if(/^(blanktime:library:|blanktime:planner:|blanktime:learning:|blanktime:mastery:)/.test(e.detail.key))refresh();});
  window.addEventListener('blanktime:library-refresh',refresh);
})();
