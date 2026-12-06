(function(){
  'use strict';
  const $=id=>document.getElementById(id),D=window.BlanktimeData,M=window.BlanktimeMarkdown,C=window.BlanktimeLearningCore,S=window.BlanktimeStore;
  const editor=$('course-note-editor'),content=$('course-note-content'),title=$('course-note-title'),tags=$('course-note-tag-input'),status=$('course-note-status'),preview=$('course-note-preview'),search=$('course-note-search');
  const importDialog=$('md-import-dialog'),sourceDialog=$('note-source-picker-dialog');
  const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
  const button=(text,fn,cls)=>{const el=node('button',text,cls);el.type='button';el.onclick=fn;return el;};
  const tagList=text=>window.BlanktimeStudyMeta.normalizeTags(text.split(/[,\s，]+/));
  const normalized=text=>String(text||'').trim().toLocaleLowerCase();
  const active=meta=>Object.entries(meta.courseNotes||{}).filter(([,note])=>!note.deleted).sort((a,b)=>b[1].updatedAt-a[1].updatedAt||a[0].localeCompare(b[0]));
  const noteId=()=>crypto.randomUUID();
  const mobile=matchMedia('(max-width: 760px)'),hub=$('learning-course-hub');
  const layout=$('hub-note-panel').querySelector('.course-notes-layout');
  const focusButton=$('course-note-focus'),backButton=$('course-note-back');
  function setFocus(on){
    hub.dataset.noteFocus=String(on);
    focusButton.setAttribute('aria-pressed',String(on));
    focusButton.textContent=on?'退出專注寫作':'⛶ 專注寫作';
    syncNoteHeight();
  }
  function exitFocus(){if(hub.dataset.noteFocus==='true')setFocus(false);}
  function setSurface(surface){layout.dataset.noteView=surface;syncNoteHeight();}
  // The editor grows with its text so the page, not an inner box, scrolls.
  function syncNoteHeight(){
    const minPx=Math.max(520,Math.round(innerHeight*.62));
    if(!content.getClientRects().length){content.style.height='';return;}
    content.style.height='auto';
    content.style.height=Math.max(minPx,content.scrollHeight)+'px';
  }
  addEventListener('resize',syncNoteHeight);
  focusButton.onclick=()=>setFocus(hub.dataset.noteFocus!=='true');
  backButton.onclick=()=>{
    flush();exitFocus();setSurface('list');
    const activeNote=$('course-note-list').querySelector('[aria-current=true]');
    (activeNote||$('course-note-new')).focus();
  };
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!hub.hidden&&hub.dataset.hubTab==='notes'&&hub.dataset.noteFocus==='true'&&!document.querySelector('dialog[open]')){
      event.preventDefault();exitFocus();focusButton.focus();
    }
  });
  let context=null,selected=null,draft=null,dirty=false,saveTimer,activeTag='',listSignature='',previewToken=0,previewTimer,mathQueue=Promise.resolve(),mode='split';
  let importToken=0,imported=[],importOwner=null,sourceRef=null;
  const previous=new Map(),unsaved=new Map();
  let accountOwner=S.owner;
  const draftKey=()=>context?.id+'#'+selected;

  function current(){
    return context?.owner===S.owner&&context.id;
  }
  function draftValues(){
    return {title:title.value,content:content.value,tags:tagList(tags.value)};
  }
  function flush(){
    clearTimeout(saveTimer);
    if(!dirty)return true;
    if(!current()||!selected||!draft)return false;
    const id=selected,course=context.id,changes={...draft,title:draft.title.trim()};
    status.textContent='儲存中…';
    if(!changes.title){status.textContent='請填寫筆記標題，草稿仍保留。';return false;}
    try{
      dirty=false;
      const result=D.updateStudyMeta(course,meta=>{
        const old=meta.courseNotes?.[id];
        if(!old||old.deleted)throw Error('這篇筆記已被移除，草稿仍可匯出。');
        if(old.title===changes.title&&old.content===changes.content&&JSON.stringify(old.tags||[])===JSON.stringify(changes.tags))return meta;
        const row={...changes,updatedAt:Math.max(Date.now(),old.updatedAt+1)};
        return {...meta,courseNotes:{...meta.courseNotes,[id]:row}};
      });
      if(!result?.courseNotes?.[id])throw Error('目前無法寫入這門課的筆記。');
      draft={...result.courseNotes[id]};unsaved.delete(draftKey());status.textContent='已自動儲存';return true;
    }catch(error){dirty=true;status.textContent=error.message;return false;}
  }
  function leave(){
    exitFocus();setSurface('list');
    if(dirty&&!flush()&&current())unsaved.set(draftKey(),draft);
    clearTimeout(saveTimer);clearTimeout(previewTimer);previewToken++;dirty=false;
    if(context&&selected)previous.set(context.id,selected);
    context=null;selected=null;draft=null;
    if(importDialog.open)importDialog.close();
    if(sourceDialog.open)sourceDialog.close();
  }
  function setMode(next){
    mode=next;
    const visibleMode=mobile.matches&&mode==='split'?'edit':mode;
    $('course-note-workspace').dataset.mode=visibleMode;
    $('course-note-tools').hidden=visibleMode==='preview';
    for(const b of $('course-note-modes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.noteMode===visibleMode));
    syncNoteHeight();
    if(visibleMode!=='edit')requestPreview();
  }
  for(const b of $('course-note-modes').querySelectorAll('button'))b.onclick=()=>setMode(b.dataset.noteMode);
  mobile.addEventListener('change',()=>{setMode(mode);if(mobile.matches&&!draft)setSurface('list');});
  function resolveWiki(target){
    const key=normalized(target);
    const note=active(D.studyMeta(context.id)).find(([,row])=>normalized(row.title)===key);
    if(note)return {kind:'note',id:note[0]};
    const concepts=(context.pkg?.lessons||[]).flatMap(l=>l.concepts);
    const concept=concepts.find(c=>c.id===target)||concepts.find(c=>normalized(c.title)===key);
    return concept?{kind:'concept',id:concept.id}:null;
  }
  function renderDiagram(id,index,caption){
    const concept=context.pkg?.lessons.flatMap(l=>l.concepts).find(c=>c.id===id);
    const diagram=concept&&C.conceptDiagrams(concept)[index-1];
    if(!diagram)return null;
    return window.LectureFigures.figure(caption?{...diagram,caption}:diagram);
  }
  function requestPreview(){
    clearTimeout(previewTimer);
    const token=++previewToken;
    if(!draft||$('hub-note-panel').hidden||$('course-note-workspace').dataset.mode==='edit')return;
    previewTimer=setTimeout(()=>{
      mathQueue=mathQueue.catch(()=>{}).then(async()=>{
        if(token!==previewToken||!current()||!draft)return;
        const text=draft.content,course=context.id,id=selected;
        window.MathJax?.typesetClear?.([preview]);
        preview.replaceChildren(M.renderMarkdown(document,text,{
          resolveWiki,renderDiagram,
          copy:text=>navigator.clipboard.writeText(text),
          onWiki(target,resolved){
            if(context?.id!==course||selected!==id)return;
            if(resolved?.kind==='note')openNote(resolved.id);
            else if(resolved?.kind==='concept'){
              if(dirty&&!flush())return;
              D.openConcept(course,resolved.id,{exact:true});
            }else addNote(target,{fromLink:true});
          },
          onTodo(line,checked){
            if(context?.id!==course||selected!==id||draft.content!==text){requestPreview();return;}
            content.value=M.toggleTodo(content.value,line,checked);edited();
          }
        }));
        if(/\$|\\\(/.test(text)&&window.ensureLocalMathJax){
          try{await window.ensureLocalMathJax();if(token===previewToken)await window.MathJax.typesetPromise([preview]);}
          catch{if(token===previewToken)status.textContent='公式暫時無法排版，仍可編輯及儲存。';}
        }
      });
    },60);
  }
  function edited(){
    if(!current()||!selected)return;
    draft={...draft,...draftValues()};
    dirty=true;status.textContent='儲存中…';
    clearTimeout(saveTimer);saveTimer=setTimeout(flush,400);
    syncNoteHeight();requestPreview();
  }
  for(const input of [content,title,tags]){
    input.addEventListener('input',edited);
    input.addEventListener('blur',()=>{if(dirty)flush();});
  }
  function paintEditor(){
    editor.hidden=!draft;$('course-note-empty').hidden=!!draft;
    $('course-note-source').disabled=!context?.pkg;
    $('course-note-delete').disabled=!draft||!selected;
    if(!draft){window.MathJax?.typesetClear?.([preview]);preview.replaceChildren();return;}
    title.value=draft.title;content.value=draft.content;tags.value=(draft.tags||[]).join(', ');
    status.textContent=dirty?'保留未儲存草稿':'已自動儲存';syncNoteHeight();requestPreview();
  }
  function openNote(id){
    if(dirty&&!flush()){unsaved.set(draftKey(),draft);}
    if(!current())return;
    selected=id;previous.set(context.id,id);
    const row=D.studyMeta(context.id).courseNotes?.[id],local=unsaved.get(draftKey());
    draft=local||row||null;dirty=!!local;
    setSurface('editor');paintEditor();paintList();
  }
  function noteTags(row){return window.BlanktimeStudyMeta.normalizeTags([...(row.tags||[]),...M.extractTags(row.content)]);}
  function filterTag(tag){
    activeTag=tag;paintList();
  }
  function paintList(){
    if(!current())return;
    const rows=active(D.studyMeta(context.id)),data=rows.map(([id,row])=>({id,row,tags:noteTags(row)}));
    $('hub-note-count').textContent=rows.length;
    const stamp=JSON.stringify([context.id,rows,selected,activeTag,search.value]);
    if(listSignature===stamp)return;
    listSignature=stamp;
    const filters=$('course-note-tags'),host=$('course-note-list');
    filters.replaceChildren();host.replaceChildren();
    const values=[...new Set(data.flatMap(x=>x.tags))];
    if(activeTag&&!values.includes(activeTag))activeTag='';
    for(const tag of ['',...values]){
      const control=button(tag?'#'+tag:'全部',()=>filterTag(tag));
      control.setAttribute('aria-pressed',String(tag===activeTag));filters.append(control);
    }
    const searchText=normalized(search.value);
    for(const {id,row,tags:values} of data){
      if(activeTag&&!values.includes(activeTag)||searchText&&!normalized([row.title,row.content,...values].join(' ')).includes(searchText))continue;
      const card=node('article',undefined,'course-note-list-card'),open=button(row.title,()=>openNote(id));
      open.dataset.noteId=id;open.setAttribute('aria-current',String(id===selected));
      const time=node('time',new Date(row.updatedAt).toLocaleString('zh-TW',{dateStyle:'short',timeStyle:'short'}));
      const actions=node('div',undefined,'course-note-tags');
      for(const tag of values)actions.append(button('#'+tag,()=>filterTag(tag)));
      card.append(open,time,actions);host.append(card);
    }
    if(!host.children.length)host.append(node('p',rows.length?'沒有符合條件的筆記。':'尚無筆記。','bt-muted'));
  }
  search.oninput=paintList;
  $('course-note-delete').onclick=()=>{
    if(!current()||!selected)return;
    const record=D.studyMeta(context.id).courseNotes?.[selected];
    if(record&&!record.deleted)void remove(selected,record);
  };
  async function remove(id,row){
    const course=context.id,owner=S.owner;
    if(!await BlanktimeDialogs.ask('刪除「'+row.title+'」筆記？',{accept:'刪除筆記',danger:true}))return;
    if(context?.id!==course||owner!==S.owner)return;
    try{
      const result=D.updateStudyMeta(course,meta=>{
        const note=meta.courseNotes?.[id];if(!note||note.deleted)return meta;
        return {...meta,courseNotes:{...meta.courseNotes,[id]:{...note,content:'',tags:[],deleted:true,updatedAt:Math.max(Date.now(),note.updatedAt+1)}}};
      });
      if(!result?.courseNotes?.[id]?.deleted)throw Error('目前無法刪除這篇筆記。');
      unsaved.delete(course+'#'+id);
      if(selected===id){
        clearTimeout(saveTimer);dirty=false;
        const next=active(result)[0];selected=next?.[0]||null;draft=next?.[1]||null;paintEditor();
      }
      if(mobile.matches){exitFocus();setSurface('list');$('course-note-new').focus();}
      refresh(course,context.pkg,result);window.BlanktimeLearningUI.toast('已刪除筆記。');
    }catch(error){window.BlanktimeLearningUI.toast(error.message);}
  }
  function writeImports(rows,mode='new'){
    if(!current())throw Error('課程已切換，請重新選擇。');
    if(dirty&&!flush())throw Error('請先完成目前筆記的儲存。');
    let ids=[];
    D.updateStudyMeta(context.id,meta=>{
      const result=M.mergeNoteImports(meta.courseNotes||{},rows,mode,noteId);ids=result.ids;
      return {...meta,courseNotes:result.notes};
    });
    if(!ids.length)throw Error('沒有可寫入的筆記。');
    activeTag='';search.value='';openNote(ids[0]);
  }
  function addNote(name='未命名筆記',{fromLink=false}={}){
    try{
      writeImports([{title:name.trim().slice(0,120)||'未命名筆記',content:'',tags:[]}]);
      setMode(mobile.matches||mode==='edit'?'edit':'split');
      if(fromLink)content.focus();else{title.focus();title.select();}
    }catch(error){window.BlanktimeLearningUI.toast(error.message);}
  }
  $('course-note-new').onclick=()=>addNote();
  $('course-note-export').onclick=()=>{
    if(!draft)return;
    const url=URL.createObjectURL(new Blob([M.markdownExport({...draft,...draftValues()})],{type:'text/markdown;charset=utf-8'}));
    const anchor=node('a');anchor.href=url;anchor.download=M.filename(title.value);anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };

  function insertion(prefix,suffix='',placeholder=''){
    const start=content.selectionStart,end=content.selectionEnd,selection=content.value.slice(start,end);
    const replacement=prefix+(selection||placeholder)+suffix;
    if(content.value.length-(end-start)+replacement.length>50000)throw Error('筆記內容最多 50,000 字。');
    content.setRangeText(replacement,start,end,'end');
    content.focus();content.setSelectionRange(start+prefix.length,start+replacement.length-suffix.length);
    edited();
  }
  for(const [label,before,after,example] of [
    ['H2','\n## ','\n','標題'],['B','**','**','粗體'],['I','*','*','斜體'],['==高亮==','==','==','重點'],['清單','\n- ','\n','項目'],['- [ ]','\n- [ ] ','\n','待辦'],['$$','\n$$\n','\n$$\n','x^2'],['表格','\n','\n','| 欄一 | 欄二 |\n| --- | --- |\n| 內容 | 內容 |'],['Callout','\n> [!note]\n> ','\n','提示'],['[[連結]]','[[',']]','目標']
  ]){
    const b=button(label,()=>{try{insertion(before,after,example);}catch(error){status.textContent=error.message;}});
    b.onpointerdown=e=>e.preventDefault();$('course-note-tools').append(b);
  }

  $('course-note-import').onclick=()=>{
    if(!current())return;
    importOwner={id:context.id,owner:S.owner};imported=[];importToken++;
    $('md-import-file').value='';$('md-import-mode').value='new';$('md-import-preview').replaceChildren();$('md-import-confirm').disabled=true;importDialog.showModal();
  };
  $('md-import-close').onclick=()=>importDialog.close();
  const canImport=()=>importDialog.open&&context?.id===importOwner?.id&&S.owner===importOwner?.owner;
  async function loadMarkdown(files){
    if(!canImport()||!files.length)return;
    const token=++importToken,host=$('md-import-preview');
    imported=[];$('md-import-confirm').disabled=true;host.textContent='讀取中…';
    const rows=[];
    for(const file of Array.from(files).slice(0,100)){
      try{
        if(!/\.(md|txt)$/i.test(file.name)||file.size>1024*1024)throw Error('僅限 1 MB 以內的 .md／.txt 檔。');
        rows.push({name:file.name,note:M.parseMarkdownImport(file.name,await file.text())});
        if(token!==importToken||!canImport())return;
      }catch(error){rows.push({name:file.name,error:error.message});}
    }
    if(token!==importToken||!canImport())return;
    imported=rows.filter(x=>x.note).map(x=>x.note);
    const list=node('ul');
    for(const row of rows)list.append(node('li',row.error?row.name+' · '+row.error:row.note.title+' · '+row.note.content.length+' 字'+(row.note.tags.length?' · '+row.note.tags.map(t=>'#'+t).join(' '):'')+(row.note.localImage?' · 本地圖片不會上傳，僅保留文字與公式。':'')));
    host.replaceChildren(list);
    if(files.length>100)host.append(node('p','一次最多預覽 100 份檔案。'));
    $('md-import-confirm').disabled=!imported.length;
  }
  $('md-import-file').onchange=e=>{void loadMarkdown(Array.from(e.target.files));e.target.value='';};
  const drop=$('md-import-drop');
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('is-dragging');};
  drop.ondragleave=e=>{if(!drop.contains(e.relatedTarget))drop.classList.remove('is-dragging');};
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('is-dragging');void loadMarkdown(e.dataTransfer?.files||[]);};
  $('md-import-confirm').onclick=()=>{
    if(!canImport()||!imported.length)return;
    try{writeImports(imported,$('md-import-mode').value);importDialog.close();if(mobile.matches){setMode('edit');content.focus();}}
    catch(error){$('md-import-preview').append(node('p',error.message));}
  };

  function checkbox(label,cls){
    const el=node('label'),input=node('input',undefined,cls);input.type='checkbox';el.append(input,document.createTextNode(' '+label));return {el,input};
  }
  function syncAllSvg(){
    const boxes=[...$('note-source-chapters').querySelectorAll('.note-source-svg')],n=boxes.filter(b=>b.checked).length;
    const toggle=$('note-source-all-svg');toggle.disabled=!boxes.length;toggle.checked=!!boxes.length&&n===boxes.length;toggle.indeterminate=n>0&&n<boxes.length;
  }
  $('course-note-source').onclick=()=>{
    if(!current()||!context.pkg)return;
    sourceRef={owner:S.owner,id:context.id,revision:context.pkg.revision};
    const host=$('note-source-chapters'),meta=D.studyMeta(context.id),folders=C.activeFolders(meta);
    host.replaceChildren();$('note-source-error').textContent='';
    for(const option of $('note-source-options').querySelectorAll('[name]'))option.checked=true;
    for(const lesson of context.pkg.lessons){
      const row=node('section',undefined,'note-source-chapter'),chapter=checkbox('整章全選');
      const details=node('details'),category=folders.find(x=>x.id===C.chapterFolderId(meta,lesson.id));
      details.append(node('summary',lesson.title+(category?' · '+category.name:'')));
      const picks=[];
      for(const concept of lesson.concepts){
        const line=node('div',undefined,'note-source-line'),pick=checkbox(concept.title,'note-source-concept');
        pick.input.value=concept.id;picks.push(pick.input);line.append(pick.el);
        const count=C.conceptDiagrams(concept).filter(d=>d.kind==='svg').length;
        if(count){
          const svg=checkbox('附 SVG 圖解（'+count+' 張）','note-source-svg');
          svg.input.value=concept.id;svg.input.onchange=syncAllSvg;line.append(svg.el);
        }
        details.append(line);
        pick.input.onchange=()=>{const n=picks.filter(p=>p.checked).length;chapter.input.checked=n===picks.length;chapter.input.indeterminate=n>0&&n<picks.length;};
      }
      chapter.input.onchange=()=>{for(const p of picks)p.checked=chapter.input.checked;};
      row.append(chapter.el,details);host.append(row);
    }
    syncAllSvg();sourceDialog.showModal();
  };
  $('note-source-picker-close').onclick=()=>sourceDialog.close();
  $('note-source-all-svg').onchange=e=>{for(const b of $('note-source-chapters').querySelectorAll('.note-source-svg'))b.checked=e.target.checked;};
  function importSources(create){
    try{
      if(!current()||context.id!==sourceRef?.id||S.owner!==sourceRef.owner||context.pkg?.revision!==sourceRef.revision)throw Error('教材已變更，請重新開啟選擇器。');
      const checked=cls=>[...$('note-source-chapters').querySelectorAll('.'+cls+':checked')].map(e=>e.value);
      const ids=checked('note-source-concept');
      if(!ids.length)throw Error('請至少選取一個觀念或章節。');
      const settings=Object.fromEntries([...$('note-source-options').querySelectorAll('[name]')].map(e=>[e.name,e.checked]));
      const raw=C.noteFromConcepts(context.pkg,D.studyMeta(context.id),{ids,diagrams:checked('note-source-svg'),...settings});
      if(create){
        if(raw.length>50000)throw Error('選取內容超過 50,000 字，請分批加入。');
        writeImports([{title:'教材重點整理',content:raw,tags:[]}]);
      }else insertion((content.value.trim()?'\n\n':'')+raw,'','');
      sourceDialog.close();
    }catch(error){$('note-source-error').textContent=error.message;}
  }
  $('note-source-insert').onclick=()=>importSources(false);
  $('note-source-new').onclick=()=>importSources(true);

  function refresh(id,pkg,meta){
    if(S.owner!==accountOwner){
      dirty=false;leave();previous.clear();unsaved.clear();accountOwner=S.owner;
    }
    if(context?.id!==id){
      leave();context={id,pkg,owner:S.owner};activeTag='';search.value='';listSignature='';
      const rows=active(meta),wanted=previous.get(id);selected=rows.find(([id])=>id===wanted)?.[0]||rows[0]?.[0]||null;
      const saved=unsaved.get(draftKey());draft=saved||(selected?meta.courseNotes[selected]:null);dirty=!!saved;paintEditor();
    }else{
      const was=context.pkg?.revision;context.pkg=pkg;
      $('course-note-source').disabled=!pkg;
      const remote=selected&&meta.courseNotes?.[selected],typing=[content,title,tags].includes(document.activeElement);
      if(!dirty&&!typing&&(remote?.updatedAt!==draft?.updatedAt||remote?.deleted)){
        const row=remote&&!remote.deleted?[selected,remote]:active(meta)[0];selected=row?.[0]||null;draft=row?.[1]||null;paintEditor();
      }else if(was!==pkg?.revision)requestPreview();
    }
    paintList();
  }
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  window.BlanktimeCourseNotes={refresh,leave,exitFocus,open:openNote,show(entering){
    if(entering&&mobile.matches)setSurface('list');
    setMode(mode);
  },flush};
})();
