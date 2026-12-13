(async()=>{
  'use strict';
  const status=document.getElementById('result'),frame=document.getElementById('app');
  if(!['127.0.0.1','localhost'].includes(location.hostname)){status.textContent='只允許本機測試。';return;}
  const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),assert=(value,message)=>{if(!value)throw Error(message);};
  const until=async(fn,what='畫面更新')=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,30));}throw Error('等待'+what+'逾時');};
  const w=frame.contentWindow;await until(()=>w.BlanktimeSettings&&w.BlanktimeThemes&&w.BlanktimeCloudSession?.resolved);
  const d=w.document,ls=w.localStorage,keys=['blanktime:appearance:v1','blanktime:backup:last','blanktime:backup:since','blanktime:backup:reminded','blanktime:storage-warned','blanktime:planner:v1'];
  const saved=Object.fromEntries(keys.map(k=>[k,ls.getItem(k)]));
  // 對比：文字色對最近一層不透明背景（含彈窗本身）。
  const rgb=value=>{const m=value.match(/[\d.]+/g)?.map(Number)||[0,0,0,0];return {c:m.slice(0,3),a:m.length>3?m[3]:1};};
  const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;});return 0.2126*r+0.7152*g+0.0722*b;};
  const ratio=el=>{let node=el,bg=null;while(node&&node.nodeType===1){const c=rgb(w.getComputedStyle(node).backgroundColor);if(c.a>0.9){bg=c.c;break;}node=node.parentElement;}
    bg??=rgb(w.getComputedStyle(d.body).backgroundColor).c;const fg=rgb(w.getComputedStyle(el).color).c,[a,b]=[lum(fg),lum(bg)].sort((x,y)=>y-x);return (a+0.05)/(b+0.05);};
  try{
    // 有資料、這台裝置 8 天前開始用且沒備份：訪客提醒出現並可直接開啟匯出。
    if(!w.BlanktimePlanner.read().events.length)assert(w.BlanktimePlanner.mutate(s=>{s.events.push({id:'storage-health-test',title:'空間驗收事項',type:'task',source:'user',date:'2031-12-20',start:'10:00',end:'11:00',importance:50});}),'無法建立測試事項：'+d.getElementById('planner-status').textContent);
    ls.setItem('blanktime:backup:since',String(Date.now()-8*86400000));ls.removeItem('blanktime:backup:last');ls.removeItem('blanktime:backup:reminded');
    w.BlanktimeSettings.remindBackup();const toast=d.getElementById('library-status');
    await until(()=>!toast.hidden&&/還沒備份過/.test(toast.textContent),'備份提醒（事項 '+w.BlanktimePlanner.read().events.length+'、課表 '+w.BlanktimePlanner.read().courses.length+'、提示「'+toast.textContent+'」、hidden '+toast.hidden+'、reminded '+ls.getItem('blanktime:backup:reminded')+'）');
    const button=toast.querySelector('button');assert(button?.textContent==='匯出備份','提醒沒有匯出按鈕');
    w.BlanktimeSettings.remindBackup();await wait();assert(ls.getItem('blanktime:backup:reminded'),'沒有記下今天已提醒');
    toast.hidden=true;w.BlanktimeSettings.remindBackup();await wait();assert(toast.hidden,'同一天重複提醒');
    // 空間滿：帶「查看空間」，按下開到備份分頁。
    w.dispatchEvent(new w.Event('blanktime:storage-full'));await until(()=>!toast.hidden&&/空間已滿/.test(toast.textContent),'空間已滿提示');
    toast.querySelector('button').click();await until(()=>d.getElementById('settings-dialog').open,'設定視窗');
    assert(!d.querySelector('[data-settings-panel=backup]').hidden,'沒有開到備份分頁');
    assert(/尚未匯出過備份/.test(d.getElementById('settings-backup-last').textContent),'未備份狀態文字錯誤');
    assert(/已用約 .+／5\.0 MB（\d+%，估算）/.test(d.getElementById('settings-storage-total').textContent),'用量文字錯誤：'+d.getElementById('settings-storage-total').textContent);
    const labels=[...d.querySelectorAll('#settings-storage-rows dt')].map(e=>e.textContent);assert(labels.includes('行程與課表'),'缺少分項：'+labels.join('、'));
    // 匯出成功後記下今天（headless 不會真的存檔）。
    d.getElementById('settings-export').click();await until(()=>/今天/.test(d.getElementById('settings-backup-last').textContent),'備份時間');
    let checks=0;
    for(const width of ['100%','390px']){frame.style.width=width;await wait();
      for(const theme of w.BlanktimeThemes.themes){w.BlanktimeThemes.apply(d,theme.id);await wait();
        const tag=theme.id+' '+width;
        {const cw=w.innerWidth,wide=[...d.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>cw+1&&e.getClientRects().length).slice(0,6).map(e=>e.tagName+'#'+e.id+'.'+String(e.className).slice(0,30)+'='+Math.round(e.getBoundingClientRect().right));assert(d.documentElement.scrollWidth<=w.innerWidth,tag+' 整頁橫向溢出 '+d.documentElement.scrollWidth+'>'+cw+'：'+wide.join(' '));}
        const panel=d.querySelector('[data-settings-panel=backup]');assert(panel.scrollWidth<=panel.clientWidth+1,tag+' 備份分頁橫向溢出');
        for(const el of [d.getElementById('settings-backup-last'),d.getElementById('settings-storage-total'),...d.querySelectorAll('#settings-storage-rows dt,#settings-storage-rows dd')]){
          const r=ratio(el);assert(r>=4.5,tag+' 「'+el.textContent+'」對比 '+r.toFixed(2));checks++;}
        const rows=d.getElementById('settings-storage-rows').getBoundingClientRect();assert(rows.right<=panel.getBoundingClientRect().right+1,tag+' 用量列超出');
      }
    }
    status.textContent='PASS：訪客 7 天備份提醒與一天一次、空間已滿提示直達備份分頁、上次備份與分項用量、匯出後記錄今天／'+w.BlanktimeThemes.themes.length+' 主題 × 桌面及 390px 零溢出、'+checks+' 處文字對比 ≥ 4.5；測試資料已還原。';
  }catch(e){status.textContent='FAIL：'+e.message;console.error(e);}
  finally{
    frame.style.width='100%';d.getElementById('settings-dialog').close();
    for(const [k,v] of Object.entries(saved)){if(k==='blanktime:planner:v1')continue;if(v===null)ls.removeItem(k);else ls.setItem(k,v);}
    if(saved['blanktime:planner:v1']===null||!JSON.parse(saved['blanktime:planner:v1']||'{}').events?.length)try{w.BlanktimePlanner.mutate(s=>{s.events=s.events.filter(e=>e.id!=='storage-health-test');});}catch{}
    const appearance=saved['blanktime:appearance:v1'];w.BlanktimeThemes.apply(d,appearance?JSON.parse(appearance).theme:'dusk');
  }
})();
