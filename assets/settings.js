(() => {
  'use strict';
  const $=id=>document.getElementById(id),S=window.BlanktimeStore,D=window.BlanktimeData,C=window.BlanktimeCourseState,P=window.BlanktimePlannerCore,B=window.BlanktimeBackup;
  const prefKey='blanktime:preferences:v1',pk=id=>'blanktime:learning:progress:'+id,mk=id=>'blanktime:mastery:'+id;
  const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  const action=(text,fn)=>{const b=node('button',text);b.type='button';b.onclick=fn;return b;};
  const status=text=>{$('settings-status').textContent=text;};let restoreDraft=null,restoreBase=null;
  function preferences(){let raw=S.getItem(prefKey);if(!window.BlanktimeCloudSession?.resolved)try{raw=localStorage.getItem('blanktime:appearance:v1')||raw;}catch{}return {font:'standard',reduced:false,importCollapsed:false,theme:'dusk',...JSON.parse(raw||'{}')};}
  function cacheAppearance(p){try{localStorage.setItem('blanktime:appearance:v1',JSON.stringify({theme:window.BlanktimeThemes.get(p.theme).id,font:p.font==='large'?'large':'standard',reduced:p.reduced===true}));}catch{}}
  function syncAppearance(){try{const u=window.BlanktimePlanner?.read()?.uiPrefs,local=JSON.parse(S.getItem(prefKey)||'{}');if(u&&u.updatedAt>(local.updatedAt||0)){S.setItem(prefKey,JSON.stringify({...local,...u}),'remote');cacheAppearance(u);}}catch{}}
  function saveAppearance(changes){const value={...preferences(),...changes,updatedAt:Math.max(Date.now(),(window.BlanktimePlanner.read().uiPrefs?.updatedAt||0)+1)};const state=window.BlanktimePlanner.read();state.uiPrefs={theme:value.theme,font:value.font,reduced:value.reduced,updatedAt:value.updatedAt};P.validate(state);window.BlanktimePlanner.replace(state);S.setItem(prefKey,JSON.stringify(value));apply();}
  function apply(){syncAppearance();
    const p=preferences();window.BlanktimeThemes.apply(document,p.theme);document.documentElement.classList.toggle('reduce-motion',p.reduced);document.documentElement.classList.toggle('reading-large',p.font==='large');cacheAppearance(p);
    $('import-storage-note').textContent=window.BlanktimeCloudSession?.signedIn?'整理後的教材與進度會同步至雲端帳號；原始教材不上傳。':'訪客資料僅存於此瀏覽器；原始教材不上傳。';
  }
  function renderTrash(){
    const rows=Object.values(D.library().trash);$('trash-count').textContent=rows.length;const host=$('trash-list');host.replaceChildren();
    if(!rows.length)host.append(node('p','垃圾桶是空的。'));
    for(const doc of rows){const box=document.createElement('article');box.className='trash-item';box.append(node('h3',doc.title),node('p','刪除於 '+new Date(doc.deletedAt).toLocaleDateString('zh-TW')+'・剩餘 '+Math.max(0,Math.ceil((doc.purgeAt-Date.now())/C.DAY))+' 天'));
      const actions=node('div','');actions.className='dialog-actions';box.append(actions);actions.append(action('還原課程',()=>{try{D.lifecycle(doc.courseId,'restore');status('課程、進度與熟悉度已還原。');}catch(e){status(e.message);}}),action('立即永久刪除',async()=>{if(!await BlanktimeDialogs.ask('永久清除「'+doc.title+'」及其理解進度、熟悉度？此操作無法還原。'))return;try{D.lifecycle(doc.courseId,'purge');status('已永久清除；登入時會同步清除標記。');}catch(e){status(e.message);}}));host.append(box);
    }
  }
  function syncInfo(){const cloud=window.BlanktimeCloudSession;$('settings-account').textContent=cloud?.signedIn?'登入帳號：'+cloud.email:'訪客模式';$('settings-sync-time').textContent='最後同步：'+(cloud?.lastSync?new Date(cloud.lastSync).toLocaleString('zh-TW'):'尚未同步');$('settings-cache').textContent='此帳號有 '+S.keys().length+' 個本機快取項目。訪客資料與各帳號分開保存；原始教材只在頁面記憶體預覽。';}
  // 本機空間與備份紀錄（備份時間只記在這台裝置、依帳號分開）。
  const H=window.BlanktimeStorageHealth,LAST='blanktime:backup:last',SINCE='blanktime:backup:since',REMINDED='blanktime:backup:reminded',WARNED='blanktime:storage-warned';
  let persisted=null,remindedOwner,storageTimer,fullShownAt=0;
  const offer=(text,label,run)=>window.BlanktimeLearningUI?.toast(text,{action:{label,run}});
  const openBackup=()=>open('backup');
  function hasData(){const plan=window.BlanktimePlanner.read();return Object.keys(C.documents(D.library())).length>0||plan.events.length>0||plan.courses.length>0;}
  function renderStorage(){
    const now=Date.now(),last=Number(S.getItem(LAST))||0,days=H.daysAgo(last,now);
    $('settings-backup-last').textContent=last?'這台裝置上次備份：'+new Date(last).toLocaleDateString('zh-TW')+'（'+(days?days+' 天前':'今天')+'）':'這台裝置尚未匯出過備份。';
    const u=H.usage(localStorage,S.owner),list=$('settings-storage-rows');
    $('settings-storage-total').textContent='已用約 '+H.format(u.used)+'／'+H.format(u.limit)+'（'+Math.round(u.ratio*100)+'%，估算）';
    $('settings-storage-total').classList.toggle('storage-high',u.ratio>=0.8);
    list.replaceChildren(...u.rows.flatMap(row=>[node('dt',row.label),node('dd',H.format(row.size))]));
    $('settings-storage-persist').textContent=persisted===true?'瀏覽器已同意長期保留這個網站的資料。':persisted===false?'瀏覽器未保證保留資料；空間不足或太久沒開時可能被清除，請定期備份。':'';
  }
  function checkStorage(){
    try{const u=H.usage(localStorage,S.owner),day=H.today(Date.now());if(u.ratio<0.8||localStorage.getItem(WARNED)===day)return;
      offer('本機空間已用 '+Math.round(u.ratio*100)+'%，建議先匯出備份。','查看空間',openBackup);localStorage.setItem(WARNED,day);}catch{}
  }
  function checkBackup(){
    const owner=S.owner;if(remindedOwner===owner)return;remindedOwner=owner;
    try{
      if(!hasData())return;const now=Date.now(),signedIn=!!window.BlanktimeCloudSession?.signedIn;
      if(!S.getItem(SINCE))S.setItem(SINCE,String(now),'internal');
      if(!H.backupDue({now,last:S.getItem(LAST),since:S.getItem(SINCE),signedIn,hasData:true}))return;
      const day=H.today(now);if(S.getItem(REMINDED)===day)return;S.setItem(REMINDED,day,'internal');
      const last=Number(S.getItem(LAST));
      offer((last?'已 '+H.daysAgo(last,now)+' 天沒有備份':'這台裝置還沒備份過')+(signedIn?'；雲端有一份，本機再存一份更保險。':'；訪客資料只存在這個瀏覽器。'),'匯出備份',exportBackup);
    }catch{}
  }
  async function keepData(){
    try{const s=navigator.storage;if(!s?.persisted)return;persisted=await s.persisted();if(!persisted&&s.persist&&hasData())persisted=await s.persist();}catch{}
    if($('settings-dialog').open)renderStorage();
  }
  function open(tab='backup'){
    D.expire();renderTrash();syncInfo();apply();renderStorage();
    for(const b of document.querySelectorAll('[data-setting]'))b.setAttribute('aria-selected',String(b.dataset.setting===tab));
    for(const panel of document.querySelectorAll('[data-settings-panel]'))panel.hidden=panel.dataset.settingsPanel!==tab;
    const p=window.BlanktimePlanner.read().prefs;$('pref-day-start').value=P.time(p.dayStart);$('pref-day-end').value=P.time(p.dayEnd%1440);$('pref-max').value=p.maxStudyMinutes;$('pref-theme').value=window.BlanktimeThemes.get(preferences().theme).id;$('pref-font').value=preferences().font;$('pref-reduced').checked=preferences().reduced;$('pref-day-end-note').textContent=p.dayEnd>=1440?'結束於隔天凌晨':'當日結束';
    if(!$('settings-dialog').open)$('settings-dialog').showModal();
  }
  function snapshot(){
    const library=D.library(),progress={},mastery={},lastPositions={},studyMeta={};
    for(const [id,doc] of Object.entries(C.documents(library)))if(C.status(doc)!=='purged'){progress[id]=D.progress(id);mastery[id]=JSON.parse(S.getItem(mk(id))||'{}');lastPositions[id]=S.getItem(pk(id)+':last');const meta=D.studyMeta(id);if(Object.keys(meta).length)studyMeta[id]=meta;}
    const timer=JSON.parse(S.getItem('window-seat-pomodoro-v1')||'null');
    for(const row of window.BlanktimeLearningUI.catalog()){
      const notes=!row.material&&D.studyMeta(row.courseId).courseNotes;
      if(notes&&!library.removed[row.courseId]&&!studyMeta[row.courseId])studyMeta[row.courseId]={courseNotes:notes};
    }
    return {format:'blanktime.backup/v2',createdAt:Date.now(),library,progress,mastery,lastPositions,...(Object.keys(studyMeta).length?{studyMeta}:{}),schedule:window.BlanktimePlanner.read(),timerRecords:B.records(timer?.records||[]),preferences:preferences()};
  }
  function snapshotKey(){const b=snapshot();delete b.createdAt;return window.BlanktimeValue.canonical(b);}
  for(const t of window.BlanktimeThemes.themes){const o=node('option',t.name+'（'+(t.scheme==='dark'?'深色':'淺色')+'）');o.value=t.id;$('pref-theme').append(o);}
  $('pref-theme').onchange=()=>{try{saveAppearance({theme:$('pref-theme').value});status('外觀已保存。');}catch(e){status(e.message);}};
  for(const id of ['pref-font','pref-reduced'])$(id).onchange=()=>{try{saveAppearance({font:$('pref-font').value,reduced:$('pref-reduced').checked});status('閱讀偏好已保存並準備同步。');}catch(e){status(e.message);}};
  $('settings-open').onclick=()=>open();$('settings-close').onclick=()=>$('settings-dialog').close();
  document.querySelectorAll('[data-setting]').forEach(b=>b.onclick=()=>open(b.dataset.setting));
  $('preferences-form').onsubmit=e=>{e.preventDefault();try{const prefs={dayStart:P.minutes($('pref-day-start').value),dayEnd:P.dayEnd(P.minutes($('pref-day-start').value),$('pref-day-end').value),maxStudyMinutes:Number($('pref-max').value)};const check=P.blank();check.prefs=prefs;P.validate(check);window.BlanktimePlanner.setPreferences(prefs);$('plan-day-start').value=P.time(prefs.dayStart);$('plan-day-end').value=P.time(prefs.dayEnd%1440);$('plan-max').value=prefs.maxStudyMinutes;saveAppearance({font:$('pref-font').value,reduced:$('pref-reduced').checked});status('已儲存偏好。');}catch(error){status(error.message);}};
  function exportBackup(){try{D.expire();const data=snapshot();B.validate(data,window.BlanktimeValidate);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='blanktime-backup-v2.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);try{S.setItem(LAST,String(Date.now()),'internal');}catch{}status('已匯出完整備份。請妥善保存私人教材。');renderStorage();return true;}catch(e){status('備份失敗：'+e.message);window.BlanktimeLearningUI?.toast('備份失敗：'+e.message);return false;}}
  $('settings-export').onclick=()=>exportBackup();
  $('settings-backup-file').onchange=()=>{restoreDraft=null;$('settings-restore-confirm').hidden=true;};
  $('settings-restore-check').onclick=async()=>{restoreDraft=null;$('settings-restore-confirm').hidden=true;try{const file=$('settings-backup-file').files[0];if(!file||file.size>25*1024*1024)throw Error('請選擇 25 MB 以下的備份 JSON');const backup=JSON.parse(await file.text());restoreBase=snapshotKey();restoreDraft=B.merge(snapshot(),backup,window.BlanktimeValidate);$('settings-backup-preview').textContent='可合併 '+Object.keys(backup.library.courses).length+' 門課程。既有進度保留，垃圾桶與永久清除狀態不會被舊備份取消；番茄鐘只合併紀錄。';$('settings-restore-confirm').hidden=false;}catch(e){status('未還原：'+e.message);}};
  $('settings-restore-confirm').onclick=async()=>{if(!restoreDraft)return;try{
    if(restoreBase!==snapshotKey())throw Error('資料已改變，請重新檢查備份');
    const b=restoreDraft,entries=[['blanktime:library:v1',JSON.stringify(b.library)],['blanktime:planner:v1',JSON.stringify(b.schedule)], [prefKey,JSON.stringify(b.preferences)]];
    for(const [id,progress] of Object.entries(b.progress)){if(b.library.removed?.[id])continue;entries.push([pk(id),JSON.stringify(progress)],[mk(id),JSON.stringify(b.mastery[id]||{})]);if(b.lastPositions[id])entries.push([pk(id)+':last',b.lastPositions[id]]);}
    for(const [id,meta] of Object.entries(b.studyMeta||{}))entries.push(['blanktime:study-meta:'+id,JSON.stringify(meta)]);
    for(const id of Object.keys(b.library.removed||{}))entries.push([pk(id),null],[pk(id)+':last',null],[mk(id),null],['blanktime:study-meta:'+id,null]);
    S.batch(entries);D.expire();window.dispatchEvent(new Event('blanktime:library-refresh'));apply();
    const mergeTimer=remote=>{const local=JSON.parse(S.getItem('window-seat-pomodoro-v1')||'null');const out=remote||local;if(!out)throw Error('番茄鐘尚未載入，請重新檢查備份後再試');return {...out,records:B.records([...(out.records||[]),...b.timerRecords])};};
    const timer=window.BlanktimeCloudSession?.signedIn?await window.BlanktimeCloudSession.transactTimer(mergeTimer):mergeTimer(null);
    S.setItem('window-seat-pomodoro-v1',JSON.stringify(timer),'remote');restoreDraft=null;$('settings-restore-confirm').hidden=true;status('完整備份已合併還原，原倒數與既有進度保留。');
  }catch(e){status('還原尚未全部完成，本機資料保留：'+e.message);}};
  $('settings-reload').onclick=()=>location.reload();
  $('settings-sync-now').onclick=async()=>{await window.BlanktimeCloudSession?.retry();syncInfo();};
  $('settings-material-prompt').onclick=async()=>{window.BlanktimeMaterialWizard?.useCourse(window.BlanktimeLearningUI?.promptCourseId?.()||'');const ok=await $('copy-prompt').onclick();status(ok?'目前課程的專屬指令已複製。':'剪貼簿受限，請至「加入教材 → 預覽指令與格式參考」手動複製。');};
  $('settings-course-prompt').onclick=()=>{$('planner-prompt').click();status('課表整理指令已複製；若剪貼簿受限可到課表匯入視窗查看文字。');};
  window.addEventListener('blanktime:library-refresh',()=>{renderTrash();apply();});window.addEventListener('blanktime:sync-state',()=>{syncInfo();apply();});
  window.addEventListener('blanktime:store-change',e=>{if(e.detail.key==='blanktime:planner:v1'){syncAppearance();apply();}if(e.detail.key===prefKey){try{cacheAppearance(JSON.parse(e.detail.newValue||'{}'));}catch{}apply();}});
  const endNote=()=>{$('pref-day-end-note').textContent=P.dayEnd(P.minutes($('pref-day-start').value),$('pref-day-end').value)>=1440?'結束於隔天凌晨':'當日結束';};$('pref-day-start').addEventListener('change',endNote);$('pref-day-end').addEventListener('change',endNote);
  window.addEventListener('blanktime:planner-updated',apply);
  window.addEventListener('blanktime:store-change',()=>{clearTimeout(storageTimer);storageTimer=setTimeout(checkStorage,2000);});
  // 延後一拍：呼叫端常把錯誤寫進自己的提示，這則帶按鈕的要蓋在最上面。
  window.addEventListener('blanktime:storage-full',()=>{if(Date.now()-fullShownAt<10000)return;fullShownAt=Date.now();setTimeout(()=>offer('本機空間已滿，剛才的變更沒有存到。','查看空間',openBackup),0);});
  // 等帳號身分確定後才判斷，避免登入中被當成訪客提醒；連不上雲端時 15 秒後照訪客處理。
  window.addEventListener('blanktime:sync-state',()=>{if(window.BlanktimeCloudSession?.resolved)setTimeout(checkBackup,3000);});
  setTimeout(checkBackup,15000);setTimeout(checkStorage,3000);setTimeout(keepData,2000);
  window.BlanktimeSettings={open,snapshot,exportBackup,remindBackup(){remindedOwner=undefined;checkBackup();}};D.expire();apply();renderTrash();
})();
