(function(scope){
  'use strict';
  try{if(scope.parent!==scope&&scope.parent.BlanktimeDialogs){scope.BlanktimeDialogs=scope.parent.BlanktimeDialogs;return;}}catch{}
  const doc=scope.document;
  function isBackdropHit(dialog,event){
    if(event.target!==dialog||event.type==='click'&&event.detail===0&&event.clientX===0&&event.clientY===0)return false;
    const b=dialog.getBoundingClientRect();return event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom;
  }
  const decorated=new WeakSet();
  function decorate(dialog){
    if(decorated.has(dialog))return;decorated.add(dialog);let startedOnBackdrop=false;
    dialog.addEventListener(typeof scope.PointerEvent==='function'?'pointerdown':'mousedown',e=>{startedOnBackdrop=(e.button===0||e.pointerType==='touch'||e.button===undefined)&&isBackdropHit(dialog,e);});
    dialog.addEventListener('click',e=>{const ok=startedOnBackdrop;startedOnBackdrop=false;if(ok&&isBackdropHit(dialog,e))dialog.close();});
    for(const event of ['close','pointercancel','keydown'])dialog.addEventListener(event,()=>{startedOnBackdrop=false;});
    for(const b of dialog.querySelectorAll('button'))if(b.id?.endsWith('-close')){b.textContent='✕';b.setAttribute('aria-label','關閉');b.classList.add('dialog-close');}
  }
  for(const dialog of doc.querySelectorAll('dialog'))decorate(dialog);
  let active=null;
  function ask(message,{title='請確認',accept='確認',cancel:cancelText='取消',danger=false}={}){
    // A closed dialog still waits for its async close event; it no longer blocks a new prompt.
    if(active?.open)return Promise.resolve(false);
    return new Promise(resolve=>{
      const dialog=doc.createElement('dialog');dialog.className='bt-confirm';dialog.setAttribute('aria-labelledby','bt-confirm-title');
      const head=doc.createElement('div');head.className='account-dialog-head';const h=doc.createElement('h2');h.id='bt-confirm-title';h.textContent=title;
      const close=doc.createElement('button');close.textContent='✕';close.type='button';close.className='dialog-close';close.setAttribute('aria-label','關閉');close.onclick=()=>dialog.close();head.append(h,close);
      const text=doc.createElement('p');text.textContent=message;const actions=doc.createElement('div');actions.className='planner-inline';
      const cancel=doc.createElement('button');cancel.type='button';cancel.textContent=cancelText;cancel.autofocus=true;cancel.onclick=()=>dialog.close();
      const ok=doc.createElement('button');ok.type='button';ok.textContent=accept;ok.className=danger?'danger-button':'bt-primary';let accepted=false;ok.onclick=()=>{accepted=true;dialog.close();};
      actions.append(cancel,ok);dialog.append(head,text,actions);doc.body.append(dialog);decorate(dialog);active=dialog;
      dialog.addEventListener('close',()=>{if(active===dialog)active=null;dialog.remove();resolve(accepted);},{once:true});dialog.showModal();
    });
  }
  // Chrome's picker highlights "now" on an empty time input without committing it, so that slot cannot be picked; prefill it (floored to the step).
  if(typeof scope.document?.addEventListener==='function')scope.document.addEventListener('pointerdown',event=>{
    const input=event.target;
    if(typeof scope.HTMLInputElement!=='function'||!(input instanceof scope.HTMLInputElement)||input.type!=='time'||input.value||input.disabled||input.readOnly)return;
    const stepMinutes=Math.max(1,Math.round((Number(input.step)||60)/60)),now=new Date(),total=now.getHours()*60+now.getMinutes(),floored=total-total%stepMinutes;
    input.value=String(Math.floor(floored/60)).padStart(2,'0')+':'+String(floored%60).padStart(2,'0');
    input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
  },true);
  scope.BlanktimeDialogs={ask,decorate,isBackdropHit};
})(window);
