(async()=>{
  'use strict';
  const status=document.getElementById('result'),frame=document.getElementById('app');
  if(!['127.0.0.1','localhost'].includes(location.hostname)){status.textContent='只允許本機測試。';return;}
  const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),assert=(value,message)=>{if(!value)throw Error(message);};
  const until=async fn=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,30));}throw Error('等待畫面更新逾時');};
  const w=frame.contentWindow;await until(()=>w.BlanktimePlanner&&w.BlanktimeThemes&&w.document.querySelector('#month-grid .calendar-cell'));
  const d=w.document,appearance=w.localStorage.getItem('blanktime:appearance:v1'),names=['日','一','二','三','四','五','六'];
  try{
    d.querySelector('[data-page=calendar]').click();d.querySelector('[data-view=month]')?.click();
    let checks=0;
    for(const width of ['100%','390px']){frame.style.width=width;await wait();
      for(const theme of w.BlanktimeThemes.themes){w.BlanktimeThemes.apply(d,theme.id);await wait();
        // 第 2 列（必在本月）逐日點選：每一天都要有同樣的選取框，週六不能被最右欄邊線蓋掉。
        let reference=null;
        for(let col=0;col<7;col++){
          const cell=[...d.querySelectorAll('#month-grid .calendar-cell')][7+col];cell.click();await wait();
          const now=[...d.querySelectorAll('#month-grid .calendar-cell')][7+col];assert(now.classList.contains('selected-day'),theme.id+' '+width+' 週'+names[col]+'沒有選取');
          const shadow=w.getComputedStyle(now).boxShadow,outline=w.getComputedStyle(now).outlineStyle;
          assert(/2px/.test(shadow)||outline!=='none',theme.id+' '+width+' 週'+names[col]+'沒有選取框：'+shadow);
          if(reference===null)reference=shadow+'|'+outline;else assert(shadow+'|'+outline===reference,theme.id+' '+width+' 週'+names[col]+'選取框與週日不同：'+shadow+' vs '+reference);
          checks++;
        }
      }
    }
    status.textContent='PASS：月曆週日至週六點選皆有相同選取框（含週六最右欄）／'+w.BlanktimeThemes.themes.length+' 主題 × 桌面及 390px，共 '+checks+' 格；外觀已還原。';
  }catch(e){status.textContent='FAIL：'+e.message;console.error(e);}
  finally{frame.style.width='100%';if(appearance===null)w.localStorage.removeItem('blanktime:appearance:v1');else w.localStorage.setItem('blanktime:appearance:v1',appearance);}
})();
