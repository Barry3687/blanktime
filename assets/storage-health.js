// 本機空間用量與備份提醒的判斷規則（不碰畫面，可在 Node 測試）。
(function (scope) {
  'use strict';
  const DAY=86400000;
  // 瀏覽器多以約 500 萬字元為上限（字元以 UTF-16 計）；只是估算，各瀏覽器略有不同。
  const LIMIT=5*1024*1024;
  // 不屬於任何帳號、清掉也只會重新下載或重新登入的共用快取。
  const SHARED=['blanktime:auth:v1','blanktime:appearance:v1','blanktime:holiday-cache:v1','blanktime:holidays','blanktime:weather-cache:v1','blanktime:storage-warned'];
  const GROUPS=[
    ['教材',['blanktime:library:v1']],
    ['學習紀錄與筆記',['blanktime:learning:progress:','blanktime:mastery:','blanktime:study-meta:','blanktime:quiz-state:','blanktime:review-draft:','blanktime:recent-courses:v1','blanktime:active-course:v1']],
    ['行程與課表',['blanktime:planner:v1','blanktime:event-draft:v1','blanktime:weekly-mode:v1','blanktime:reminders-fired:v1','blanktime:focus-target:v1']],
    ['番茄鐘',['window-seat-pomodoro-v1']],
    ['待同步的變更',['blanktime:sync:pending:v1']]
  ];
  const ORDER=[...GROUPS.map(([label])=>label),'其他','訪客資料','其他帳號','共用快取','同網域其他網站'];
  function groupOf(key){
    for(const [label,prefixes] of GROUPS)if(prefixes.some(p=>key.startsWith(p)))return label;
    return '其他';
  }
  // storage 只需 length、key(i)、getItem(key)；owner 為目前帳號 ID，訪客為 null。
  function usage(storage,owner=null){
    const own=owner?'blanktime:user:'+owner+':':null,sizes=new Map();let used=0;
    for(let i=0;i<storage.length;i++){
      const key=storage.key(i);if(key===null)continue;
      const size=key.length+(storage.getItem(key)||'').length;used+=size;
      let label;
      if(SHARED.some(p=>key.startsWith(p)))label='共用快取';
      else if(key.startsWith('blanktime:user:'))label=own&&key.startsWith(own)?groupOf(key.slice(own.length)):'其他帳號';
      else if(key.startsWith('blanktime:')||key.startsWith('window-seat-'))label=own?'訪客資料':groupOf(key);
      else label='同網域其他網站';
      sizes.set(label,(sizes.get(label)||0)+size);
    }
    const rows=ORDER.filter(label=>sizes.get(label)>0).map(label=>({label,size:sizes.get(label)}));
    return {used,limit:LIMIT,ratio:used/LIMIT,rows};
  }
  function format(size){
    const mb=size/(1024*1024);
    if(mb>=0.1)return mb.toFixed(1)+' MB';
    return Math.max(1,Math.round(size/1024))+' KB';
  }
  // 訪客資料只在這台裝置，7 天提醒；登入者雲端已有一份，30 天提醒。
  function backupDue({now,last,since,signedIn,hasData}){
    if(!hasData)return false;
    const from=Number(last)||Number(since);if(!from)return false;
    return now-from>=(signedIn?30:7)*DAY;
  }
  function daysAgo(at,now){return Math.max(0,Math.floor((now-at)/DAY));}
  // 依使用者時區的日期，用來做「一天最多提醒一次」。
  function today(now){const d=new Date(now);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
  function isQuota(error){
    return !!error&&(error.name==='QuotaExceededError'||error.name==='NS_ERROR_DOM_QUOTA_REACHED'||error.code===22||error.code===1014);
  }
  const api={LIMIT,usage,format,backupDue,daysAgo,today,isQuota};
  scope.BlanktimeStorageHealth=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
