(() => {
  'use strict';
  const D=BlanktimeData,C=BlanktimeLearningCore,S=BlanktimeStore;
  const $=id=>document.getElementById(id);
  const exam=$('mock-exam-dialog'),examBody=$('mock-exam-body'),cheat=$('cheat-sheet-dialog'),cheatBody=$('cheat-sheet-body');
  const modeLabels={neighbors:'鄰近 2～3 章聚焦模擬考',mistakes:'錯題本特訓',due:'今日待複習模擬考',bookmarks:'★ 收藏重點模擬考',folder:'📂 指定資料夾模擬考'};
  const mastery=id=>JSON.parse(S.getItem('blanktime:mastery:'+id)||'{}');
  const node=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
  const rich=(tag,text)=>BlanktimeStudyTools.inline(node(tag),text);
  function button(label,handler){const b=node('button',label);b.type='button';b.onclick=handler;return b;}
  function actions(...buttons){const row=node('div');row.className='dialog-actions';row.append(...buttons);return row;}
  function label(text,input){const l=node('label',text+' ');l.append(input);return l;}
  function select(rows){const input=node('select');for(const [value,text] of rows)input.add(new Option(text,value));return input;}
  function labelOption(i){return i>=0?String.fromCharCode(65+i):'未作答';}
  function readConcept(dialog,id,conceptId){dialog.close();BlanktimeData.openConcept(id,conceptId,{exact:true});}
  let mathQueue=Promise.resolve();
  const versions=new WeakMap();
  function paint(host,nodes){
    window.MathJax?.typesetClear?.([host]);host.replaceChildren(...nodes);
    const version=(versions.get(host)||0)+1;versions.set(host,version);
    if(!BlanktimeStudyTools.hasMath(host.textContent))return;
    mathQueue=mathQueue.catch(()=>{}).then(async()=>{
      await ensureLocalMathJax();
      if(versions.get(host)===version&&host.closest('dialog')?.open)await MathJax.typesetPromise([host]);
    }).catch(()=>{if(versions.get(host)===version)host.append(node('p','公式暫以原始算式顯示。'));});
  }
  let session=null;
  function reviewWindow(id,now=Date.now()){
    return {now,examDaysLeft:C.examDaysRemaining(window.BlanktimePlanner.read(),id,now)};
  }
  function openExam(id,scope='neighbors',{folderId=null}={}){
    const pkg=D.library().courses[id];if(!pkg)return;
    clearPaused();closeRevisitPrompt();
    session={id,owner:S.owner,pkg,scope,folderId};
    if(!exam.open)exam.showModal();
    if(scope==='quick5'){
      const result=C.buildMockExam(pkg,{scope,completed:D.progress(id),mastery:mastery(id),meta:D.studyMeta(id),...reviewWindow(id)});
      if(result.questions.length)startQuestions(result.questions);else paint(examBody,[node('p',result.message)]);
      return;
    }
    setup();
  }
  function setup(){
    const {id,pkg,scope}=session,meta=D.studyMeta(id),completed=D.progress(id),grades=mastery(id);
    const rows=pkg.lessons.flatMap(l=>l.concepts),seen=new Set([...completed,...Object.keys(meta.visited||{})]),wrong=rows.filter(c=>meta.mistakes?.[c.id]?.active);
    const {now,examDaysLeft}=reviewWindow(id);
    const due=C.dueReviews(pkg,completed,grades,meta,now,{examDaysLeft}).length,stars=rows.filter(c=>meta.bookmarks?.[c.id]?.starred).length;
    const mode=select(Object.entries(modeLabels)),anchor=select([['','最近閱讀的章節'],...pkg.lessons.map(l=>[l.id,l.title])]),count=select([['5','5 題'],['10','10 題'],['15','15 題'],['all','全部']]);
    mode.value=Object.hasOwn(modeLabels,scope)?scope:'neighbors';count.value='10';
    const folder=select([...C.activeFolders(meta).map(row=>[row.id,row.name]),['__unassigned__','未分類']]);
    folder.value=session.folderId||folder.value;
    const anchorLabel=label('基準章節',anchor),folderLabel=label('資料夾',folder);
    mode.onchange=()=>{anchorLabel.hidden=mode.value!=='neighbors';folderLabel.hidden=mode.value!=='folder';};
    mode.onchange();
    const message=node('p');message.setAttribute('role','status');
    const start=button('開始模擬考',()=>{
      const result=C.buildMockExam(pkg,{scope:mode.value,anchorChapterId:anchor.value,folderId:folder.value,completed:D.progress(id),mastery:mastery(id),meta:D.studyMeta(id),count:count.value,...reviewWindow(id)});
      if(!result.questions.length){message.textContent=result.message;return;}
      startQuestions(result.questions);
    });
    const details=node('details');details.append(node('summary','查看錯題本清單'));
    if(!wrong.length)details.append(node('p','目前沒有錯題。'));
    for(const c of wrong){
      const card=node('section');card.className='study-tool-card';
      card.append(rich('h3',c.title),node('p','畢業進度 '+Math.min(1,meta.mistakes[c.id].recoveryStreak||0)+'/2'),actions(
        button('前往原觀念 →',()=>readConcept(exam,id,c.id)),
        button('手動移出',async()=>{
          if(!await BlanktimeDialogs.ask('將這道題移出錯題本？',{accept:'移出'}))return;
          if(session?.id!==id||session.owner!==S.owner)return;
          D.updateStudyMeta(id,m=>m.mistakes?.[c.id]?({...m,mistakes:{...m.mistakes,[c.id]:{...m.mistakes[c.id],active:false,updatedAt:Date.now()}}}):m);setup();
        })));
      details.append(card);
    }
    paint(examBody,[node('p','已看過 '+rows.filter(c=>seen.has(c.id)).length+' / '+rows.length+' 課 · 錯題本 '+wrong.length+' 題（連對 2 次移出） · 今日待複習 '+due+' 題 · ★ 收藏 '+stars+' 題'),actions(label('模式',mode),anchorLabel,folderLabel,label('題數',count),start),message,details]);
  }
  function startQuestions(questions){Object.assign(session,{questions,index:0,choices:{},drafts:{},submitted:false});question();}
  function question(){
    const {questions,index,choices,drafts}=session,q=questions[index],quiz=q.concept.quiz;
    const jump=actions();jump.classList.add('mock-jump');
    const jumpButton=(i)=>{
      const b=button(String(i+1),()=>{session.index=i;question();});
      b.setAttribute('aria-current',String(i===index));
      const sync=()=>{b.dataset.answered=String(choices[i]!==undefined);b.setAttribute('aria-label','第 '+(i+1)+' 題，'+(choices[i]===undefined?'未作答':'已作答'));};
      sync();return {b,sync};
    };
    const nav=questions.map((_,i)=>jumpButton(i));jump.append(...nav.map(x=>x.b));
    const fieldset=node('fieldset');fieldset.append(rich('legend',quiz.prompt));
    if(quiz.diagram)fieldset.append(LectureFigures.figure(quiz.diagram));
    for(const [i,original] of q.optionOrder.entries()){
      const input=node('input');input.type='radio';input.name='mock-answer';input.value=String(i);input.checked=choices[index]===i;
      input.onchange=()=>{choices[index]=i;nav[index].sync();};
      const option=node('label');option.className='mock-option';option.append(input,rich('span',labelOption(i)+'. '+quiz.options[original]));fieldset.append(option);
    }
    const draft=node('textarea');draft.rows=2;draft.maxLength=4000;draft.value=drafts[index]||'';draft.oninput=()=>{drafts[index]=draft.value;};
    const prev=button('上一題',()=>{session.index--;question();}),next=button('下一題',()=>{session.index++;question();});
    prev.disabled=index===0;next.disabled=index+1===questions.length;
    const controls=actions(prev,next,button('提交考卷',submit));controls.classList.add('mock-sticky-actions');
    const reason=q.reviewReason?node('p',q.reviewReason):null;if(reason)reason.className='mock-review-reason';
    paint(examBody,[node('h3','第 '+(index+1)+' / '+questions.length+' 題'),jump,rich('p',q.chapterTitle),...(reason?[reason]:[]),fieldset,label('一句話推導（選填）',draft),controls]);
    exam.scrollTop=0;
  }
  async function submit(){
    const current=session,{id,owner,pkg,questions,choices}=current;
    if(current.submitted)return;
    if(Object.keys(choices).length<questions.length&&!await BlanktimeDialogs.ask('有未作答的題目，交卷後會以答錯計。要提交嗎？',{accept:'提交考卷'}))return;
    if(current!==session||current.submitted||owner!==S.owner||!exam.open)return;
    const live=D.library().courses[id];
    if(!BlanktimeValue.equal(live,pkg)){exam.close();BlanktimeLearningUI.toast('教材已更新，請重新開考。');return;}
    current.submitted=true;
    const correct=questions.map((q,i)=>q.optionOrder[choices[i]]===q.concept.quiz.answer);
    const result=C.applyMockExamResults(pkg,D.studyMeta(id),mastery(id),questions.map((q,i)=>({conceptId:q.conceptId,correct:correct[i]})));
    try{
      S.batch([[BlanktimeStudyMeta.key(id),JSON.stringify(result.meta)],['blanktime:mastery:'+id,JSON.stringify(result.mastery)]]);
      BlanktimeLearningUI.touchRecentCourse(id);results(correct,result);
    }catch(error){current.submitted=false;BlanktimeLearningUI.toast(error.message);return;}
    const wrong=questions.filter((_,i)=>!correct[i]);
    // Wait for the submit click to finish bubbling so backdrop handlers do not close the new prompt.
    if(wrong.length)setTimeout(()=>askRevisit(current,wrong),0);
  }
  // After a review with mistakes, offer to reread the concept first; a stale answer is ignored.
  let revisitPrompt=null,pausedReview=null;
  async function askRevisit(current,wrong){
    if(current!==session||!exam.open||current.owner!==S.owner)return;
    const names=[...new Set(wrong.map(q=>q.concept.title))],listed=names.slice(0,3).join('、')+(names.length>3?' 等 '+names.length+' 題':'');
    const answer=BlanktimeDialogs.ask('錯題觀念：'+listed+'。可先回看公式與筆記，看完再一鍵回到這輪複習檢討；也可先留在檢討頁。',{title:'有 '+wrong.length+' 題答錯，要先回看對應觀念嗎？',accept:'立即回看觀念',cancel:'先不要'});
    const dialog=[...document.querySelectorAll('dialog.bt-confirm[open]')].pop()||null;revisitPrompt=dialog;
    const yes=await answer;if(revisitPrompt===dialog)revisitPrompt=null;
    if(!yes||current!==session||!exam.open||current.owner!==S.owner)return;
    revisit(wrong[0].conceptId);
  }
  function closeRevisitPrompt(){const dialog=revisitPrompt;revisitPrompt=null;if(dialog?.open)dialog.close();}
  exam.addEventListener('close',closeRevisitPrompt);
  const returnBar=$('mock-return-bar');
  function clearPaused(){pausedReview=null;returnBar.hidden=true;}
  function revisit(conceptId){
    const current=session;if(!current?.review)return;
    pausedReview={owner:S.owner,id:current.id,session:{...current},correct:current.review.correct,result:current.review.result,scrollTop:exam.scrollTop};
    const score=current.review.correct.filter(Boolean).length+' / '+current.questions.length;
    exam.close();BlanktimeData.openConcept(current.id,conceptId,{exact:true});
    $('mock-return-text').textContent='正在複習檢討中（得分 '+score+'）';returnBar.hidden=false;
  }
  function resumeReview(){
    const paused=pausedReview;clearPaused();
    if(!paused||paused.owner!==S.owner||!D.library().courses[paused.id])return;
    session=paused.session;if(!exam.open)exam.showModal();results(paused.correct,paused.result);
    exam.scrollTop=paused.scrollTop;requestAnimationFrame(()=>{if(session===paused.session)exam.scrollTop=paused.scrollTop;});
  }
  $('mock-return-resume').onclick=resumeReview;$('mock-return-end').onclick=clearPaused;
  window.addEventListener('blanktime:store-change',()=>{if(pausedReview&&(pausedReview.owner!==S.owner||!D.library().courses[pausedReview.id]))clearPaused();});
  function reshuffle(order){
    const out=[...order];
    for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
    return out;
  }
  function results(correct,result){
    const {id,questions,choices,drafts}=session;session.review={correct,result};
    const {examDaysLeft}=reviewWindow(id);
    const nodes=[node('h3','得分 '+correct.filter(Boolean).length+' / '+questions.length+' · 錯題畢業 '+result.graduated+' 題')];
    for(const change of result.changes)nodes.push(rich('p',change.title+' · '+(change.from||'未評估')+' → '+(change.grade||'未評估')+' · '+change.nextHint));
    const wrong=questions.filter((_,i)=>!correct[i]);
    if(wrong.length)nodes.push(button('只重考本次錯題',()=>startQuestions(wrong.map(q=>({...q,optionOrder:reshuffle(q.optionOrder)})))));
    nodes.push(button('回開考設定',setup));
    for(const [i,q] of questions.entries()){
      const quiz=q.concept.quiz,card=node('section');card.className='study-tool-card';
      const heading=rich('h3','第 '+(i+1)+' 題 · '+q.concept.title);
      const badge=node('span',correct[i]?'✓':'✕');badge.className='quiz-result-badge '+(correct[i]?'is-correct':'is-wrong');
      badge.setAttribute('role','img');badge.setAttribute('aria-label',correct[i]?'答對':'答錯或未作答');heading.prepend(badge);
      card.append(heading,rich('p',quiz.prompt));
      if(quiz.diagram)card.append(LectureFigures.figure(quiz.diagram));
      if(q.reviewReason){const why=node('p',q.reviewReason);why.className='mock-review-reason';card.append(why);}
      card.append(node('p','你的答案 '+labelOption(choices[i]??-1)+' · 正確答案 '+labelOption(q.optionOrder.indexOf(quiz.answer))));
      const review=result.meta.reviews?.[q.conceptId];
      if(review){
        const days=C.reviewIntervalDays(review,examDaysLeft);
        const next=node('p','下次複習：'+days+' 天後（SM-2 係數 EF '+review.easeFactor.toFixed(2)+'）');
        next.className='mock-next-review';card.append(next);
        if(days<review.intervalDays)card.append(node('p','考前提前複習。原 SM-2 間隔 '+review.intervalDays+' 天。'));
      }
      q.optionOrder.forEach((original,j)=>{
        const right=original===quiz.answer,wrong=!right&&choices[i]===j;
        const row=node('div'),mark=node('span',right?'✓':wrong?'✕':'');
        row.className='mock-review-option'+(right?' is-correct':wrong?' is-wrong':'');mark.className='option-mark';mark.setAttribute('aria-hidden','true');
        row.append(mark,rich('p',labelOption(j)+'. '+quiz.options[original]+' · '+quiz.explanations[original]));card.append(row);
      });
      if(quiz.solution)card.append(rich('p',quiz.solution));
      if(quiz.examShortcut)card.append(rich('p','考場速解 · '+quiz.examShortcut));
      card.append(actions(button('前往原觀念複習 →',()=>revisit(q.conceptId)),button('複製本題給 AI 批改',async()=>{
        const prompt=['請逐步批改我的答案與推導。',quiz.prompt,...q.optionOrder.map((original,j)=>labelOption(j)+'. '+quiz.options[original]),'我的答案 '+labelOption(choices[i]??-1),'我的推導 '+(drafts[i]||'未填寫'),q.concept.sourceSummary].filter(Boolean).join('\n');
        try{await navigator.clipboard.writeText(prompt);BlanktimeLearningUI.toast('已複製題目與推導。');}
        catch{const input=node('textarea');input.readOnly=true;input.value=prompt;input.setAttribute('aria-label','可手動複製的批改指令');card.append(input);input.select();}
      })));
      nodes.push(card);
    }
    paint(examBody,nodes);
  }
  let cheatId=null,cheatOwner=null;
  const filters=$('cheat-sheet-filters');
  function openCheat(id,{folderId=null}={}){
    const pkg=D.library().courses[id];if(!pkg)return;
    cheatId=id;cheatOwner=S.owner;filters.reset();
    const folders=C.activeFolders(D.studyMeta(id));
    document.getElementById('cheat-folder-field').hidden=!folders.length;
    filters.elements.folder.replaceChildren(new Option('全部資料夾',''),...folders.map(row=>new Option(row.name,row.id)),new Option('未分類','__unassigned__'));
    filters.elements.folder.value=folderId||'';
    filters.elements.chapter.replaceChildren(new Option('全部章節',''),...pkg.lessons.map(l=>new Option(l.title,l.id)));
    if(!cheat.open)cheat.showModal();renderCheat();
  }
  function renderCheat(){
    const pkg=D.library().courses[cheatId];if(!pkg||cheatOwner!==S.owner){cheat.close();return;}
    const f=filters.elements,opts={mastery:mastery(cheatId),studyMeta:D.studyMeta(cheatId),chapterIds:f.chapter.value?[f.chapter.value]:null,folderId:f.folder.value||null};
    for(const key of ['weakOnly','focusOnly','notesOnly','includeDiagrams','includeTables'])opts[key]=f[key].checked;
    const data=C.buildCheatSheet(pkg,opts),nodes=[node('h3',C.formalTitle(pkg,BlanktimePlanner.read())),node('p','共 '+data.length+' 個觀念')];
    if(!data.length)nodes.push(node('p','沒有符合條件的觀念。'));
    for(const row of data){
      const card=node('article');card.className='study-tool-card cheat-sheet-card';
      const head=node('header');head.append(rich('h4',row.title),button('前往此觀念 →',()=>readConcept(cheat,cheatId,row.conceptId)));card.append(head);
      card.append(rich('p',[row.chapterTitle,row.mastery||'未評估',row.mistake&&'錯題',row.starred&&'★ 收藏'].filter(Boolean).join(' · ')));
      if(row.takeaway)card.append(rich('p',row.takeaway));
      for(const formula of row.formulas){const box=rich('div',formula);box.className='formula';card.append(box);}
      for(const [title,values] of [['核心重點',row.keys],['考場速解',row.shortcuts],['避雷提醒',row.alerts],['我的筆記',row.personalNote?[row.personalNote]:[]]]){
        if(!values.length)continue;card.append(node('h5',title),...values.map(value=>rich('p',value)));
      }
      for(const spec of row.diagrams){
        const figure=node('figure');figure.className='lesson-figure'+(spec.kind==='svg'?' is-chalkboard-svg':'');
        try{figure.append(LectureFigures.render(spec),rich('figcaption',spec.caption||spec.alt));card.append(figure);}catch{card.append(node('p',spec.alt||'圖解無法顯示'));}
      }
      for(const spec of row.tables){
        const wrap=node('div');wrap.className='cheat-table';
        const table=node('table');if(spec.caption)table.append(rich('caption',spec.caption));
        const thead=node('thead'),heading=node('tr'),tbody=node('tbody');
        for(const cell of spec.headers){const th=rich('th',cell);th.scope='col';heading.append(th);}
        thead.append(heading);for(const line of spec.rows){const tr=node('tr');tr.append(...line.map(cell=>rich('td',cell)));tbody.append(tr);}
        table.append(thead,tbody);wrap.append(table);card.append(wrap);
      }
      nodes.push(card);
    }
    paint(cheatBody,nodes);
  }
  filters.onchange=renderCheat;
  $('cheat-sheet-print').onclick=async()=>{await mathQueue;if(cheat.open)window.print();};
  $('mock-exam-close').onclick=()=>exam.close();$('cheat-sheet-close').onclick=()=>cheat.close();
  window.BlanktimeStudySession={openExam,openCheat};
})();
