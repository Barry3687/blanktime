(async()=>{
  'use strict';
  const status=document.getElementById('result'),frame=document.getElementById('app');
  if(!['127.0.0.1','localhost'].includes(location.hostname)){status.textContent='只允許本機測試。';return;}
  const assert=(value,message)=>{if(!value)throw Error(message);};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(fn,what)=>{for(let i=0;i<400;i++){try{if(await fn())return;}catch{}await sleep(50);}throw Error('等待'+what+'逾時');};
  // 由測試執行器真的關掉／打開預覽伺服器。
  const server=async want=>{window.__btServerState='';window.__btServer=want;await until(()=>window.__btServerState,'伺服器'+want);assert(window.__btServerState===(want==='stop'?'stopped':'started'),'執行器無法切換伺服器（'+window.__btServerState+'），請用 node scripts/run-browser-tests.cjs 執行');};
  const load=async src=>{frame.src=src;await until(()=>{const w=frame.contentWindow;return w.document.readyState==='complete'&&w.BlanktimePlanner&&w.BlanktimeSettings&&w.document.querySelector('#month-grid .calendar-cell');},'正常入口載入');return frame.contentWindow;};
  const cleanup=async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())if(k.startsWith('blanktime-'))await caches.delete(k);};
  let stopped=false;
  try{
    await cleanup();
    const source=await (await fetch('../sw.js',{cache:'no-store'})).text(),list=JSON.parse(source.match(/const PRECACHE = (\[[\s\S]*?\]);/)[1]),version=source.match(/const VERSION = "([^"]+)"/)[1];
    const reg=await navigator.serviceWorker.register('../sw.js',{scope:'../'});
    await until(()=>reg.active?.state==='activated','離線快取啟用');
    const cache=await caches.open('blanktime-precache-'+version);
    assert((await cache.keys()).length===list.length,'先存好的檔案數 '+(await cache.keys()).length+'／'+list.length);
    let w=await load('../index.html');
    assert(w.navigator.serviceWorker.controller,'網頁沒有受離線快取控管');
    // 番茄鐘看過的風景要存起來，沒看過的不先下載。
    const seen='modules/pomodoro/assets/098c904bee574904.webp',unseen='modules/pomodoro/assets/36cd83894d35be17.webp';
    assert(!(await caches.match(new URL('../'+seen,location.href).href)),'風景照不應先下載');
    assert((await w.fetch(seen)).ok,'抓不到風景照');
    await until(async()=>await caches.match(new URL('../'+seen,location.href).href),'風景照用到才存');
    const photos=(await (await caches.open('blanktime-runtime-v1')).keys()).filter(r=>r.url.endsWith('.webp')).length;
    await server('stop');stopped=true;
    w=await load('../index.html?offline=1');
    assert(w.document.querySelector('[data-page=calendar]'),'斷線時主頁沒有開起來');
    w.document.querySelector('[data-page=materials]').click();await sleep(100);
    for(const url of ['cloud/vendor/supabase-js-2.119.2.esm.js','modules/learning/assets/vendor/mathjax/tex-chtml.js','cloud/config.json','modules/learning/chapters/lesson.html?chapter=x&v=1']){
      const r=await w.fetch(url);assert(r.ok,'斷線時拿不到 '+url);}
    assert((await w.fetch(seen)).ok,'看過的風景照斷線時拿不到');
    assert(!(await caches.match(new URL('../'+unseen,location.href).href)),'沒看過的風景照不應被存');
    const pomodoro=w.document.getElementById('pomodoro-frame');await until(()=>pomodoro.contentWindow?.document?.readyState==='complete'&&pomodoro.contentDocument.body?.childElementCount>0,'斷線時番茄鐘');
    // 斷線時新增事項仍存在本機。
    assert(w.BlanktimePlanner.mutate(s=>{s.events.push({id:'offline-test',title:'斷線新增',type:'task',source:'user',date:'2031-12-20',start:'10:00',end:'11:00',importance:50});}),'斷線時無法儲存');
    assert(JSON.parse(w.localStorage.getItem('blanktime:planner:v1')).events.some(e=>e.id==='offline-test'),'斷線新增沒有存進本機');
    w.BlanktimePlanner.mutate(s=>{s.events=s.events.filter(e=>e.id!=='offline-test');});
    await server('start');stopped=false;
    status.textContent='PASS：先存 '+list.length+' 個檔案、頁面受控、風景用到才存（'+photos+' 張）；真的關掉伺服器後主頁與番茄鐘能開，學習頁、登入套件、公式與雲端設定檔案都拿得到，斷線新增存進本機；測試快取已清除。';
  }catch(e){status.textContent='FAIL：'+e.message;console.error(e);}
  finally{if(stopped)try{await server('start');}catch{}frame.src='about:blank';await cleanup().catch(()=>{});}
})();
