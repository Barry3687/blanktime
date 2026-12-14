(() => {
  'use strict';
  const $=id=>document.getElementById(id),D=window.BlanktimeData,S=window.BlanktimeStore,C=window.BlanktimeLearningCore;
  const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  const button=(text,fn)=>{const e=node('button',text);e.type='button';e.onclick=fn;return e;};
  let toastTimer,toastRun=0;
  // Bottom-right toast; options.undo adds a one-shot 復原 button, options.action {label,run} any one-shot button; both keep it up for 8 seconds.
  function toast(message,options={}){
    clearTimeout(toastTimer);const e=$('library-status'),run=++toastRun,text=document.createElement('span'),canUndo=typeof options?.undo==='function'||typeof options?.action?.run==='function';
    text.className='bt-toast-text';text.textContent=String(message??'');e.replaceChildren(text);
    if(canUndo){const undo=document.createElement('button');undo.type='button';undo.className='bt-toast-undo';undo.textContent=options.undo?'復原':options.action.label;let used=false;
      undo.onclick=()=>{if(used||run!==toastRun)return;used=true;undo.disabled=true;clearTimeout(toastTimer);e.hidden=true;(options.undo||options.action.run)();};e.append(undo);}
    e.hidden=false;toastTimer=setTimeout(()=>{if(run===toastRun)e.hidden=true;},canUndo?8000:6000);
  }
  function catalog(){return C.catalog(window.BlanktimePlanner?.read()||JSON.parse(S.getItem('blanktime:planner:v1')||'{}'),D.library().courses);}
  function overview(){const schedule=window.BlanktimePlanner?.read()||JSON.parse(S.getItem('blanktime:planner:v1')||'{}');return catalog().map(row=>C.catalogSummary(row,D.progress(row.courseId),JSON.parse(S.getItem('blanktime:mastery:'+row.courseId)||'{}'),schedule));}
  const catalogMap=()=>Object.fromEntries(catalog().map(r=>[r.courseId,r]));

  let reader=null,rendering=false,lastPackage=null,accountOwner=S.owner,hubId=null,hubPreview=null,view='overview',hubSignature=null;
  function refresh(){
    if(rendering)return;rendering=true;
    try{renderOverview();if(view==='hub'&&hubId)renderHub();
      if(accountOwner!==S.owner){accountOwner=S.owner;home();}
      if(reader?.courseId){const pkg=D.library().courses[reader.courseId];if(!pkg){if(catalog().some(r=>r.courseId===reader.courseId))openHub(reader.courseId);else home();}else if(pkg!==lastPackage&&!window.BlanktimeValue.equal(pkg,lastPackage)){const concept=pkg.lessons.flatMap(l=>l.concepts).find(c=>c.id===reader.conceptId);if(concept){if(document.activeElement?.id==='concept-personal-note')reader.syncProgress();else{lastPackage=pkg;reader.open(pkg,concept.id);renderReaderNav(pkg,concept.id);}}else openHub(pkg.courseId);}else reader.syncProgress();}
    }catch(e){toast('無法更新課程：'+e.message);}finally{rendering=false;}
  }
  function home(){window.BlanktimeCourseNotes?.leave();resetConceptSearch();accountOwner=S.owner;view='overview';hubId=null;hubPreview=null;$('learning-course-hub').hidden=true;reader?.invalidate();lastPackage=null;$('learning-reader').hidden=true;$('learning-overview').hidden=false;document.title='留白日程 · Blanktime';renderOverview();}
  function openConcept(id,conceptId){
    const pkg=D.library().courses[id];if(!pkg)throw Error('課程已刪除或尚未同步');
    window.BlanktimeCourseNotes?.leave();view='reader';hubId=id;hubPreview=null;$('learning-course-hub').hidden=true;D.select(id);reader ||= window.BlanktimeLessonView.create($('learning-reader'),true);
    $('learning-reader').hidden=false;$('learning-overview').hidden=true;$('learning-course-title').textContent=catalog().find(r=>r.courseId===id)?.title||pkg.title;
    window.BlanktimeFocus?.enter(id);lastPackage=pkg;reader.open(pkg,conceptId);renderReaderNav(pkg,conceptId);renderRecent();$('sidebar').classList.remove('is-open');$('menu-toggle').setAttribute('aria-expanded','false');$('learning-reader').querySelector('.learning-reading-area').scrollTop=0;
  }
  function renderReaderNav(pkg,conceptId){
    const id=pkg.courseId;
    $('learning-course-title').textContent=catalog().find(r=>r.courseId===id)?.title||pkg.title;
    $('learning-course-title').dataset.courseId=id;
    const nav=$('learning-chapter-nav');nav.replaceChildren();
    for(const [index,lesson] of pkg.lessons.entries()){
      const label=chapterLabel(lesson.title,index);
      const b=button(label,()=>openConcept(id,(lesson.concepts.find(c=>!D.progress(id).includes(c.id))||lesson.concepts[0]).id));
      b.setAttribute('aria-current',String(lesson.concepts.some(c=>c.id===conceptId)));nav.append(b);
      if(lesson.concepts.some(c=>c.id===conceptId))$('chapter-name').textContent=label;
    }
  }
  function touchRecentCourse(id){
    if(!D.library().courses[id])return;
    let history=[];try{history=JSON.parse(S.getItem('blanktime:recent-courses:v1')||'[]');}catch{}
    try{S.setItem('blanktime:recent-courses:v1',JSON.stringify([id,...C.recent(Array.isArray(history)?history:[],catalogMap()).filter(x=>x!==id)]));}
    catch{toast('最近課程順序無法保存，仍可繼續學習。');return;}
    renderOverview();
  }
  function renderRecent(){
    const courses=catalogMap();let ids=[];try{ids=JSON.parse(S.getItem('blanktime:recent-courses:v1')||'[]');}catch{}if(!Array.isArray(ids))ids=[];
    for(const name of ['overview-recent','hub-recent']){const host=$(name);if(!host)continue;host.replaceChildren();for(const id of C.recent(ids,courses)){const b=button(courses[id].title,()=>openHub(id));b.dataset.courseId=id;b.setAttribute('aria-current',String((view==='hub'?hubId:view==='reader'?reader?.courseId:null)===id));host.append(b);}if(!host.children.length)host.append(node('p','新增課程後，可在這裡快速切換課程。'));}
  }
  // 從上次停下的地方繼續：最近閱讀的課裡第一個還沒讀完的觀念。
  function renderResume(history){
    const host=$('learning-resume');if(!host)return;const courses=D.library().courses;let found=null;
    for(const id of C.recent(Array.isArray(history)?history:[],catalogMap())){const pkg=courses[id];if(!pkg?.lessons)continue;
      let target=null;try{target=C.next(pkg,D.progress(id),S.getItem('blanktime:learning:progress:'+id+':last'));}catch{}if(!target)continue;
      pkg.lessons.forEach((lesson,li)=>lesson.concepts.forEach((c,ci)=>{if(!found&&c.id===target.conceptId)found={id,pkg,lesson,li,c,ci};}));if(found)break;}
    host.hidden=!found;if(!found){host.replaceChildren();return;}
    const text=node('div','');text.className='learning-resume-text';const label=node('p','從上次停下的地方繼續');label.id='learning-resume-label';label.className='learning-resume-label';
    const title=node('h2','');title.className='learning-resume-title';if(window.BlanktimeMathText)window.BlanktimeMathText.text(title,found.c.title);else title.textContent=found.c.title;
    const sub=node('p',(catalogMap()[found.id]?.title||found.pkg.title||'')+'，'+chapterLabel(found.lesson.title,found.li)+'，第 '+(found.ci+1)+' 課');sub.className='lc-sub';
    text.append(label,title,sub);const go=button('繼續閱讀',()=>openCourse(found.id));go.className='bt-primary';
    host.replaceChildren(text,go);window.BlanktimeMathText?.typeset(host);
  }
  function renderOverview(){
    renderRecent();
    const host=$('learning-course-grid'),all=overview();let history=[];try{history=JSON.parse(S.getItem('blanktime:recent-courses:v1')||'[]');}catch{}const rows=window.BlanktimeInsightsCore.filterCourses(all,$('course-search').value,$('course-sort').value,C.recent(history,catalogMap()));$('learning-count').textContent=rows.length+' 門課程，點選課程查看考試、章節與學習排程';$('learning-total').textContent=String(all.length);renderResume(history);
    // Progress notifications must not replace a focused card or interrupt a gesture.
    const signature=JSON.stringify(rows);if(host.dataset.signature===signature)return;host.dataset.signature=signature;host.replaceChildren();
    if(!rows.length&&all.length){host.append(node('p','找不到符合條件的課程'),button('清除搜尋',()=>{$('course-search').value='';renderOverview();}));return;}if(!rows.length){const empty=document.createElement('section');empty.className='learning-empty';const actions=node('div','');actions.className='dialog-actions';actions.append(button('新增課程',newCourse),button('加入教材',importMaterial));empty.append(node('h2','新增第一門課，開始安排學習。'),node('p','先建立課程與考試作業，也可以直接匯入 ChatGPT／Gemini 整理的教材包。'),actions);host.append(empty);}
    if(rows.length){const headRow=node('div','');headRow.className='lc-head';headRow.setAttribute('aria-hidden','true');for(const t of ['課程','上課','教材進度','接下來',''])headRow.append(node('span',t));host.append(headRow);}
    const schedule=window.BlanktimePlanner?.read?.();
    // 課程清單列（取代卡片）：課程｜上課｜教材進度｜接下來｜⋯；整列可點進課程頁。
    for(const row of rows){const card=document.createElement('article');card.className='learning-course-card learning-course-row';card.dataset.courseId=row.courseId;card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','開啟課程：'+row.title);card.onclick=e=>{if(!e.target.closest('button'))openHub(row.courseId);};card.onkeydown=e=>{if(e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();openHub(row.courseId);}};
      const name=node('div','');name.className='lc-name';name.append(node('h2',row.title));
      const teachers=[...new Set(row.classes.map(c=>c.professor).filter(Boolean))].join('、'),codes=[...new Set(row.classes.map(c=>window.BlanktimePlannerCore.normalizeCourseCode(c.code)).filter(Boolean))].join('、');
      const who=[teachers||(row.classes.length?'':'自學'),codes].filter(Boolean).join('，');if(who){const sub=node('p',who);sub.className='lc-sub';name.append(sub);}
      const when=node('div','');when.className='lc-when';const slots=row.classes.filter(c=>c.start).map(c=>'週'+['日','一','二','三','四','五','六'][c.weekday]+' '+c.start+'–'+c.end);
      if(slots.length){const t=node('p','');t.className='lc-slots';slots.forEach((s,i)=>{if(i)t.append(document.createElement('br'));t.append(s);});when.append(t);const rooms=[...new Set(row.classes.map(c=>c.room).filter(Boolean))].join('、');if(rooms){const r=node('p',rooms);r.className='lc-sub';when.append(r);}}
      else{const none=node('p',row.classes.length?'已綁定固定課表':'沒有固定上課時間');none.className='lc-sub';when.append(none);}
      const prog=node('div','');prog.className='lc-progress';
      if(row.material){const count=node('p','已理解 ');count.className='lc-count';const strong=document.createElement('strong');strong.textContent=String(row.done);const total=node('span',' / '+row.total+' 觀念');total.className='lc-total';count.append(strong,total);const progress=document.createElement('progress');progress.max=row.total||1;progress.value=row.done;progress.setAttribute('aria-label',row.title+'理解進度');prog.append(count,progress);}
      else{const add=button('＋ 放入教材',e=>{e.stopPropagation();openHub(row.courseId);document.getElementById('hub-import-json')?.click();});add.className='bt-text-button lc-add';add.setAttribute('aria-label','放入教材：'+row.title);prog.append(add);}
      const next=node('div','');next.className='lc-next';
      if(row.at){const ev=schedule?window.BlanktimePlannerCore.courseDeadline(schedule,row.courseId).event:null,dot=node('span','');dot.className='lc-dot '+(ev&&['assignment','report'].includes(ev.type)?'is-task':'is-warn');dot.setAttribute('aria-hidden','true');
        const d=new Date(row.at),text=node('div',''),title=node('p',row.deadlineTitle),when2=node('p',(d.getMonth()+1)+'/'+d.getDate()+'，'+row.countdown);title.className='lc-next-title';when2.className='lc-sub'+(row.warning?' is-urgent':'');text.append(title,when2);next.append(dot,text);}
      else{const none=node('p','沒有排定的考試或作業');none.className='lc-sub';next.append(none);}
      const more=button('⋯',e=>{e.stopPropagation();const r=more.getBoundingClientRect();menu.show(row.courseId,r.left,r.bottom,more);});more.classList.add('learning-more-btn');more.setAttribute('aria-label','編輯課程：'+row.title);
      card.append(name,when,prog,next,more);host.append(card);
    }
  }
  const lastRead=id=>S.getItem('blanktime:learning:progress:'+id+':last');
  function openCourse(id){try{const pkg=D.library().courses[id];if(!pkg){openHub(id);return;}const target=C.next(pkg,D.progress(id),lastRead(id));if(!target)throw Error('這門課尚未提供觀念');D.openConcept(id,target.conceptId,{exact:true});}catch(e){toast(e.message);}}
  function openHub(id){
    const row=catalog().find(r=>r.courseId===id);if(!row){toast('課程已刪除或尚未同步');return;}if(hubId!==id){resetConceptSearch();window.BlanktimeCourseNotes?.leave();setHubTab('chapters');}if(row.material)D.select(id);hubId=id;view='hub';hubSignature=null;reader?.invalidate();hubPreview=null;
    $('learning-reader').hidden=true;$('learning-overview').hidden=true;$('learning-course-hub').hidden=false;
    window.BlanktimeFocus?.enter(id);renderHub();renderRecent();window.scrollTo({top:0,behavior:'auto'});
  }

  function chapterLabel(title,index){return /^(?:第\s*[0-9一二三四五六七八九十百]+\s*章|(?:ch|chapter)\s*\d+)/i.test(title.trim())?title:'第'+(index+1)+'章・'+title;}
  function resetConceptSearch(){const input=$('hub-concept-search'),results=$('hub-concept-results');input.value='';results.hidden=true;results.replaceChildren();delete results.dataset.signature;}
  function renderConceptSearch(pkg=D.library().courses[hubId],completed=D.progress(hubId)){
    const wrap=$('hub-concept-search-wrap'),input=$('hub-concept-search'),host=$('hub-concept-results'),meta=hubId?D.studyMeta(hubId):{};
    const courseNotes=Object.entries(meta.courseNotes||{}).filter(([,row])=>!row.deleted).map(([id,row])=>({...row,id}));
    const events=(window.BlanktimePlanner?.read().events||[]).filter(e=>hubId&&e.courseId===hubId&&['exam','assignment','report'].includes(e.type));
    wrap.hidden=!(pkg||courseNotes.length||events.length);
    if(wrap.hidden||!input.value.trim()){host.hidden=true;host.replaceChildren();delete host.dataset.signature;return;}
    const query=input.value.trim(),results=C.searchCourseWorkspace({pkg,query,completed,notes:meta.notes,courseNotes,events,chapterFolders:meta.chapterFolders,folders:meta.folders}),signature=JSON.stringify([hubId,query,results]);host.hidden=false;if(host.dataset.signature===signature)return;host.dataset.signature=signature;host.replaceChildren();
    host.append(node('p',results.length?'找到 '+results.length+' 個符合結果':'找不到符合「'+query+'」的內容'));
    if(!results.length){host.append(button('清除搜尋',()=>{resetConceptSearch();input.focus();}));return;}
    const courseId=hubId;
    const open={concept:r=>openConcept(courseId,r.conceptId),chapter:r=>{if(r.conceptId)openConcept(courseId,r.conceptId);},note:r=>{openCourseNotes(courseId);window.BlanktimeCourseNotes?.open?.(r.noteId);},event:r=>window.BlanktimePlanner.showEventDetails(r.eventId)};
    for(const result of results){const item=button('',()=>open[result.kind](result));item.className='hub-search-result is-'+result.kind;item.dataset.kind=result.kind;
      const meta=node('span','');meta.className='hub-search-meta';const badge=node('span',result.badge);badge.className='hub-search-badge';meta.append(badge);
      if(result.kind==='concept'){item.dataset.conceptId=result.conceptId;meta.append(node('span',result.completed?'✓ 已理解':'未理解'),node('span',chapterLabel(result.chapterTitle,result.chapterIndex)));item.append(meta,node('strong','第'+(result.conceptIndex+1)+'課・'+result.title));}
      else{if(result.kind==='chapter')item.dataset.chapterId=result.chapterId;if(result.kind==='note')item.dataset.noteId=result.noteId;if(result.kind==='event')item.dataset.eventId=result.eventId;if(result.subtitle)meta.append(node('span',result.subtitle));item.append(meta,node('strong',result.kind==='chapter'?chapterLabel(result.title,result.chapterIndex):result.title));}
      const snippet=node('span',result.snippet);snippet.className='hub-search-snippet';item.append(snippet);host.append(item);
    }
  }
  $('hub-concept-search').oninput=()=>renderConceptSearch();
  function renderHub(){
    const entry=catalog().find(r=>r.courseId===hubId);if(!entry){home();return;}const pkg=entry.material;const P=window.BlanktimePlannerCore,planner=window.BlanktimePlanner;if(!planner)return;
    const state=planner.read(),done=D.progress(hubId),mastery=JSON.parse(S.getItem('blanktime:mastery:'+hubId)||'{}'),row=C.catalogSummary(entry,done,mastery,state),head=$('learning-hub-header');renderConceptSearch(pkg,done);const meta=D.studyMeta(hubId),last=lastRead(hubId),now=Date.now();
    const due=pkg?C.dueReviews(pkg,done,mastery,meta,now,{examDaysLeft:C.examDaysRemaining(state,hubId,now)}).length:0;
    window.BlanktimeCourseNotes?.refresh(hubId,pkg,meta);const {courseNotes,...chapterMeta}=meta;const signature=JSON.stringify([S.owner,hubId,entry,done,last,mastery,state,chapterMeta,due]);if(hubSignature===signature)return;hubSignature=signature;head.replaceChildren();
    const info=node('div','');info.className='hub-header-info';const title=node('h1',row.title);title.dataset.courseId=hubId;const back=button('← 我的課程',home);back.className='hub-notes-return';info.append(title,back);
    if(pkg&&pkg.title!==row.title)info.append(node('p','教材：'+pkg.title));
    const parts=[...new Set(row.classes.map(cls=>[P.normalizeCourseCode(cls.code),cls.professor].filter(Boolean).join('，')).filter(Boolean))],times=[...new Set(row.classes.filter(c=>c.start).map(c=>'週'+['日','一','二','三','四','五','六'][c.weekday]+' '+c.start+'–'+c.end+(c.room?' '+c.room:'')))];
    if(parts.length||times.length)info.append(node('p',[parts.join('／'),times.join('、')].filter(Boolean).join('，')));
    info.append(node('p',pkg?'已理解 '+row.done+' / '+row.total+' 觀念':'尚未放入教材，可先安排考試與作業'));
    const bar=document.createElement('progress');bar.max=row.total||1;bar.value=row.done;bar.setAttribute('aria-label',row.title+'理解進度');if(pkg)info.append(bar);
    const actions=node('div','');actions.className='hub-header-actions dialog-actions';const read=button(pkg?(done.length||last?'接續':'開始')+'閱讀教材':'放入這門課的教材',()=>pkg?openCourse(hubId):importMaterial(hubId));read.className='bt-primary';
    const more=button('⋯',()=>{const r=more.getBoundingClientRect();menu.show(hubId,r.left,r.bottom,more);});more.classList.add('learning-more-btn');more.setAttribute('aria-label','編輯課程：'+row.title);actions.append(read);
    if(pkg){
      const wrong=Object.values(meta.mistakes||{}).filter(x=>x.active).length;
      const exam=button(wrong?'模擬考（'+wrong+' 錯題）':'模擬考與錯題本',()=>BlanktimeStudySession.openExam(hubId));
      exam.id='hub-mock-exam';
      const cheat=button('重點速查表',()=>BlanktimeStudySession.openCheat(hubId));cheat.id='hub-cheat-sheet';
      actions.append(exam,button('3 分鐘快刷 5 題',()=>BlanktimeStudySession.openExam(hubId,'quick5')),cheat);
      if(due){
        const review=button('今日有 '+due+' 題待複習',()=>BlanktimeStudySession.openExam(hubId,'due'));
        review.id='hub-due-review';review.className='hub-due-review-btn';actions.append(review);
      }
    }
    actions.append(more);head.append(info,actions);
    const events=$('hub-events');events.replaceChildren();
    const related=state.events.filter(e=>e.courseId===hubId&&['exam','assignment','report'].includes(e.type)).sort((a,b)=>Date.parse(P.eventDeadline(a))-Date.parse(P.eventDeadline(b)));
    for(const event of related){const card=planner.eventCard(event);card.prepend(node('p',event.date+' '+(event.start?event.start+'–'+event.end:'')+'，'+planner.deadlineLabel(P.eventDeadline(event))));events.append(card);}
    if(!related.length)events.append(node('p','尚未新增考試或作業；可在上方新增日期與範圍。'));
    window.BlanktimeChapterFolders.render(hubId,pkg,row.chapters,(chapter,i)=>{
      const lesson=pkg.lessons[i],section=node('section','');section.className='hub-chapter';
      const chapterHead=node('div','');chapterHead.className='hub-chapter-heading';chapterHead.append(button(chapterLabel(chapter.title,i),()=>openConcept(hubId,(lesson.concepts.find(c=>!done.includes(c.id))||lesson.concepts[0]).id)));section.append(chapterHead,node('p','已完成 '+chapter.done+' / '+chapter.total+'，'+(chapter.total?Math.round(chapter.done/chapter.total*100):0)+'%'));
      const bar=document.createElement('progress');bar.max=chapter.total||1;bar.value=chapter.done;bar.setAttribute('aria-label',chapter.title+'理解進度');section.append(bar,node("p",C.computeChapterMastery(lesson,meta).nextHint));
      const label=node('label','熟悉度 '),select=document.createElement('select');select.setAttribute('aria-label',chapter.title+'熟悉度');
      for(const value of ['', 'A+','A','B','C','F']){const o=node('option',value||'未評估');o.value=value;select.append(o);}select.value=chapter.mastery==='未評估'?'':chapter.mastery;
      select.onchange=()=>{try{const current=JSON.parse(S.getItem('blanktime:mastery:'+hubId)||'{}');S.setItem('blanktime:mastery:'+hubId,JSON.stringify({...current,[chapter.id]:select.value}));window.dispatchEvent(new Event('blanktime:study'));}catch(e){toast(e.message);}};label.append(select);chapterHead.append(label);
      const actions=node('div','');actions.className='hub-chapter-actions';const remove=button('刪除章節',()=>removeChapter(hubId,chapter.id));remove.className='chapter-delete';remove.setAttribute('aria-label','刪除章節：'+chapter.title);actions.append(button('🎯 整章題目複習',()=>copyChapterReview(hubId,chapterLabel(chapter.title,i),[chapter.id])),button('改名',()=>rename(hubId,chapter.id,chapter.title)),remove);section.append(actions);return section;
    });
    if(!pkg){
      $('hub-chapters').replaceChildren(node('p','尚未放入教材，整理後可在這裡逐章學習。'));
      $('hub-scheduled').replaceChildren();$('hub-plan').replaceChildren(node('p','放入教材後，即可依上方考試／作業日期自動排出每天要看到第幾課。'));$('hub-plan-apply').hidden=true;hubPreview=null;return;
    }
    const scheduled=$('hub-scheduled');scheduled.replaceChildren();for(const event of state.events.filter(e=>e.courseId===hubId&&e.type==='study').sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)))scheduled.append(planner.eventCard(event));if(!scheduled.children.length)scheduled.append(node('p','這門課尚無已排入的讀書時段。'));
    // Keep date labels outside the interactive card, and preserve concept links on study cards.
    for(const card of scheduled.children){const event=state.events.find(e=>e.id===card.dataset.eventId);if(event)card.prepend(node('p',event.date+' '+event.start+'–'+event.end));}
    const preview=$('hub-plan');preview.replaceChildren();$('hub-plan-apply').hidden=true;hubPreview=null;
    if(!row.at){preview.append(node('p','請先在「考試與作業」新增日期，或在課程詳細資訊設定複習期限。'));return;}
    try{
      const now=Date.now(),from=P.dateKey(new Date(now)),deadlineDay=P.dateKey(new Date(row.at)),days=Math.min(14,Math.max(1,Math.floor((P.day(deadlineDay)-P.day(from))/86400000)+1));
      const tasks=C.courseTasks(pkg,done,mastery,state),plan=P.createPlan(state,tasks,from,days,now,hubId);
      hubPreview={courseId:hubId,plan,base:JSON.stringify(state),owner:S.owner};preview.append(node('p',row.deadlineTitle+'，'+new Date(row.at).toLocaleString('zh-TW')+'，'+row.countdown));
      for(const event of plan.events){const p=node('p',event.date+' '+event.start+'–'+event.end+' '+event.title);if(event.type==='study')p.className='hub-study-suggestion';preview.append(p);}
      for(const pending of plan.pending){const p=node('p','待安排：'+pending.title+'，尚需 '+pending.minutes+' 分鐘。'+pending.reason);p.className='planner-warning';preview.append(p);}for(const warning of plan.warnings)preview.append(node('p',warning));
      if(plan.reservedFlex?.length)preview.append(node('p','已保留空白彈性時間（不建立卡片）：'+plan.reservedFlex.map(f=>f.date.slice(5)+' '+f.start+'–'+f.end).join('、'),'plan-flex-note'));
      if(deadlineDay>P.addDays(from,13))preview.append(node('p','此預覽只計算未來14天，較晚的課次需分批接續規劃。'));
      if(!tasks.length)preview.append(node('p','全部觀念已理解，目前沒有待安排的學習任務。'));
      $('hub-plan-apply').hidden=!plan.events.some(e=>e.type==='study');
    }catch(e){preview.append(node('p','無法產生建議：'+e.message));}
  }
  $('hub-home').onclick=home;$('hub-add').onclick=()=>importMaterial(hubId);
  $('hub-import-json').onclick=()=>importMaterial(hubId);$('hub-copy-prompt').onclick=async()=>{try{window.BlanktimeMaterialWizard?.useCourse(hubId);const ok=await $('copy-prompt').onclick();toast(ok?'專屬指令已複製，貼到你使用的 AI 對話即可。':'剪貼簿受限，請至「加入教材 → 預覽指令與格式參考」手動複製。');}catch{toast('無法複製，請至「加入教材 → 預覽指令與格式參考」手動複製。');}};
  $('hub-recent-toggle').onclick=()=>{const b=$('hub-recent-toggle'),open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));$('hub-recent').classList.toggle('is-open',open);};
  $('hub-new-event').onclick=()=>window.BlanktimePlanner.editCourseEvent(hubId);
  $('hub-plan-apply').onclick=()=>{const snapshot=hubPreview;if(!snapshot)return;try{const P=window.BlanktimePlanner,now=Date.now();if(snapshot.owner!==S.owner||snapshot.courseId!==hubId||snapshot.base!==JSON.stringify(P.read()))throw Error('行程或帳號已改變，請先重新查看建議。');if(snapshot.plan.events.some(e=>e.type==='study'&&(window.BlanktimePlannerCore.day(e.date).getTime()+window.BlanktimePlannerCore.minutes(e.start)*60000)<now))throw Error('建議時段已開始，請重新查看課程。');P.replace(window.BlanktimePlannerCore.applyCoursePlan(P.read(),snapshot.plan,hubId,now,()=>crypto.randomUUID()));$('hub-plan').prepend(node('p','已套用到行事曆；其他課程、已開始時段與手動紀錄保留。'));$('hub-plan-apply').hidden=true;toast('本科建議排程已加入行事曆。');}catch(e){toast(e.message);hubSignature=null;renderHub();}};
  function importMaterial(targetId='',options={}){if(typeof targetId!=='string')targetId='';window.BlanktimeMaterialWizard?.setMode(options?.mode==='ai'?'ai':'import');const select=$('material-target');select.replaceChildren(new Option('獨立教材（不指定課程）',''));for(const row of catalog())select.add(new Option(row.title,row.courseId));select.value=targetId;const mode=$('material-import-mode');mode.value=D.library().courses[targetId]?'merge':'replace';mode.dataset.userChosen='false';select.dispatchEvent(new Event('change'));const e=$('material-import-dialog');if(!e.open)e.showModal();}
  async function removeChapter(courseId,chapterId){
    const pkg=D.library().courses[courseId],chapter=pkg?.lessons.find(l=>l.id===chapterId);if(!chapter){toast('章節已刪除或尚未同步');return;}
    const owner=S.owner,baseline=JSON.parse(JSON.stringify(pkg)),last=pkg.lessons.length===1;
    const message=last?'這是這門課最後一個章節；刪除後會將整份教材移至 30 天垃圾桶（固定課表與考試作業仍保留），可在設定中還原。':'刪除「'+chapter.title+'」？此章教材與理解紀錄會移除，並清理先備參照及尚未開始的自動讀書時段；已完成、已開始與手動紀錄會保留。單一章節無法個別還原，建議先備份。';
    if(!await BlanktimeDialogs.ask(message,{accept:last?'移至垃圾桶':'刪除章節',danger:true}))return;
    try{if(S.owner!==owner||!window.BlanktimeValue.equal(D.library().courses[courseId],baseline))throw Error('帳號或教材已更新，請重新確認要刪除的章節');
      D.deleteChapter(courseId,chapterId);if(catalog().some(r=>r.courseId===courseId))openHub(courseId);else home();toast(last?'教材已移至 30 天垃圾桶，可在設定中還原。':'章節已刪除，先備、進度與未開始排程已更新。');
    }catch(e){toast(e.message);}
  }
  async function removeCourse(id){const pkg=D.library().courses[id],name=catalog().find(r=>r.courseId===id)?.title||pkg?.title;if(!pkg){toast('此課程尚無教材可移入垃圾桶；固定課程請至行事曆管理。');return;}if(!await BlanktimeDialogs.ask('將「'+name+'」移至垃圾桶？保留 30 天，理解進度與熟悉度會保留。',{accept:'移至垃圾桶',danger:true}))return;try{const active=D.activeId()===id;D.lifecycle(id,'trash');if(active)home();toast('已移至 30 天垃圾桶，可在設定中還原。');refresh();}catch(e){toast(e.message);}}
  function details(id){
    const pkg=D.library().courses[id]||{title:catalog().find(r=>r.courseId===id)?.title,revision:null,warnings:[]};if(!pkg.title)return;
    const info=overview().find(c=>c.courseId===id),host=$('material-course-body');host.replaceChildren();$('material-course-status').textContent='';
    host.append(node('h3',info.title),node('p',pkg.lessons?info.chapters.length+' 章，已理解 '+info.done+' / '+info.total+' 觀念':'尚未放入教材'));const actions=node('div','');actions.className='dialog-actions';
    const label=node('label','考試／複習期限'),input=document.createElement('input');label.className='material-deadline';input.type='datetime-local';input.setAttribute('aria-label','考試／複習期限');if(info.at){const d=new Date(info.at);input.value=window.BlanktimePlannerCore.dateKey(d)+'T'+window.BlanktimePlannerCore.time(d.getHours()*60+d.getMinutes());}label.append(input);host.append(label);
    actions.append(button('儲存期限',()=>{try{window.BlanktimePlanner.setDeadline(id,input.value?new Date(input.value).toISOString():null);$('material-course-status').textContent='期限已儲存，行事曆與讀書計畫已更新。';refresh();}catch(e){$('material-course-status').textContent=e.message;}}));
    for(const c of info.chapters){const row=document.createElement('section');row.className='material-chapter';row.append(node('h3',c.title),node('p','已理解 '+c.done+' / '+c.total+' 觀念，熟悉度 '+c.mastery));const bar=document.createElement('progress');bar.max=c.total||1;bar.value=c.done;bar.setAttribute('aria-label',c.title+'理解進度');row.append(bar);host.append(row);}
    for(const cls of info.classes)host.append(node('p',[window.BlanktimePlannerCore.normalizeCourseCode(cls.code),cls.professor,cls.room,cls.start?'週'+['日','一','二','三','四','五','六'][cls.weekday]+' '+cls.start+'–'+cls.end:''].filter(Boolean).join('，')||'已綁定固定課表'));
    const warnings=document.createElement('section');warnings.append(node('h3','教材待核對'));for(const w of pkg.warnings||[]){const e=node('p',w);e.className='material-warning';warnings.append(e);}if(!pkg.warnings?.length)warnings.append(node('p','教材包未列出待核對警告。'));host.append(warnings);
    actions.append(button('進入學習',()=>{$('material-course-dialog').close();openCourse(id);}),button('重設本課學習進度',async()=>{
      if(!await BlanktimeDialogs.ask('重設「'+info.title+'」全部理解進度與上次閱讀位置？教材與熟悉度會保留。',{accept:'重設進度',danger:true}))return;
      try{D.resetStudyProgress(id);window.dispatchEvent(new Event('blanktime:study'));refresh();details(id);$('material-course-status').textContent='本課理解進度已重設。';}catch(e){$('material-course-status').textContent=e.message;}
    }));
    host.append(actions);if(!D.library().courses[id])for(const b of actions.querySelectorAll('button'))if(b.textContent==='重設本課學習進度')b.disabled=true;
    if(!$('material-course-dialog').open)$('material-course-dialog').showModal();
  }
  $('material-import-close').onclick=()=>$('material-import-dialog').close();$('material-course-close').onclick=()=>$('material-course-dialog').close();
  function setHubTab(tab){
    const notes=tab==='notes',hub=$('learning-course-hub');
    const enteringNotes=notes&&hub.dataset.hubTab!=='notes';
    hub.dataset.hubTab=tab;
    if(!notes)window.BlanktimeCourseNotes?.exitFocus();
    $('hub-chapter-panel').hidden=notes;$('hub-note-panel').hidden=!notes;
    $('hub-events-panel').hidden=notes;$('hub-planning-panel').hidden=notes;
    for(const button of document.querySelectorAll('[data-hub-tab]')){
      const current=button.dataset.hubTab===tab;button.setAttribute('aria-selected',String(current));button.tabIndex=current?0:-1;
    }
    if(notes&&hubId)window.BlanktimeCourseNotes?.show(enteringNotes);
  }
  for(const b of document.querySelectorAll('[data-hub-tab]')){
    b.onclick=()=>setHubTab(b.dataset.hubTab);
    b.onkeydown=event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      event.preventDefault();
      const tab=event.key==='Home'?'chapters':event.key==='End'?'notes':b.dataset.hubTab==='chapters'?'notes':'chapters';
      setHubTab(tab);$('hub-tab-'+tab).focus();
    };
  }
  function openCourseNotes(id){
    openHub(id);
    if(view==='hub'&&hubId===id)setHubTab('notes');
  }
  const reviewCopyDialog=$('chapter-review-copy-dialog');
  $('chapter-review-copy-close').onclick=()=>reviewCopyDialog.close();
  reviewCopyDialog.addEventListener('close',()=>{$('chapter-review-copy-text').value='';});
  async function copyChapterReview(id,scopeTitle,chapterIds,folder=false){
    const row=catalog().find(row=>row.courseId===id);
    const ids=new Set(chapterIds);
    const lessons=row?.material?.lessons.filter(lesson=>ids.has(lesson.id));
    if(!lessons?.length)return;
    const owner=S.owner;
    const prompt=window.BlanktimeStudyTools.chapterReviewPrompt({
      courseTitle:row.title,scopeTitle,lessons,completed:D.progress(id),
      studyMeta:D.studyMeta(id),mastery:JSON.parse(S.getItem('blanktime:mastery:'+id)||'{}')
    });
    try{
      await navigator.clipboard.writeText(prompt);
      if(S.owner===owner)toast('已複製「'+scopeTitle+'」'+(folder?'整資料夾':'整章')+'複習指令，貼到 AI 對話即可開始以題帶觀念！');
    }catch{
      if(S.owner!==owner||hubId!==id||view!=='hub')return;
      const field=$('chapter-review-copy-text');field.value=prompt;
      if(!reviewCopyDialog.open)reviewCopyDialog.showModal();
      field.select();
    }
  }
  let renameTarget=null;
  function rename(id,chapterId=null,oldTitle=''){
    const row=catalog().find(x=>x.courseId===id);if(!row)return;
    renameTarget={id,chapterId,owner:S.owner};
    $('rename-title').textContent=chapterId?'重新命名章節':'重新命名課程';
    $('rename-error').textContent='';
    const input=$('rename-form').elements.title;input.value=chapterId?oldTitle:row.title;
    $('rename-dialog').showModal();input.select();
  }
  $('rename-close').onclick=()=>$('rename-dialog').close();
  $('rename-form').onsubmit=event=>{
    event.preventDefault();
    try{
      const {id,chapterId,owner}=renameTarget;
      if(owner!==S.owner)throw Error('帳號已切換，請重新開啟。');
      const title=event.currentTarget.elements.title.value;
      if(chapterId)D.renameChapter(id,chapterId,title);else D.renameCourse(id,title);
      $('rename-dialog').close();toast('已更新名稱。');
    }catch(error){$('rename-error').textContent=error.message;}
  };
  window.BlanktimeLearningUI=Object.freeze({visibleCourseId:()=>view==='hub'?hubId:view==='reader'?reader?.courseId||null:null,promptCourseId:()=>view==='hub'?hubId:reader?.courseId||D.activeId(),touchRecentCourse,catalog,overview,home,openHub,openCourseNotes,openConcept,openCourse,copyChapterReview,importMaterial,details,removeCourse,removeChapter,backup:()=>window.BlanktimeSettings.open('backup'),toast,refresh});
  const menu=window.BlanktimeCourseMenu.bind(document.querySelector('[data-panel="materials"]'),target=>{const card=target.closest('[data-course-id]');if(card)return {id:card.dataset.courseId,element:card};if(target.closest('#concept-nav')&&reader?.courseId)return {id:reader.courseId,element:$('learning-course-title')};return null;},id=>[['進入學習',()=>openCourse(id)],['課程詳細資訊',()=>details(id)],['重新命名課程',()=>rename(id)],['加入／更新教材',()=>importMaterial(id)],['完整備份',()=>window.BlanktimeSettings.open('backup')],['刪除課程',()=>removeCourse(id)]]);
  function newCourse(){const dialog=$('study-course-dialog');$('study-course-form').reset();$('study-course-error').textContent='';dialog.showModal();}
  $('study-course-close').onclick=()=>$('study-course-dialog').close();$('learning-new-course-head').onclick=newCourse;
  $('study-course-form').onsubmit=e=>{e.preventDefault();try{const f=e.currentTarget.elements;const ok=window.BlanktimePlanner.mutate(state=>{state.studyCourses||=[];state.studyCourses.push({id:'study:'+crypto.randomUUID(),title:f.title.value.trim(),code:window.BlanktimePlannerCore.normalizeCourseCode(f.code.value),professor:f.professor.value.trim(),room:f.room.value.trim(),updatedAt:Date.now()});});if(ok!==false){$('study-course-dialog').close();refresh();}else $('study-course-error').textContent='未儲存，請檢查課程資料或本機儲存空間。';}catch(err){$('study-course-error').textContent=err.message;}};
  $('course-search').oninput=renderOverview;$('course-sort').onchange=renderOverview;
  $('learning-add').onclick=importMaterial;$('learning-home').onclick=home;$('learning-overview-menu').onclick=()=>{const b=$('learning-overview-menu'),open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));$('overview-recent').classList.toggle('is-open',open);};$('learning-back').onclick=()=>openHub(reader?.courseId||hubId);$('learning-all-courses').onclick=home;$('learning-course-menu').onclick=()=>{const b=$('learning-course-menu'),r=b.getBoundingClientRect();menu.show(reader.courseId,r.left,r.bottom,b);};
  window.addEventListener('blanktime:page',()=>{menu.close();window.BlanktimeCourseNotes?.flush();});
  renderOverview();if(new URLSearchParams(location.search).get('learn')==='import'){document.querySelector('[data-page=materials]').click();importMaterial();}
  window.addEventListener('blanktime:store-change' ,e=>{if(e.detail.key.startsWith('blanktime:study-meta:')){if(view==='hub')renderHub();else reader?.syncProgress();return;}if(/^(blanktime:library:|blanktime:planner:|blanktime:learning:|blanktime:mastery:)/.test(e.detail.key))refresh();});
  window.addEventListener('blanktime:library-refresh',refresh);window.addEventListener('blanktime:planner-updated',refresh);window.addEventListener('blanktime:study',refresh);
})();
