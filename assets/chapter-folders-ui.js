(function(){
  'use strict';
  const $=id=>document.getElementById(id),D=window.BlanktimeData,C=window.BlanktimeLearningCore,S=window.BlanktimeStore;
  const unassigned='__unassigned__',states=new Map();
  const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
  const button=(text,action)=>{const el=node('button',text);el.type='button';el.onclick=action;return el;};
  const toast=text=>window.BlanktimeLearningUI.toast(text);
  let context=null,owner=S.owner,editing=null,drag=null,signature='';
  function openEditor(folder=null){
    if(!context?.pkg)return;
    const dialog=$('chapter-folder-dialog'),input=$('chapter-folder-form').elements.name;
    editing={id:context.id,owner:S.owner,folder:folder?.id};
    $('chapter-folder-title').textContent=folder?'重新命名資料夾':'新增資料夾';
    $('chapter-folder-error').textContent='';input.value=folder?.name||'';
    dialog.showModal();input.focus();
  }
  $('hub-new-folder').onclick=()=>openEditor();
  $('chapter-folder-close').onclick=()=>$('chapter-folder-dialog').close();
  for(const name of ['期中考','期末考','第一次期中','小考／複習'])$('chapter-folder-presets').append(button(name,()=>{
    const input=$('chapter-folder-form').elements.name;input.value=name;input.focus();
  }));
  const stamp=old=>Math.max(Date.now(),(old?.updatedAt||0)+1);
  $('chapter-folder-form').onsubmit=event=>{
    event.preventDefault();
    try{
      const name=event.currentTarget.elements.name.value.trim();
      if(!name||name.length>40)throw Error('資料夾名稱須為 1 至 40 字元。');
      if(!editing||editing.id!==context?.id||editing.owner!==S.owner)throw Error('課程已切換，請重新開啟。');
      const {id,folder}=editing;
      D.updateStudyMeta(id,meta=>{
        const list=C.activeFolders(meta),old=meta.folders?.[folder];
        if(folder&&(!old||old.deleted))throw Error('找不到資料夾。');
        const order=old?.order??Math.min(10000,Math.max(-1,...list.map(r=>r.order))+1);
        return {...meta,folders:{...meta.folders,[folder||crypto.randomUUID()]:{name,order,updatedAt:stamp(old)}}};
      });
      $('chapter-folder-dialog').close();
    }catch(error){$('chapter-folder-error').textContent=error.message;}
  };
  function reorder(folder,direction){
    try{
      D.updateStudyMeta(context.id,meta=>{
        const rows=C.activeFolders(meta),from=rows.findIndex(x=>x.id===folder),to=from+direction;
        if(from<0||to<0||to>=rows.length)return meta;
        [rows[from],rows[to]]=[rows[to],rows[from]];
        const folders={...meta.folders};
        for(const [i,row] of rows.entries())if(row.order!==i)folders[row.id]={...folders[row.id],order:i,updatedAt:stamp(row)};
        return {...meta,folders};
      });
    }catch(error){toast(error.message);}
  }
  async function remove(folder){
    const id=context.id,captured=S.owner;
    if(!await BlanktimeDialogs.ask('刪除「'+folder.name+'」資料夾？內部章節會回到未分類，並保留學習進度。',{accept:'刪除資料夾',danger:true}))return;
    if(context?.id!==id||S.owner!==captured)return;
    try{
      D.updateStudyMeta(id,meta=>{
        const old=meta.folders?.[folder.id];
        if(!old||old.deleted)return meta;
        // Keep assignments so a concurrently added chapter still resolves to Unassigned.
        return {...meta,folders:{...meta.folders,[folder.id]:{...old,deleted:true,updatedAt:stamp(old)}}};
      });
      toast('已刪除資料夾，章節已回到未分類。');
    }catch(error){toast(error.message);}
  }
  function move(ids,target){
    if(!context?.pkg||!ids.length)return;
    const allowed=new Set(context.pkg.lessons.map(l=>l.id)),valid=[...new Set(ids)].filter(id=>allowed.has(id));
    const folderId=target===unassigned?null:target;
    try{
      D.updateStudyMeta(context.id,meta=>{
        if(folderId&&!C.activeFolders(meta).some(r=>r.id===folderId))throw Error('目標資料夾已不存在。');
        const chapterFolders={...meta.chapterFolders};
        for(const id of valid)chapterFolders[id]={folderId,updatedAt:stamp(chapterFolders[id])};
        return {...meta,chapterFolders};
      });
      context.state.selected.clear();
      draw();
      toast('已將 '+valid.length+' 個章節移至「'+(C.activeFolders(D.studyMeta(context.id)).find(r=>r.id===folderId)?.name||'未分類')+'」。');
    }catch(error){toast(error.message);}
  }
  function clearDrag(){
    drag=null;
    for(const el of $('hub-chapter-panel').querySelectorAll('.is-drop-target,.is-dragging'))el.classList.remove('is-drop-target','is-dragging');
  }
  function dropZone(el,id){
    el.ondragover=event=>{if(!drag||drag.course!==context?.id)return;event.preventDefault();event.stopPropagation();if(event.dataTransfer)event.dataTransfer.dropEffect='move';el.classList.add('is-drop-target');};
    el.ondragleave=event=>{if(!el.contains(event.relatedTarget))el.classList.remove('is-drop-target');};
    el.ondrop=event=>{
      if(!drag||drag.course!==context?.id)return;
      event.preventDefault();event.stopPropagation();
      const {ids}=drag;clearDrag();move(ids,id);
    };
  }
  function updateSelection(){
    const {state}=context;
    $('hub-bulk-bar').hidden=!state.selected.size||!C.activeFolders(D.studyMeta(context.id)).length;
    $('hub-selected-count').textContent='已選 '+state.selected.size+' 章';
    for(const card of $('hub-chapters').querySelectorAll('.hub-chapter')){
      const chosen=state.selected.has(card.dataset.chapterId);
      card.classList.toggle('is-selected',chosen);card.setAttribute('aria-selected',String(chosen));
      const badge=card.querySelector('.hub-selected-badge');if(badge)badge.hidden=!chosen;
    }
  }
  function assignments(select,folders,value=unassigned){
    select.replaceChildren(new Option('未分類',unassigned),...folders.map(row=>new Option(row.name,row.id)));
    select.value=folders.some(r=>r.id===value)?value:unassigned;
  }
  function cardFor(chapter,folders){
    const card=context.makeCard(chapter,context.pkg.lessons.findIndex(l=>l.id===chapter.id));
    card.dataset.chapterId=chapter.id;
    if(!folders.length)return card;
    const handle=node('span','⋮⋮','hub-drag-handle');handle.title='拖曳章節';
    const badge=node('span','✓ 已選','hub-selected-badge');badge.hidden=true;
    const select=node('select'),label=node('label','分類 ');label.append(select);
    select.setAttribute('aria-label','分類：'+chapter.title);
    assignments(select,folders,C.chapterFolderId(context.meta,chapter.id)||unassigned);
    select.onchange=()=>move([chapter.id],select.value);
    card.prepend(handle,badge);card.querySelector('.hub-chapter-actions').prepend(label);
    card.draggable=true;
    const blocked=target=>target.closest('label,input,select,textarea,.hub-chapter-actions button');
    let control=false;
    card.onpointerdown=e=>{control=!!e.target.closest('input,select,button,label,textarea');};
    card.addEventListener('click',event=>{
      if(!(event.ctrlKey||event.metaKey)||event.button!==0||blocked(event.target))return;
      event.preventDefault();event.stopImmediatePropagation();
      const selected=context.state.selected;
      if(selected.has(chapter.id))selected.delete(chapter.id);else selected.add(chapter.id);
      updateSelection();
    },true);
    card.ondragstart=event=>{
      if(control){event.preventDefault();return;}
      const selected=context.state.selected;
      drag={course:context.id,ids:selected.has(chapter.id)?[...selected]:[chapter.id]};
      if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',JSON.stringify(drag.ids));}
      card.classList.add('is-dragging');
    };
    card.ondragend=clearDrag;
    return card;
  }
  function draw(){
    const host=$('hub-chapters'),bar=$('hub-folder-bar'),{pkg,chapters,state}=context;
    context.meta=D.studyMeta(context.id);
    const folders=C.activeFolders(context.meta);
    $('hub-new-folder').hidden=!pkg;
    host.replaceChildren();bar.replaceChildren();
    if(!pkg||!folders.length){bar.hidden=true;state.selected.clear();for(const chapter of chapters)host.append(cardFor(chapter,[]));updateSelection();return;}
    bar.hidden=false;
    const groups=C.groupChaptersByFolder(pkg,context.meta);
    if(state.filter&& !groups.some(g=>g.id===state.filter))state.filter='';
    const filters=[{id:'',name:'全部',chapterIds:chapters},...groups];
    for(const group of filters){
      const pill=button((group.id&&group.id!==unassigned?'📁 ':'')+group.name+' ('+group.chapterIds.length+')',()=>{state.filter=group.id;draw();});
      pill.dataset.folderId=group.id;pill.setAttribute('aria-pressed',String(state.filter===group.id));
      if(group.id)dropZone(pill,group.id);bar.append(pill);
    }
    const byId=new Map(chapters.map(c=>[c.id,c]));
    for(const group of groups){
      if(state.filter&&state.filter!==group.id)continue;
      const section=node('section',undefined,'hub-folder-group');section.dataset.folderId=group.id;dropZone(section,group.id);
      const head=node('div',undefined,'hub-folder-heading'),list=node('div',undefined,'hub-folder-chapters');
      const collapsed=state.closed.has(group.id);
      list.hidden=collapsed;
      const fold=button(collapsed?'▸':'▾',()=>{
        if(state.closed.has(group.id))state.closed.delete(group.id);else state.closed.add(group.id);
        const open=!state.closed.has(group.id);list.hidden=!open;fold.textContent=open?'▾':'▸';fold.setAttribute('aria-expanded',String(open));
      });
      fold.setAttribute('aria-expanded',String(!collapsed));fold.setAttribute('aria-label','展開或收合 '+group.name);
      const members=group.chapterIds.map(id=>byId.get(id)).filter(Boolean),count=members.reduce((sum,c)=>sum+c.total,0),done=members.reduce((sum,c)=>sum+c.done,0);
      const progress=node('progress');progress.max=count||1;progress.value=done;progress.setAttribute('aria-label',group.name+'進度 '+done+' / '+count);
      head.append(fold,node('h3',group.name+'（'+members.length+' 章）'),progress);
      const actions=node('div',undefined,'dialog-actions hub-folder-actions');
      actions.append(button('⚡ 只考這資料夾',()=>window.BlanktimeStudySession.openExam(context.id,'folder',{folderId:group.id})),button('📋 速查表',()=>window.BlanktimeStudySession.openCheat(context.id,{folderId:group.id})));
      if(group.id!==unassigned&&members.length)actions.append(button('🎯 整資料夾題目複習',()=>window.BlanktimeLearningUI.copyChapterReview(context.id,group.name,group.chapterIds,true)));
      if(group.id!==unassigned){
        const index=folders.findIndex(r=>r.id===group.id),up=button('上移',()=>reorder(group.id,-1)),down=button('下移',()=>reorder(group.id,1));
        up.disabled=index===0;down.disabled=index===folders.length-1;
        actions.append(up,down,button('重新命名',()=>openEditor(group)),button('刪除資料夾',()=>remove(group)));
      }
      if(members.length)for(const chapter of members)list.append(cardFor(chapter,folders));
      else list.append(node('p','尚無章節，可拖曳章節至此。','bt-muted'));
      section.append(head,actions,list);host.append(section);
    }
    assignments($('hub-bulk-destination'),folders,$('hub-bulk-destination').value);
    updateSelection();
  }
  function render(id,pkg,chapters,makeCard){
    if(owner!==S.owner){states.clear();owner=S.owner;signature='';clearDrag();}
    const state=states.get(id)||{filter:'',closed:new Set(),selected:new Set()};
    states.set(id,state);
    const meta=D.studyMeta(id),previous=context;
    context={id,pkg,chapters,makeCard,state,meta};
    const valid=new Set(chapters.map(c=>c.id));for(const item of state.selected)if(!valid.has(item))state.selected.delete(item);
    const next=JSON.stringify([id,pkg?.revision,chapters,meta.folders,meta.chapterFolders,meta.visited,meta.mock,meta.mistakes]);
    if(next===signature&&previous?.id===id)return;
    signature=next;draw();
  }
  $('hub-bulk-apply').onclick=()=>move([...context.state.selected],$('hub-bulk-destination').value);
  function clearSelection(){if(context){context.state.selected.clear();updateSelection();}}
  $('hub-bulk-clear').onclick=clearSelection;
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!document.querySelector('dialog[open]')&&!$('learning-course-hub').hidden)clearSelection();
  });
  window.BlanktimeChapterFolders={render};
})();
