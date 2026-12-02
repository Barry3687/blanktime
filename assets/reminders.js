(() => {
  'use strict';
  const $=id=>document.getElementById(id),P=BlanktimePlannerCore,R=BlanktimeRemindersCore;
  const S=BlanktimeStore,planner=BlanktimePlanner,key='blanktime:reminders-fired:v1';
  const local=Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const supported=()=>typeof window.Notification==='function'&&typeof Notification.requestPermission==='function';
  const permitted=()=>supported()&&Notification.permission==='granted';
  function notify(title,body,tag){
    try{const n=new Notification(title,{body,tag});n.onclick=()=>{window.focus();n.close();};return true;}catch{return false;}
  }
  function fired(now){
    try{return Object.fromEntries(Object.entries(JSON.parse(S.getItem(key)||'{}')).filter(([,at])=>Number.isFinite(at)&&now-at<7*86400000));}catch{return {};}
  }
  function save(rows){try{S.setItem(key,JSON.stringify(rows),'internal');}catch{}}
  function poll(){
    const state=planner.read(),prefs=P.reminderPrefs(state.reminderPrefs),now=Date.now();
    if(!prefs.enabled||!permitted())return;
    const rows=fired(now);
    for(const item of R.dueNotifications(state,now,new Set(Object.keys(rows))))if(notify(item.event.title,'台北時間 '+local.format(item.at),item.key))rows[item.key]=now;
    save(rows);
  }
  const dialog=$('reminder-dialog'),form=$('reminder-form');
  function permissionStatus(message=''){
    $('reminder-permission').textContent=message||(!supported()?'此瀏覽器不支援桌面通知':({default:'尚未授權',granted:'已允許桌面通知',denied:'已封鎖，請至瀏覽器的網站設定調整'})[Notification.permission]);
    $('reminder-test').disabled=!supported();
  }
  function open(){
    const prefs=P.reminderPrefs(planner.read().reminderPrefs);
    for(const [name,value] of Object.entries(prefs)){const input=form.elements[name];if(!input)continue;if(typeof value==='boolean')input.checked=value;else input.value=value;}
    $('reminder-error').textContent='';permissionStatus();
    if($('settings-dialog').open)$('settings-dialog').close();dialog.showModal();
  }
  $('reminder-close').onclick=()=>dialog.close();
  const shortcut=document.createElement('button');shortcut.type='button';shortcut.textContent='提醒與通知';shortcut.onclick=open;
  document.querySelector('[data-settings-panel="preferences"] .dialog-actions')?.append(shortcut);
  $('reminder-test').onclick=async()=>{
    if(!supported())return;
    try{
      const result=await Notification.requestPermission();
      if(result==='granted'){form.elements.enabled.checked=true;permissionStatus(notify('留白日程桌面提醒','這是一則測試通知。','blanktime-test')?'已允許桌面通知，儲存提醒偏好後正式啟用。':'已授權，這個裝置目前無法顯示桌面通知。');}
      else permissionStatus();
    }catch{permissionStatus('瀏覽器無法開啟桌面通知，可使用行事曆匯入。');}
  };
  form.onsubmit=e=>{
    e.preventDefault();
    try{
      const prefs=P.reminderPrefs();
      for(const input of form.elements)if(Object.hasOwn(prefs,input.name))prefs[input.name]=input.type==='checkbox'?input.checked:input.valueAsNumber;
      const next=planner.read();prefs.updatedAt=Math.max(Date.now(),(next.reminderPrefs?.updatedAt||0)+1);next.reminderPrefs=P.reminderPrefs(prefs);planner.replace(next);
      dialog.close();poll();
    }catch(error){$('reminder-error').textContent=error.message;}
  };
  window.addEventListener('message',e=>{
    const m=e.data,now=Date.now();
    if(e.origin!==location.origin||e.source!==$('pomodoro-frame')?.contentWindow||m?.type!=='blanktime:pomodoro-finished'||!['focus','break'].includes(m.phase)||!Number.isFinite(m.at)||m.at>now||now-m.at>7*86400000)return;
    const prefs=P.reminderPrefs(planner.read().reminderPrefs);
    if(!prefs.enabled||!prefs.pomodoroEnabled||!permitted())return;
    const rows=fired(now),id='pomodoro:'+m.phase+':'+m.at;
    if(!rows[id]&&notify(m.phase==='focus'?'專注完成！休息一下吧':'休息結束，準備好再出發','留白日程番茄鐘',id)){rows[id]=now;save(rows);}
  });
  document.addEventListener('visibilitychange',poll);
  window.addEventListener('blanktime:planner-updated',poll);
  setInterval(poll,30000);poll();
})();
