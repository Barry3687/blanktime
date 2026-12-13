(() => {
  'use strict';
  const store=window.BlanktimeStore, api=window.BlanktimeCloud, $=id=>document.getElementById(id);
  let connection=null,user=null,epoch=0,ready=false,pulling=false,flushing=false,timerBusy=0;
  let offlineIdentity=false;
  let pending={},applying=false,providerReady=false,flushWork=null,forcedFlush=null,noteTimer=false;
  // 筆記邊打邊存本機；雲端最多每 10 秒寫一次，省流量與資料庫空間。
  const NOTE_DELAY=10000,waiting=item=>{const left=item.after-Date.now();return left>0&&left<=NOTE_DELAY;};
  const copy=x=>JSON.parse(JSON.stringify(x));
  let lastSync=null,identityResolved=false;
  const note=message=>{
    const state=/離線/.test(message)?'offline':/訪客|本機預覽/.test(message)?'guest':/^已同步$/.test(message)?'synced':/保存中|同步中|正在/.test(message)?'saving':'attention';
    if(state==='synced')lastSync=Date.now();
    $('account-status').textContent=message;$('sync-label').textContent=({offline:'離線',guest:'訪客',synced:'已同步',saving:'保存中',attention:'待處理'})[state];$('sync-status').dataset.state=state;$('sync-status').title=message;$('sync-status').setAttribute?.('aria-label','同步狀態：'+message+'；點擊'+(user?'重新同步':'登入'));
    $('account-open').title=message;$('account-open').textContent='帳號';
    window.dispatchEvent(new CustomEvent('blanktime:sync-state',{detail:{state,message,lastSync,email:user?.email||null}}));
  };
  const sm=id=>'blanktime:study-meta:'+id;
  const pk=id=>'blanktime:learning:progress:'+id, mk=id=>'blanktime:mastery:'+id;
  const pendingKey='blanktime:sync:pending:v1', C=window.BlanktimeCourseState;
  const purged=id=>!!window.BlanktimeData?.library().removed?.[id];
  function sweep(){window.BlanktimeData?.expire?.();for(const [id,doc] of Object.entries(window.BlanktimeData?.library().removed||{}))for(const kind of ['progress','mastery'])if(!pending[kind+':'+id]&&!repository().snapshot(kind,id)?.payload?._coursePurged)queue(kind,id,{_coursePurged:doc.stateId,completed:[],lastId:null},{purge:true});}
  function pruneChapterRecords(){
    // A remote device may finish a removed concept while its course copy is stale.
    for(const [id,doc] of Object.entries(C.documents(window.BlanktimeData.library()))){if(C.status(doc)==='purged')continue;
      for(const kind of ['progress','mastery']){if(pending[kind+':'+id])continue;const old=repository().snapshot(kind,id)?.payload;if(!old||old._coursePurged)continue;
        const next=kind==='progress'?cleanProgress(id,old):cleanMastery(id,old);if(window.BlanktimeValue.equal(old,next))continue;
        const patch={};if(kind==='mastery')for(const key of Object.keys(old))if(!Object.hasOwn(next,key))patch[key]=null;
        queue(kind,id,next,kind==='mastery'?{patch,base:old}:{reset:false});
      }
    }
  }
  function applyRows(rows){rows.sort((a,b)=>Number(b.kind==='course')-Number(a.kind==='course')).forEach(apply);sweep();pruneChapterRecords();}
  function savePending(){try{store.setItem(pendingKey,JSON.stringify(pending),'internal');}catch{note('本機空間不足，變更尚未同步，請先備份。');}}
  function repository(){return connection.repository;}
  function notifyChanges(){window.dispatchEvent(new Event('blanktime:library-refresh'));}
  function framesReload(identityChanged=false){
    if(identityChanged){const frame=$('pomodoro-frame'),src=frame.getAttribute?.('src')||frame.src;if(src)frame.src=src;}
    if(identityChanged){window.LectureWorkspace?.resetMaterials?.();window.BlanktimeLearningUI?.home();}
    notifyChanges();
  }
  function currentPackage(id){
    const local=C.documents(window.BlanktimeData.library())[id],remote=connection?.repository?.snapshot('course',id)?.payload;
    return [local,remote].filter(doc=>doc&&C.status(doc)!=='purged').map(C.pkg).filter(pkg=>Array.isArray(pkg?.lessons)).sort((a,b)=>b.revision-a.revision)[0]||null;
  }
  function cleanProgress(id,payload){const pkg=currentPackage(id);if(!pkg)return payload;const ids=new Set(pkg.lessons.flatMap(l=>l.concepts.map(c=>c.id)));const out={...payload,completed:(payload.completed||[]).filter(id=>ids.has(id)),lastId:ids.has(payload.lastId)?payload.lastId:null};if(out.studyMeta){out.studyMeta=window.BlanktimeStudyMeta.clean(out.studyMeta,ids,new Set(pkg.lessons.map(l=>l.id)));if(!Object.keys(out.studyMeta).length)delete out.studyMeta;}return out;}
  function cleanMastery(id,payload){const pkg=currentPackage(id);if(!pkg)return payload;const ids=new Set(pkg.lessons.map(l=>l.id));return Object.fromEntries(Object.entries(payload||{}).filter(([id])=>ids.has(id)));}
  function apply(row){
    if(!row||!user)return;
    if(row.kind==='course'&&C.status(row.payload)==='purged'){
      for(const kind of ['course','progress','mastery'])delete pending[kind+':'+row.document_id];savePending();
    }
    if(pending[row.kind+':'+row.document_id])return;
    applying=true;
    try {
      if(row.kind==='course') {
        C.validate(row.payload,window.BlanktimeValidate);
        const old=C.documents(window.BlanktimeData.library())[row.document_id];
        if(!window.BlanktimeValue.equal(old,row.payload)) {
          window.BlanktimeData.putDocument(row.payload,'remote');
              }
      }
      if(row.kind==='progress') {
        if(purged(row.document_id)){store.removeItem(pk(row.document_id),'remote');store.removeItem(pk(row.document_id)+':last','remote');return;}
        const progress=cleanProgress(row.document_id,row.payload);if(progress.studyMeta||store.getItem(sm(row.document_id)))store.setItem(sm(row.document_id),JSON.stringify(progress.studyMeta||{}),'remote');store.setItem(pk(row.document_id),JSON.stringify(progress.completed||[]),'remote');
        if(progress.lastId)store.setItem(pk(row.document_id)+':last',progress.lastId,'remote');
        else store.removeItem(pk(row.document_id)+':last','remote');
      }
      if(row.kind==='mastery'&&!purged(row.document_id))store.setItem(mk(row.document_id),JSON.stringify(cleanMastery(row.document_id,row.payload)),'remote');
      if(row.kind==='timer' && timerBusy===0)store.setItem('window-seat-pomodoro-v1',JSON.stringify(row.payload),'remote');
      if(row.kind==='schedule'){window.BlanktimePlannerCore.validate(row.payload);store.setItem('blanktime:planner:v1',JSON.stringify(row.payload),'remote');}
    } finally {applying=false;}
  }
  async function pull(){
    if(!ready||pulling||!navigator.onLine)return;
    const token=epoch;pulling=true;
    try {const rows=await repository().pull();if(token!==epoch)return;applyRows(rows);notifyChanges();if(!Object.keys(pending).length)note('已同步');}
    catch(e){if(token===epoch)note('暫時無法同步；本機資料保留：'+e.message);return false;}
    finally{if(token===epoch)pulling=false;}
  }
  function notesOnly(before,after){
    const rest=value=>{const {notes,courseNotes,...other}=JSON.parse(value||'{}');return other;};
    return window.BlanktimeValue.equal(rest(before),rest(after));
  }
  function scheduleNotes(){
    if(noteTimer)return;
    const due=Object.values(pending).filter(waiting).map(item=>item.after);if(!due.length)return;
    noteTimer=true;setTimeout(()=>{noteTimer=false;void flush().then(scheduleNotes);},Math.min(...due)-Date.now()+20);
  }
  function queue(kind,id,payload,{defer=false,...extra}={}){
    if(!ready||applying)return;
    const key=kind+':'+id,old=pending[key],remote=repository().snapshot(kind,id);
    pending[key]={kind,id,payload,version:crypto.randomUUID(),baseGeneration:old?.baseGeneration ?? remote?.payload?.generation ?? 'initial',baseRevision:old?.baseRevision ?? remote?.revision ?? 0,...extra};
    // Clearing completed IDs and the last lesson are separate storage events.
    // Keep the reset intent until its write is acknowledged.
    if(kind==='progress'&&old?.reset)pending[key].reset=true;
    // 進度用三方合併：記下排入時看到的雲端版本，推送時才分得出「對方刪掉」與「我新增」。
    if(kind==='progress')pending[key].basePayload=old?old.basePayload??null:remote?.payload??null;
    // 只延後純筆記；同一份若還有其他變更在等，就照舊立即送。
    const later=defer&&(!old||old.after);
    if(later)pending[key].after=waiting(old||{})?old.after:Date.now()+NOTE_DELAY;
    savePending();note('保存中');if(later)scheduleNotes();else void flush();
  }
  // force 連還在等的筆記一起送；正在送時排在後面再送一次。
  async function flush(force=false){
    if(!ready||!navigator.onLine)return;
    if(flushing){
      if(!force)return;
      const token=epoch;
      return forcedFlush??=flushWork.then(()=>{if(token!==epoch)return;forcedFlush=null;return flush(true);});
    }
    return flushWork=send(force);
  }
  async function send(force){
    flushing=true;const token=epoch;
    try {
      for(const [key,item] of Object.entries(pending)) {
        if(token!==epoch)return;
        if(!force&&waiting(item))continue;
        const row=await repository().change(item.kind,item.id,remote=>{
          if(token!==epoch)throw Error('帳號已切換');
          if(item.kind==='course') {
return C.resolve(remote,item.payload,item.baseCourse);
          }
          if(item.kind==='progress') {
            if(item.purge||purged(item.id)||C?.status(repository().snapshot('course',item.id)?.payload)==='purged')return {_coursePurged:item.payload._coursePurged||'purged',completed:[],lastId:null,generation:'purged'};
            if(item.reset) {
              if((repository().snapshot('progress',item.id)?.revision||0)!==item.baseRevision)throw Error('另一台裝置已更新進度，請重新確認重設。');
              const merged=api.mergeProgress(item.payload,remote),payload={...item.payload};
              if(merged.studyMeta){delete merged.studyMeta.reviews;if(Object.keys(merged.studyMeta).length)payload.studyMeta=merged.studyMeta;else delete payload.studyMeta;}
              return {...cleanProgress(item.id,payload),generation:item.version};
            }
            if((remote?.generation||'initial')!==item.baseGeneration&&!item.metaOnly)throw Error('另一台裝置重設過進度，請核對本機紀錄後重試。');
            // 只同步筆記的局部推送沒有完整理解清單，不能拿基準判斷刪除。
            const partial=item.metaOnly&&(remote?.generation||'initial')!==item.baseGeneration;
            return {...cleanProgress(item.id,api.mergeProgress(partial?{studyMeta:{notes:item.payload.studyMeta?.notes,bookmarks:item.payload.studyMeta?.bookmarks,folders:item.payload.studyMeta?.folders,chapterFolders:item.payload.studyMeta?.chapterFolders,courseNotes:item.payload.studyMeta?.courseNotes}}:item.payload,remote,partial?null:item.basePayload)),generation:remote?.generation||'initial'};
          }
          if(item.kind==='mastery') {
            if(item.purge||purged(item.id)||C?.status(repository().snapshot('course',item.id)?.payload)==='purged')return {_coursePurged:item.payload._coursePurged||'purged'};
            const result={...(remote||{})},pkg=currentPackage(item.id),allowed=pkg?new Set(pkg.lessons.map(l=>l.id)):null;
            for(const [chapter,value] of Object.entries(item.patch||item.payload)) {
              if(allowed&&!allowed.has(chapter)){delete result[chapter];continue;}
              if(remote && remote[chapter]!==undefined && remote[chapter]!==item.base?.[chapter] && remote[chapter]!==value)throw Error('章節熟悉度與另一台裝置有衝突，請先核對。');
              if(value===null)delete result[chapter];else result[chapter]=value;
            }
            return cleanMastery(item.id,result);
          }
          if(item.kind==='schedule') {
            const base=item.baseState||window.BlanktimePlannerCore.blank();
            const local=copy(item.payload);
            for(const id of item.autoExamIds||[]){
              const old=base.events.find(row=>row.id===id),cloud=remote?.events?.find(row=>row.id===id);
              const index=local.events.findIndex(row=>row.id===id);
              if(old&&cloud&&index>=0&&!window.BlanktimeValue.equal(old,cloud))local.events[index]=cloud;
            }
            if(remote){for(const kind of ['events','courses','studyCourses'])for(const row of local[kind]||[]){const before=(base[kind]||[]).find(x=>x.id===row.id),cloud=(remote[kind]||[]).find(x=>x.id===row.id);if(before&&cloud&&!window.BlanktimeValue.equal(before,row)&&!window.BlanktimeValue.equal(before,cloud)&&!window.BlanktimeValue.equal(row,cloud))throw Error('同一事項在兩台裝置都有修改，請先核對。');}}
            for(const id of item.protectPlanDeletes||[]){const other=remote?.events?.find(e=>e.id===id);if(other&&(window.BlanktimePlannerCore.retainPlan(other,Date.now())||other.source!=='plan'||other.type!=='study'))local.tombstones=local.tombstones.filter(key=>key!==id);}
            const merged=window.BlanktimePlannerCore.merge(local,remote);
            if(remote&&!window.BlanktimeValue.equal(remote.prefs,base.prefs)){if(!window.BlanktimeValue.equal(item.payload.prefs,base.prefs)&&!window.BlanktimeValue.equal(item.payload.prefs,remote.prefs))throw Error('讀書時段設定有衝突，請先核對。');merged.prefs=remote.prefs;}
            merged.deadlines=window.BlanktimePlannerCore.mergeDeadlines(item.payload,remote,base);for(const key of ['academicMarks','calendarPrefs','uiPrefs','reminderPrefs']){const value=window.BlanktimePlannerCore.mergeSetting(item.payload,remote,key,base);if(value!==undefined)merged[key]=value;}return merged;
          }
          return item.payload;
        });
        if(token!==epoch)return;
        if(pending[key]?.version===item.version){delete pending[key];savePending();apply(row);if(item.kind==='course'){sweep();pruneChapterRecords();}}
        else if(item.kind==='progress'&&pending[key]){
          // A local edit may arrive while our reset is in flight. Its base is
          // now our acknowledged write, rather than the pre-reset generation.
          pending[key].baseGeneration=row.payload.generation||'initial';
          pending[key].baseRevision=row.revision;
          savePending();
        }else if(item.kind==='schedule'&&pending[key]){
          // The next local edit may have started while this schedule was saving.
          // Compare against our acknowledged local changes, retaining real remote conflicts.
          pending[key].baseState=item.payload;
          pending[key].baseRevision=row.revision;
          savePending();
        }else if(item.kind==='course'&&pending[key]){
          pending[key].baseCourse=row.payload;
          pending[key].baseRevision=row.revision;
          savePending();
        }
      }
      const left=Object.values(pending);notifyChanges();note(!left.length?'已同步':left.every(waiting)?'保存中・筆記約 10 秒內同步':'仍有變更待同步');
    }catch(e){if(token===epoch)note('尚未同步：'+e.message);}
    finally{if(token===epoch)flushing=false;}
  }
  window.addEventListener('blanktime:store-change',event=>{
    const {key,newValue,oldValue,source,owner}=event.detail;
    if(!ready||applying||source==='remote'||source==='internal'||owner!==user?.id)return;
    try {
      if(key==='blanktime:library:v1') {
        const lib=JSON.parse(newValue||'{"courses":{}}'),old=JSON.parse(oldValue||'{"courses":{}}');
        for(const [id,doc] of Object.entries(C.documents(lib)))if(!window.BlanktimeValue.equal(C.documents(old)[id],doc))queue('course',id,doc,{baseCourse:pending['course:'+id]?.baseCourse||C.documents(old)[id]||null});
      }
      if(key==='blanktime:planner:v1'&&newValue){
        const previous=pending['schedule:shared'],state=JSON.parse(newValue),before=JSON.parse(oldValue||'null')||window.BlanktimePlannerCore.blank();
        const protectPlanDeletes=[...new Set([...(previous?.protectPlanDeletes||[]),...(['chapter-delete','chapter-merge','chapter-merge-reset'].includes(source)?before.events.filter(e=>e.type==='study'&&e.source==='plan'&&state.tombstones.includes(e.id)&&!before.tombstones.includes(e.id)).map(e=>e.id):[])])];
        const changed=new Set(state.events.filter(e=>!window.BlanktimeValue.equal(e,before.events.find(row=>row.id===e.id))).map(e=>e.id));
        const autoExamIds=source==='exam-auto'?[...new Set([...(previous?.autoExamIds||[]),...changed])]: (previous?.autoExamIds||[]).filter(id=>!changed.has(id));
        queue('schedule','shared',state,{baseState:previous?.baseState||before,protectPlanDeletes,autoExamIds});
      }
      const progress=key.match(/^blanktime:learning:progress:([a-z0-9-]+)(:last)?$/);
      const metaId=key.match(/^blanktime:study-meta:([a-z0-9][a-z0-9:-]{0,159})$/)?.[1];
      if(progress||metaId){const id=progress?.[1]||metaId,completed=JSON.parse(store.getItem(pk(id))||'[]'),studyMeta=JSON.parse(store.getItem(sm(id))||'{}'),payload={completed,lastId:store.getItem(pk(id)+':last')};
        if(Object.keys(studyMeta).length)payload.studyMeta=studyMeta;
        queue('progress',id,payload,{defer:!!metaId&&notesOnly(oldValue,newValue),metaOnly:!!metaId&&(!pending['progress:'+id]||pending['progress:'+id].metaOnly===true),reset:source==='study-reset'||!!progress&&!progress[2]&&completed.length===0&&!['chapter-delete','chapter-merge','chapter-merge-reset'].includes(source)});
      }
      const mastery=key.match(/^blanktime:mastery:([a-z0-9-]+)$/);
      if(mastery){const current=JSON.parse(newValue||'{}'),base=JSON.parse(oldValue||'{}'),patch={};for(const id of new Set([...Object.keys(base),...Object.keys(current)]))if(base[id]!==current[id])patch[id]=Object.hasOwn(current,id)?current[id]:null;const prior=pending['mastery:'+mastery[1]];queue('mastery',mastery[1],current,{patch:{...(prior?.patch||{}),...patch},base:prior?.base||base});}
    }catch(e){note('本機內容已保留，尚未同步：'+e.message);}
  });
  let activation=0,resyncing=null;
  function backgroundSync(){
    if(resyncing)return resyncing;
    if(offlineIdentity&&navigator.onLine)void confirmIdentity();
    const work=pull().then(()=>flush());resyncing=work;const clear=()=>{if(resyncing===work)resyncing=null;};work.then(clear,clear);return work;
  }
  let activationWork=null,activationOwner=null;
  // recheck: 跳過「同一帳號只重新同步」的捷徑，用在離線身分連線後被判定失效時。
  function activate(session,recheck=false){
    const owner=session?.user?.id||null;
    if(activationWork&&activationOwner===owner&&!recheck)return activationWork;
    activationOwner=owner;const work=resolveIdentity(session,recheck);activationWork=work;
    const clear=()=>{if(activationWork===work){activationWork=null;activationOwner=null;}};work.then(clear,clear);return work;
  }
  function guardReader(reader,token){
    const guard=read=>async(...args)=>{
      if(token!==epoch)throw Error('帳號已切換');
      const rows=await read(...args);
      if(token!==epoch)throw Error('帳號已切換');
      return rows;
    };
    return {versions:guard(reader.versions),rows:guard(reader.rows)};
  }
  async function resolveIdentity(session,recheck=false){
    const serial=++activation,prevOwner=store.owner;
    // Supabase replays SIGNED_IN on tab focus; this is not an identity change.
    if(!recheck&&user?.id&&session?.user?.id===user.id&&prevOwner===user.id){if(session.user.email){user={...user,email:session.user.email};$('account-name').textContent=user.email;}await backgroundSync();return;}
    let nextUser=null;
    if(session){
      let verified;try{verified=await connection.client.auth.getUser();}catch(error){verified={error};}
      if(serial!==activation)return;
      if(!verified.error&&verified.data?.user){nextUser=verified.data.user;offlineIdentity=false;}
      // 連不上伺服器時先用這台裝置存的登入身分開本機那份資料，連線後再正式確認。
      else if(api.unreachable(verified.error)&&session.user?.id){nextUser={id:session.user.id,email:session.user.email||null};offlineIdentity=true;}
    }
    if(serial!==activation)return;
    const nextOwner=nextUser?.id||null;
    if(identityResolved&&prevOwner===nextOwner){if(nextUser)await backgroundSync();return;}
    const token=++epoch;identityResolved=false;ready=false;user=nextUser;pending={};flushing=false;forcedFlush=null;pulling=false;timerBusy=0;resyncing=null;
    repository().documents.clear();
    if(prevOwner!==nextOwner)store.setOwner(nextOwner);
    identityResolved=true;
    if(!nextUser){
      $('account-name').textContent='尚未登入';$('account-logout').hidden=true;$('account-migrate').hidden=true;
      if(prevOwner!==nextOwner)framesReload(true);
      note(session?'登入已失效，請重新登入':'訪客模式・僅存於此瀏覽器');return;
    }
    connection.repository=new api.Repository({owner:user.id,reader:connection.client.from?guardReader(api.createReader(connection.client),token):null,uuid:()=>crypto.randomUUID(),rpc:async(name,args)=>{
      if(token!==epoch)throw Error('帳號已切換');
      const result=await connection.client.rpc(name,args);
      if(token!==epoch)throw Error('帳號已切換');
      if(result.error)throw result.error;return result.data;
    }});
    $('account-name').textContent=user.email||'已登入';$('account-logout').hidden=false;$('account-migrate').hidden=false;
    if(prevOwner!==nextOwner)framesReload(true);
    try {pending=JSON.parse(store.getItem(pendingKey)||'{}');const rows=await repository().pull();if(token!==epoch)return;ready=true;applyRows(rows);notifyChanges();await flush(true);note(Object.keys(pending).length?'有變更待同步':'已同步');}
    catch(e){if(token!==epoch)return;ready=true;note(offlineIdentity||!navigator.onLine?'離線・使用本機資料，連線後同步':'雲端連線未完成，本機變更會保留待同步：'+e.message);notifyChanges();}
  }
  // 離線開啟時先信任本機身分；恢復連線後才向伺服器確認，失效或換人就照一般登入流程處理。
  let confirming=null;
  function confirmIdentity(){
    if(confirming||!offlineIdentity||!user)return confirming;
    const id=user.id;
    confirming=(async()=>{
      let verified;try{verified=await connection.client.auth.getUser();}catch(error){verified={error};}
      if(!offlineIdentity||user?.id!==id)return;
      if(!verified.error&&verified.data?.user?.id===id){offlineIdentity=false;user={...user,email:verified.data.user.email||user.email};$('account-name').textContent=user.email||'已登入';return;}
      if(api.unreachable(verified.error))return;
      offlineIdentity=false;await activate(verified.data?.user?{user:verified.data.user}:{user:{id}},true);
    })().finally(()=>{confirming=null;});
    return confirming;
  }
  window.BlanktimeCloudSession={
    get resolved(){return identityResolved;},get signedIn(){return !!user;},get ready(){return ready;},get email(){return user?.email||null;},get lastSync(){return lastSync;},async retry(){if(!navigator.onLine){note('離線・本機資料保留，請恢復連線後再試');return false;}note('同步中…');if(await pull()===false)return false;return await flush(true);},
    now(){return ready?repository().now():Date.now();},
    async transactTimer(update){
      if(!ready||!navigator.onLine)throw Error('共享計時需連線；請稍後再操作');
      const token=epoch;timerBusy++;note('計時同步中');
      try{
        const row=await repository().change('timer','shared',(remote,now)=>{if(token!==epoch)throw Error('帳號已切換');return update(remote,now);});
        if(token!==epoch)throw Error('帳號已切換');
        note('已同步');return copy(row.payload);
      }catch(e){note('計時未同步：'+e.message);throw e;}
      finally{if(token===epoch)timerBusy--;}
    }
  };
  $('sync-status').onclick=async()=>{if(!user){$('account-dialog').showModal();return;}const b=$('sync-status');b.disabled=true;try{await window.BlanktimeCloudSession.retry();}finally{b.disabled=false;}};
  $('account-open').onclick=()=>$('account-dialog').showModal();
  $('account-close').onclick=()=>$('account-dialog').close();
  $('account-login').onclick=async()=>{try{if(!providerReady)throw Error('Google 登入仍待完成服務設定');await connection.signIn();}catch(e){note(e.message);}};
  $('account-logout').onclick=async()=>{if(Object.keys(pending).length)await flush(true);if(Object.keys(pending).length){note('仍有資料未同步，請先按重新同步，或備份後再登出。');return;}try{await connection.signOut();}catch(e){note(e.message);}};
  $('account-retry').onclick=async()=>{await pull();await flush(true);};
  $('account-migrate').onclick=()=>{
    const guest=JSON.parse(store.guestItem('blanktime:library:v1')||'{"courses":{}}'),host=$('migration-preview');host.replaceChildren();
    let conflicts=0;const current=window.BlanktimeData.library();
    for(const pkg of Object.values(guest.courses)){const old=current.courses[pkg.courseId];const conflict=old&&(old.revision>pkg.revision||(old.revision===pkg.revision&&!window.BlanktimeValue.equal(old,pkg)));const p=document.createElement('p');p.textContent=pkg.title+(conflict?'：版本衝突，會保留雲端教材':'：可合併');host.append(p);if(conflict)conflicts++;}
    const guestSchedule=JSON.parse(store.guestItem('blanktime:planner:v1')||'null');if(guestSchedule){window.BlanktimePlannerCore.validate(guestSchedule);const p=document.createElement('p');p.textContent=`可合併 ${guestSchedule.events.length} 個事項與 ${guestSchedule.courses.length} 門固定課表。`;host.append(p);}
    const p=document.createElement('p');p.textContent='僅合併整理後的課程與學習進度，不上傳原始教材。已有共享番茄鐘時保留雲端倒數，歷史紀錄依計時 ID 合併。';host.append(p);$('migration-confirm').hidden=false;
  };
  $('migration-confirm').onclick=async()=>{
    if(!ready)return;
    try{
      const guest=JSON.parse(store.guestItem('blanktime:library:v1')||'{"courses":{}}');
      for(const pkg of Object.values(guest.courses)){
        window.BlanktimeValidate(pkg);const old=window.BlanktimeData.library().courses[pkg.courseId];
        if(old&&(old.revision>pkg.revision||(old.revision===pkg.revision&&!window.BlanktimeValue.equal(old,pkg))))continue;
        window.BlanktimeData.importPackage(pkg);
        const progress=JSON.parse(store.guestItem(pk(pkg.courseId))||'[]');const combined=[...new Set([...window.BlanktimeData.progress(pkg.courseId),...progress])];store.setItem(pk(pkg.courseId),JSON.stringify(combined));
        const guestMeta=JSON.parse(store.guestItem(sm(pkg.courseId))||'{}');
        window.BlanktimeData.updateStudyMeta(pkg.courseId,local=>window.BlanktimeStudyMeta.merge(local,guestMeta));
        const currentMastery=JSON.parse(store.getItem(mk(pkg.courseId))||'{}'),guestMastery=JSON.parse(store.guestItem(mk(pkg.courseId))||'{}');
        store.setItem(mk(pkg.courseId),JSON.stringify({...guestMastery,...currentMastery}));
        if(!store.getItem(pk(pkg.courseId)+':last')&&store.guestItem(pk(pkg.courseId)+':last'))store.setItem(pk(pkg.courseId)+':last',store.guestItem(pk(pkg.courseId)+':last'));
      }
      const oldTimer=JSON.parse(store.guestItem('window-seat-pomodoro-v1')||'null');
      if(oldTimer)await repository().change('timer','shared',(remote,now)=>{
        if(remote)return {...remote,records:api.mergeRecords(remote.records,oldTimer.records)};
        if(oldTimer.timer.status==='running'){oldTimer.timer.remaining=Math.max(0,oldTimer.timer.end-Date.now());oldTimer.timer.end=now+oldTimer.timer.remaining;}
        return oldTimer;
      });
      const guestSchedule=JSON.parse(store.guestItem('blanktime:planner:v1')||'null');
      if(guestSchedule){window.BlanktimePlannerCore.validate(guestSchedule);const row=await repository().change('schedule','shared',remote=>window.BlanktimePlannerCore.merge(guestSchedule,remote));apply(row);}
      $('migration-confirm').hidden=true;await flush();await pull();framesReload();
    }catch(e){note('合併尚未完成：'+e.message);}
  };
  async function start(){
    const callback=new URLSearchParams(location.search||'');
    const callbackError=callback.get('error_code')||callback.get('error');
    const callbackNote=/bad_oauth_state|flow_state_expired|flow_state_not_found/.test(callbackError||'')
      ?'登入授權已逾時，請重新按「使用 Google 登入」並完成帳號選擇。'
      :'Google 登入未完成，請重新按「使用 Google 登入」。';
    try{
      const response=await fetch('cloud/config.json');if(!response.ok)throw Error('雲端設定尚未完成');const config=await response.json();
      if(location.origin+location.pathname!==config.redirectUrl){identityResolved=true;note('本機預覽模式・未連接雲端');$('account-login').textContent='請在正式網站登入';return;}
      connection=await api.connect(config);
      // 離線時查不到登入設定，不能因此擋住開啟本機資料。
      let reached=true;
      try{const settings=await fetch(config.supabaseUrl+'/auth/v1/settings',{headers:{apikey:config.publishableKey}});const provider=await settings.json();providerReady=provider.external?.google===true;}
      catch(e){if(!api.unreachable(e))throw e;reached=false;}
      $('account-login').disabled=!providerReady;$('account-login').textContent=providerReady?'使用 Google 登入':reached?'Google 登入設定中':'離線・連線後可登入';
      let session=null;
      try{const {data,error}=await connection.client.auth.getSession();if(error)throw error;session=data.session;}
      catch(e){if(!api.unreachable(e))throw e;}
      if(!session&&(!reached||!navigator.onLine))session=api.storedSession(localStorage,'blanktime:auth:v1');
      await activate(session);
      connection.client.auth.onAuthStateChange((event,session)=>{if(event==='INITIAL_SESSION'||event==='TOKEN_REFRESHED')return;setTimeout(()=>{if(event!=='SIGNED_OUT'&&user&&session?.user?.id===user.id&&ready&&(!activationWork||activationOwner===user.id)){if(session.user.email){user={...user,email:session.user.email};$('account-name').textContent=user.email;}void backgroundSync().catch(e=>note(e.message));}else void activate(event==='SIGNED_OUT'?null:session).catch(e=>note(e.message));},0);});
      if(!providerReady)$('account-setup-note').textContent='私人資料庫已連接，Google 授權設定尚未完成。現在仍可用訪客模式。';
      if(callbackError)note(callbackNote);
    }catch(e){note(callbackError?callbackNote:'同步未啟用：'+e.message);}
  }
  window.addEventListener('online',()=>{void Promise.resolve(confirmIdentity()).then(()=>backgroundSync()).then(()=>flush(true));});
  window.addEventListener('offline',()=>note('離線・課程可閱讀，共享計時暫時無法操作'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush(true);else void backgroundSync();});
  setInterval(()=>{if(!document.hidden)void backgroundSync();},5000);
  void start();
})();
