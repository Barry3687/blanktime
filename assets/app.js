
  (() => {
    const store = window.BlanktimeStore || localStorage;
    const root = document.getElementById("blanktime");
    const pages = [...root.querySelectorAll("[data-page]")];
    const panels = [...root.querySelectorAll("[data-panel]")];
    const views = [...root.querySelectorAll("[data-view]")];
    const calendars = [...root.querySelectorAll("[data-calendar]")];
    function choosePage(page, toTop) {
      const prevPage = root.dataset.currentPage;
      for (const button of pages) button.setAttribute("aria-pressed", String(button.dataset.page === page));
      for (const panel of panels) panel.hidden = panel.dataset.panel !== page;
      root.dataset.currentPage = page;
      window.dispatchEvent(new Event('blanktime:page')); 
      if (page === 'focus') requestAnimationFrame(() => document.getElementById('pomodoro-frame')?.contentWindow?.BlanktimePomodoro?.refresh());
      if (page === 'study') window.dispatchEvent(new Event('blanktime:study'));
      if (toTop && prevPage && page !== prevPage) window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
    function chooseView(view) {
      for(const node of document.querySelectorAll('[data-cal-only]'))node.hidden=node.dataset.calOnly!==view;
      for (const button of views) button.setAttribute("aria-pressed", String(button.dataset.view === view));
      for (const calendar of calendars) calendar.hidden = calendar.dataset.calendar !== view;
    }
    function saveSelection() {
      const page = pages.find(button => button.getAttribute("aria-pressed") === "true").dataset.page;
      const view = views.find(button => button.getAttribute("aria-pressed") === "true").dataset.view;
      try {
        store.setItem("blanktime:view:v1", JSON.stringify({ privateContent: { page, view } }));
      } catch {}
    }
    function restore(state) {
      const { page, view } = state?.privateContent ?? {};
      if (pages.some(button => button.dataset.page === page)) choosePage(page);
      if (views.some(button => button.dataset.view === view)) chooseView(view);
    }
    for (const button of pages) button.addEventListener("click", () => {
      choosePage(button.dataset.page, true);
      saveSelection();
    });
    for (const button of views) button.addEventListener("click", () => {
      chooseView(button.dataset.view);
      saveSelection();
    });
    try { restore(JSON.parse(store.getItem("blanktime:view:v1") || "null")); } catch {}
    

    window.addEventListener('keydown',e=>{
      if(!window.BlanktimeInsightsCore?.shortcutAllowed(e,!!document.querySelector('dialog[open]')))return;
      const key=e.key.toLowerCase(),map={'1':'today','2':'calendar','3':'materials','4':'study','5':'focus'};
      if(map[key]){e.preventDefault();choosePage(map[key],true);saveSelection();}
      else if(key==='n'){e.preventDefault();document.getElementById('today-new-event').click();}
      else if(key==='t'){e.preventDefault();window.BlanktimePlanner?.goToday();choosePage('today',true);saveSelection();}
      else if(key==='?'){e.preventDefault();document.getElementById('shortcut-help').hidden=!document.getElementById('shortcut-help').hidden;}
    });
    const frame = document.getElementById('pomodoro-frame');
    root.dataset.currentPage ||= pages.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.page||'today';
    const focus=window.BlanktimeFocusCore,focusKey='blanktime:focus-target:v1',timerKey='window-seat-pomodoro-v1';
    let owner=store.owner,target=readTarget(),courseOptions='';
    const select=document.getElementById('focus-course'),targetLabel=root.querySelector('[data-focus-target]');
    function readTarget(){
      try{const saved=JSON.parse(store.getItem(focusKey)||'null');return saved?{...focus.initial(),...saved}:focus.initial();}
      catch{return focus.initial();}
    }
    function setTarget(next){
      if(next===target)return;
      target=next;
      try{store.setItem(focusKey,JSON.stringify(target));}catch{}
    }
    function visibleCourse(){
      if(root.dataset.currentPage!=='materials')return null;
      return window.BlanktimeLearningUI?.visibleCourseId()||null;
    }
    function observeTimer(){
      if(owner!==store.owner){owner=store.owner;target=readTarget();}
      try{setTarget(focus.observe(target,JSON.parse(store.getItem(timerKey)||'null')?.timer));}catch{}
    }
    function showFocus(){
      observeTimer();
      const courses=window.BlanktimeLearningUI?.catalog()||[],signature=JSON.stringify(courses.map(c=>[c.courseId,c.title]));
      if(signature!==courseOptions){select.replaceChildren(new Option('自由專注',''),...courses.map(c=>new Option(c.title,c.courseId)));courseOptions=signature;}
      select.value=courses.some(c=>c.courseId===target.courseId)?target.courseId:'';
      const timer=timerAPI()?.snapshot();
      const id=target.active&&timer?.phase==='focus'&&timer.status!=='idle'?target.active.courseId:target.courseId;
      const name=courses.find(c=>c.courseId===id)?.title||'番茄鐘';
      if(targetLabel.textContent!==name){targetLabel.textContent=name;targetLabel.title=name;}
    }
    select.onchange=()=>{observeTimer();setTarget(focus.choose(target,select.value||null));showFocus();};
    const enterFocus=id=>{observeTimer();setTarget(focus.enter(target,id));showFocus();};
    window.BlanktimeFocus={enter:enterFocus};
    window.addEventListener('blanktime:page',()=>{const id=visibleCourse();if(id)enterFocus(id);else showFocus();});
    window.addEventListener('blanktime:planner-updated',showFocus);
    window.addEventListener('blanktime:library-refresh',showFocus);
    window.addEventListener('blanktime:store-change',e=>{
      if(e.detail.key===focusKey&&e.detail.source==='other-tab')target=readTarget();
      if(e.detail.key===timerKey||e.detail.key===focusKey&&e.detail.source==='other-tab')showFocus();
    });
    window.addEventListener('message',e=>{
      const data=e.data,P=window.BlanktimePlannerCore;
      if(e.origin!==location.origin||e.source!==frame.contentWindow||data?.type!=='blanktime:pomodoro-finished'||!Number.isFinite(data.at)||owner!==store.owner)return;
      const result=focus.finish(target,data,visibleCourse(),Date.now());
      setTarget(result.state);
      if(result.tag&&P.validTagId(data.recordId)&&P.validTagCourse(result.tag.courseId)){
        const planner=window.BlanktimePlanner;
        if(planner&&!Object.hasOwn(planner.read().timerTags||{},data.recordId))planner.mutate(state=>{state.timerTags={...state.timerTags,[data.recordId]:result.tag};});
      }
      showFocus();
    });
    const measureChrome = () => root.style.setProperty('--bt-chrome-height', (root.querySelector('.bt-header').offsetHeight+(document.getElementById('unfinished-bar')?.offsetHeight||0)) + 'px');
    const chromeObserver = new ResizeObserver(measureChrome);
    chromeObserver.observe(root.querySelector('.bt-header'));chromeObserver.observe(document.getElementById('unfinished-bar'));
    measureChrome();
    function timerAPI() { return frame.contentWindow?.BlanktimePomodoro; }
    root.querySelector('[data-timer-toggle]').onclick = () => timerAPI()?.toggle();
    root.querySelector('[data-timer-add]').onclick = () => timerAPI()?.addMinute();
    function renderTimer() {
      const t = timerAPI()?.snapshot();
      root.querySelector('[data-timer-toggle]').disabled = !t;
      root.querySelector('[data-timer-add]').disabled = !t;
      if (!t) return;
      const sec = Math.ceil(t.remaining / 1000);
      const time = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      const phase = t.phase === 'focus' ? '專注' : '休息';
      const label = t.status === 'running' ? '正在' + phase : t.status === 'paused' ? phase + '已暫停' : '準備' + phase;
      root.querySelectorAll('[data-timer-value]').forEach(n => n.textContent = time);
      root.querySelectorAll('[data-timer-state]').forEach(n => n.textContent = label);
      paintToggle(root.querySelector('[data-timer-toggle]'), t.status === 'running' ? 'pause' : 'play', t.status === 'running' ? '暫停番茄鐘' : t.status === 'paused' ? '繼續番茄鐘' : '開始番茄鐘');
    }
    // 頂列播放鈕只放圖示；狀態改變時才重畫，名稱放 aria-label。
    function paintToggle(button, icon, label) {
      if (button.dataset.icon === icon && button.getAttribute('aria-label') === label) return;
      button.dataset.icon = icon;
      button.setAttribute('aria-label', label);
      const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
      for (const [k, v] of Object.entries({ 'aria-hidden': 'true', width: '13', height: '13', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) svg.setAttribute(k, v);
      path.setAttribute('d', icon === 'pause' ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z');
      svg.append(path);
      button.replaceChildren(svg);
    }
    setInterval(renderTimer, 250);
    frame.addEventListener('load',()=>{renderTimer();showFocus();});
  })();

// Worm 選取框：圓角框先伸長到新分頁、再收成新分頁大小。純原生，顏色走 var(--accent)。
(function () {
  'use strict';
  const EASE = 'cubic-bezier(.2,.8,.2,1)', DURATION = 250;
  const reduced = () => document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 動態只回應使用者動作：啟動還原分頁、雲端同步等程式改動直接定位，不播動畫。
  let lastInput = -Infinity;
  const markInput = () => { lastInput = performance.now(); };
  addEventListener('pointerdown', markInput, true);
  addEventListener('keydown', markInput, true);
  const userActed = () => performance.now() - lastInput < 1000;

  // opts.duration／opts.overshoot：頂列分頁用較長時間並在停下前彈過一點，其他分頁群組維持原本 250ms。
  function attachWorm(group, activeSelector, opts = {}) {
    const duration = opts.duration || DURATION, overshoot = opts.overshoot || 0;
    if (!group || group.querySelector(':scope>.bt-worm')) return;
    const line = document.createElement('span');
    line.className = 'bt-worm';
    line.setAttribute('aria-hidden', 'true');
    group.classList.add('has-worm');
    group.append(line);
    let last = null, anim = null;

    const measure = () => {
      const tab = group.querySelector(activeSelector);
      if (!tab || !group.offsetWidth || !tab.offsetWidth) return null;
      return { x: tab.offsetLeft, y: tab.offsetTop, w: tab.offsetWidth, h: tab.offsetHeight };
    };
    // 圓角框用 translate 定位、width/height 定尺寸（scaleX 會把圓角與框線拉變形）；框為絕對定位，不影響其他排版。
    const frame = p => ({ transform: 'translate(' + p.x + 'px,' + p.y + 'px)', width: p.w + 'px', height: p.h + 'px' });
    const current = () => {
      const cs = getComputedStyle(line), m = new DOMMatrixReadOnly(cs.transform);
      return { x: m.e, y: m.f, w: parseFloat(cs.width), h: parseFloat(cs.height) };
    };

    function update(animate) {
      const next = measure();
      // ResizeObserver 開始監看新按鈕時會立刻回報一次；目標位置沒變就不要打斷正在跑的切換動畫。
      if (!animate && next && last && next.x === last.x && next.y === last.y && next.w === last.w && next.h === last.h) return;
      const from = anim ? current() : last;
      if (anim) { anim.cancel(); anim = null; }
      if (!next) { line.style.opacity = '0'; last = null; return; }
      line.style.opacity = '1';
      Object.assign(line.style, frame(next));
      const moved = from && (from.x !== next.x || from.w !== next.w || from.y !== next.y || from.h !== next.h);
      if (animate && moved && userActed() && !reduced() && line.animate) {
        // 中段：前緣已到新分頁、後緣仍在原處（框拉長），之後後緣才收過去。
        const left = Math.min(from.x, next.x), right = Math.max(from.x + from.w, next.x + next.w);
        const top = Math.min(from.y, next.y), bottom = Math.max(from.y + from.h, next.y + next.h);
        const frames = [
          Object.assign(frame(from), { easing: EASE }),
          Object.assign(frame({ x: left, y: top, w: right - left, h: bottom - top }), { offset: 0.45, easing: EASE })
        ];
        // 過衝：沿移動方向多彈出 overshoot px，再回到新分頁。
        if (overshoot) frames.push(Object.assign(frame({ x: next.x + Math.sign(next.x - from.x) * overshoot, y: next.y, w: next.w, h: next.h }), { offset: 0.8, easing: 'ease-in-out' }));
        frames.push(frame(next));
        anim = line.animate(frames, { duration });
        anim.onfinish = () => { anim = null; };
      }
      last = next;
    }

    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => update(false)) : null;
    const watchChildren = () => { if (ro) for (const tab of group.children) if (tab !== line) ro.observe(tab); };
    // 清單整份重畫（replaceChildren）時把框補回去、重新監看新按鈕，並從原位置接續動畫。
    new MutationObserver(records => {
      if (records.some(r => r.type === 'childList')) { if (line.parentNode !== group) group.append(line); watchChildren(); }
      update(true);
    }).observe(group, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected', 'aria-current', 'hidden'] });
    if (ro) {
      ro.observe(group);
      watchChildren();
    } else {
      addEventListener('resize', () => update(false));
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => update(false));
    update(false);
  }

  function bumpOnChange(node) {
    if (!node || !node.animate) return;
    let previous = node.textContent;
    new MutationObserver(() => {
      const value = node.textContent;
      if (value === previous) return;
      previous = value;
      if (reduced() || !node.offsetWidth) return;
      node.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 200, easing: EASE });
    }).observe(node, { childList: true, characterData: true, subtree: true });
  }

  function init() {
    attachWorm(document.querySelector('nav[aria-label="主要頁面"]'), 'button[data-page][aria-pressed="true"]', { duration: 420, overshoot: 5 });
    for (const group of document.querySelectorAll('.hub-tabs[role="tablist"],.settings-tabs[role="tablist"]')) attachWorm(group, '[role="tab"][aria-selected="true"]');
    for (const group of document.querySelectorAll('.learning-recent')) attachWorm(group, 'button[aria-current="true"]');
    attachWorm(document.getElementById('learning-chapter-nav'), 'button[aria-current="true"]');
    attachWorm(document.getElementById('concept-nav'), '[aria-current]:not([aria-current="false"])');
    bumpOnChange(document.getElementById('hub-note-count'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
// 番茄鐘「全螢幕風景」：把整個風景 iframe 放大成全螢幕；不支援元素全螢幕的瀏覽器（如 iPhone Safari）改用滿版覆蓋。
(function () {
  'use strict';
  const button = document.getElementById('focus-fullscreen'), frame = document.getElementById('pomodoro-frame');
  if (!button || !frame) return;
  const root = document.documentElement;
  const nativeElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const canNative = !!(frame.requestFullscreen || frame.webkitRequestFullscreen);
  const isOn = () => nativeElement() === frame || root.classList.contains('focus-pseudo-fullscreen');
  function paint() {
    const on = isOn();
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? '結束全螢幕' : '全螢幕風景';
  }
  function exitPseudo() { root.classList.remove('focus-pseudo-fullscreen'); paint(); }
  async function enter() {
    if (canNative) {
      try { await (frame.requestFullscreen ? frame.requestFullscreen() : frame.webkitRequestFullscreen()); return; }
      catch { /* 被瀏覽器拒絕時退回滿版覆蓋 */ }
    }
    root.classList.add('focus-pseudo-fullscreen');
    paint();
  }
  async function exit() {
    if (nativeElement()) { try { await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); } catch {} }
    exitPseudo();
  }
  button.addEventListener('click', () => (isOn() ? exit() : enter()));
  document.addEventListener('fullscreenchange', paint);
  document.addEventListener('webkitfullscreenchange', paint);
  // 滿版覆蓋模式用 Esc 離開（原生全螢幕由瀏覽器處理 Esc）。
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('focus-pseudo-fullscreen')) exitPseudo(); });
  // 離開番茄鐘分頁時一併結束全螢幕。
  for (const nav of document.querySelectorAll('[data-page]')) nav.addEventListener('click', () => { if (nav.dataset.page !== 'focus' && isOn()) exit(); });
  paint();
})();
