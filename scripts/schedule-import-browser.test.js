(async()=>{
  'use strict';
  const status=document.getElementById('result'),frame=document.getElementById('app');
  if(!['127.0.0.1','localhost'].includes(location.hostname)){status.textContent='只允許本機測試。';return;}
  const wait=()=>new Promise(r=>setTimeout(r,30)),assert=(value,message)=>{if(!value)throw Error(message);};
  const until=async fn=>{for(let i=0;i<150;i++){if(fn())return;await wait();}throw Error('等待畫面更新逾時');};
  const w=frame.contentWindow;
  await until(()=>w.BlanktimePlanner&&w.BlanktimeThemes);
  const d=w.document,$=id=>d.getElementById(id),P=w.BlanktimePlannerCore,A=w.BlanktimePlanner,S=w.BlanktimeStore;
  const key='blanktime:planner:v1',prefs='blanktime:preferences:v1',original=[[key,S.getItem(key)],[prefs,S.getItem(prefs)]];
  const date=P.addDays(P.dateKey(new Date()),3);
  const course={id:'test-fixture-class',title:'範例課程',code:'TEST-101',weekday:P.day(date).getDay(),from:date,to:P.addDays(date,60),start:'09:00',end:'10:00',exceptions:[date],linkedCourseId:'fixture-textbook',updatedAt:1};
  const personal={id:'personal-fixture',type:'assignment',date,title:'原有作業',source:'user',start:null,end:null,completed:false,importance:50};
  const pack=(courses,events=[])=>({format:'blanktime.schedule/v1',courses,events});
  const drop=(zone,name,text,type)=>{const transfer=new w.DataTransfer();transfer.items.add(new w.File([text],name,{type}));$(zone).dispatchEvent(new w.DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}));};
  const change=(id,value)=>{$(id).value=value;$(id).dispatchEvent(new w.Event('change',{bubbles:true}));};
  const preview=()=>$('planner-import-preview').textContent;
  const openSchedule=()=>$('planner-import').click();
  const check=payload=>{$('planner-import-text').value=payload;$('planner-import-check').click();};
  try{
    S.setItem(key,JSON.stringify({...P.blank(),courses:[course],events:[personal]}));
    d.querySelector('[data-page=calendar]').click();
    openSchedule();
    assert($('planner-import-dialog').querySelectorAll('.schedule-import-step').length===3,'課表精靈缺少步驟');
    let copied='';
    const update=JSON.stringify(pack([{...course,room:'B-204',linkedCourseId:'',exceptions:[]}]));
    Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{readText:async()=>'\uFEFF課表如下\n\x60\x60\x60json\n'+update+'\n\x60\x60\x60',writeText:async value=>{copied=value;}}});
    $('planner-copy-current').click();
    await until(()=>copied);
    assert(JSON.parse(copied).courses[0].id===course.id,'複製現有課表失去 ID');
    change('planner-import-mode','merge');
    $('planner-import-paste').click();
    await until(()=>!$('planner-import-confirm').hidden);
    assert(preview().includes('B-204')&&preview().includes('教材連結 1'),'貼上未預覽合併與綁定');
    $('planner-import-confirm').click();
    assert(A.read().courses[0].linkedCourseId==='fixture-textbook'&&A.read().courses[0].exceptions.includes(date),'合併遺失教材或停課');
    openSchedule();
    check('{"format":');
    assert(preview().includes('截斷')&&!$('planner-import-fix').hidden,'截斷回饋缺漏');
    $('planner-import-fix').click();
    await until(()=>copied.includes('截斷'));
    const replacement={...course,id:'replacement-class',linkedCourseId:'',exceptions:[]};
    change('planner-import-mode','replace');
    drop('planner-import-drop','fixture.txt','課表\n'+JSON.stringify(pack([replacement])),'text/plain');
    await until(()=>!$('planner-import-confirm').hidden);
    assert(d.querySelector('.material-replace-warning')?.textContent.includes('範例課程'),'缺少取代警示');
    $('planner-import-confirm').click();
    assert(d.querySelector('.bt-confirm[open]')&&A.read().courses[0].id===course.id,'取代未要求二次確認');
    [...d.querySelectorAll('.bt-confirm button')].find(b=>b.textContent==='取消').click();
    await until(()=>!d.querySelector('.bt-confirm'));
    $('planner-import-confirm').click();
    d.querySelector('.bt-confirm .danger-button').click();
    await until(()=>!$('planner-import-dialog').open);
    assert(A.read().courses[0].id===replacement.id&&A.read().courses[0].linkedCourseId==='fixture-textbook','取代課表或移轉綁定失敗');
    assert(A.read().events.some(e=>e.id===personal.id)&&A.read().tombstones.includes(course.id),'取代誤刪個人作業或未記錄移除');
    const dt=date.replaceAll('-','');
    const content=['BEGIN:VCALENDAR','BEGIN:VEVENT','UID:schedule-import-fixture','SUMMARY:匯入活動','DTSTART;VALUE=DATE:'+dt,'END:VEVENT','BEGIN:VEVENT','UID:schedule-import-fixture','SUMMARY:重複活動','DTSTART;VALUE=DATE:'+dt,'END:VEVENT','BEGIN:VEVENT','DTSTART;VALUE=DATE:'+dt,'END:VEVENT','END:VCALENDAR'].join('\r\n');
    $('calendar-ics-import').click();
    change('ics-import-type','exam');
    const file=new w.DataTransfer();
    file.items.add(new w.File([content],'fixture.ics',{type:'text/calendar'}));
    $('ics-import-file').files=file.files;
    $('ics-import-file').dispatchEvent(new w.Event('change',{bubbles:true}));
    await until(()=>!$('ics-import-confirm').hidden);
    assert($('ics-import-preview').textContent.includes('略過重複 1 筆')&&$('ics-import-preview').textContent.includes('無法解析 1 筆'),'ICS 未呈現去重與無效筆數');
    $('ics-import-confirm').click();
    assert(A.read().events.find(e=>e.title==='匯入活動')?.type==='exam','行事曆類別未儲存');
    assert($('month-grid').textContent.includes('匯入活動'),'月曆沒有顯示已匯入的事項');
    $('calendar-ics-import').click();
    drop('ics-import-drop','fixture.ics',content,'text/calendar');
    await until(()=>$('ics-import-preview').textContent.includes('略過重複 2 筆'));
    assert($('ics-import-confirm').hidden,'ICS 重複資料仍可匯入');
    $('ics-import-close').click();
    for(const width of [1200,390]){
      frame.style.width=width+'px';
      for(const theme of ['dusk','blue','wine','study','paper','sky','lilac']){
        w.BlanktimeThemes.apply(d,theme);
        for(const [open,dialog,close] of [['planner-import','planner-import-dialog','planner-import-close'],['calendar-ics-import','ics-import-dialog','ics-import-close']]){
          $(open).click();await wait();const box=$(dialog).getBoundingClientRect();
          assert(box.left>=0&&box.right<=w.innerWidth&&$(dialog).scrollWidth<=$(dialog).clientWidth+1&&d.documentElement.scrollWidth<=w.innerWidth,'版面溢出 '+width+' '+theme+' '+dialog);
          assert($(close).getBoundingClientRect().height>=44,'關閉熱區不足');
          $(close).click();
        }
      }
    }
    status.textContent='PASS：課表精靈拖放／貼上、停課與教材綁定合併、取代二次確認、ICS 選檔預覽與去重、月曆重繪、7 套佈景桌面與 390px 無溢出。';
    document.title='PASS · 課表與 ICS 匯入';
  }catch(error){status.textContent='FAIL: '+error.message;document.title='FAIL · 課表與 ICS 匯入';throw error;}
  finally{S.batch(original);}
})().catch(error=>{document.getElementById('result').textContent='FAIL: '+error.message;document.title='FAIL · 課表與 ICS 匯入';});
