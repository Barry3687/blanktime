(function(scope){
  'use strict';
  function bind(card,open){
    let timer=null,start=null,pointer='mouse',suppressUntil=0;
    const cancel=()=>{clearTimeout(timer);timer=null;start=null;};
    const action=e=>e.target!==card&&e.target.closest('button,a,input,select,textarea');
    card.tabIndex=0;card.setAttribute('role','button');
    card.addEventListener('pointerdown',e=>{cancel();pointer=e.pointerType||'mouse';if(action(e)||e.button>0||!['touch','pen'].includes(pointer))return;start={x:e.clientX,y:e.clientY};timer=setTimeout(()=>{timer=null;start=null;suppressUntil=Date.now()+1000;open();},480);});
    card.addEventListener('pointermove',e=>{if(start&&Math.hypot(start.x-e.clientX,start.y-e.clientY)>10)cancel();});
    for(const type of ['pointerup','pointercancel','pointerleave'])card.addEventListener(type,cancel);
    card.addEventListener('touchend',e=>{if(Date.now()<suppressUntil)e.preventDefault();cancel();},{passive:false});
    card.addEventListener('contextmenu',e=>{if(['touch','pen'].includes(pointer))e.preventDefault();});
    card.addEventListener('click',e=>{if(action(e))return;if(Date.now()<suppressUntil||['touch','pen'].includes(pointer)){e.preventDefault();e.stopPropagation();return;}open();});
    card.addEventListener('keydown',e=>{if(e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();open();}});
    return {cancel};
  }
  scope.BlanktimeEventInteractions={bind};
})(window);
