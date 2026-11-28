(function(){
  'use strict';
  const C=window.BlanktimeLearningCore;
  function bind(host,resolve,actions){
    const menu=document.createElement('div');menu.className='learning-context-menu';menu.setAttribute('role','menu');menu.hidden=true;document.body.append(menu);
    let timer=null,start=null,held=false,suppressUntil=0,returnFocus=null;
    function cancel(){clearTimeout(timer);timer=null;start=null;}
    function close(restore=false){menu.hidden=true;if(restore)returnFocus?.focus();}
    function show(id,x,y,origin){
      cancel();returnFocus=origin;menu.replaceChildren();
      for(const [label,run] of actions(id)){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('role','menuitem');b.onclick=()=>{close();run();};menu.append(b);}
      menu.hidden=false;menu.style.left='0px';menu.style.top='0px';const rect=menu.getBoundingClientRect(),p=C.position(x,y,rect.width,rect.height,innerWidth,innerHeight);menu.style.left=p.left+'px';menu.style.top=p.top+'px';menu.querySelector('button')?.focus();
    }
    host.addEventListener('contextmenu',e=>{const target=resolve(e.target);if(!target)return;e.preventDefault();suppressUntil=Date.now()+600;show(target.id,e.clientX,e.clientY,target.element);});
    host.addEventListener('pointerdown',e=>{const target=resolve(e.target);if(!target||e.button>0)return;cancel();held=false;start={x:e.clientX,y:e.clientY};timer=setTimeout(()=>{held=true;suppressUntil=Date.now()+900;show(target.id,e.clientX,e.clientY,target.element);},480);});
    host.addEventListener('pointermove',e=>{if(start&&C.moved(start,{x:e.clientX,y:e.clientY}))cancel();});
    host.addEventListener('pointerup',cancel);host.addEventListener('pointercancel',cancel);
    host.addEventListener('touchend',e=>{if(held){e.preventDefault();held=false;}cancel();},{passive:false});
    host.addEventListener('click',e=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
    host.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){const t=resolve(e.target);if(t){e.preventDefault();const r=t.element.getBoundingClientRect();show(t.id,r.left,r.bottom,t.element);}}});
    document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))close();});
    document.addEventListener('scroll',()=>{cancel();close();},true);
    document.addEventListener('keydown',e=>{if(menu.hidden)return;if(e.key==='Escape'){e.preventDefault();close(true);}if(['ArrowDown','ArrowUp','Home','End','Tab'].includes(e.key)){const items=[...menu.querySelectorAll('button')];if(e.key==='Tab'){close();return;}e.preventDefault();let index=items.indexOf(document.activeElement)+(e.key==='ArrowUp'?-1:1);if(e.key==='Home')index=0;if(e.key==='End')index=items.length-1;items[(index+items.length)%items.length]?.focus();}});
    return {show,close};
  }
  window.BlanktimeCourseMenu={bind};
})();
