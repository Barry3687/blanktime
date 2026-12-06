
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
      document.querySelector('.calendar-month-bar').hidden=view!=='month';document.getElementById('month-controls').hidden=view!=='month';document.getElementById('calendar-main-actions').hidden=view!=='month';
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
      root.querySelector('[data-timer-toggle]').textContent = t.status === 'running' ? '⏸ 暫停' : t.status === 'paused' ? '▶ 繼續' : '▶ 開始';
    }
    setInterval(renderTimer, 250);
    frame.addEventListener('load',()=>{renderTimer();showFocus();});
  })();

