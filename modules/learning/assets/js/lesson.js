(function(){
"use strict";
function createLessonView(view,spa=false){
const core = window.LectureCore;
let savedProgress;
try { savedProgress = core.storage(window.BlanktimeStore || localStorage); }
catch { savedProgress = core.storage(null); }
const target = view.querySelector("#lesson-content");
let lesson;
let onlyUnlearned=false;
let catalog;
let currentIndex = 0;
let renderToken = 0;
let mathQueue=Promise.resolve();
const drafts = new Map();
const answerImages = new Map();
const quizStates = new Map();
const understandingHint = '請先答對上方驗證題一次，才可標記已理解';
const quizStore = () => window.BlanktimeStore || localStorage;
let currentCourseId = spa ? null : window.BlanktimeData?.activeId();

function quizCacheKey() {
  return 'blanktime:quiz-state:' + (currentCourseId || '');
}

function readQuizCache() {
  try {
    const entries = JSON.parse(quizStore().getItem(quizCacheKey()) || '{}');
    if (entries && typeof entries === 'object' && !Array.isArray(entries)) return entries;
  } catch {}
  return {};
}

function quizFeedback(concept, correct) {
  if (correct) return '答對了！下方已列出解析，確認理解後再繼續。';
  const feedback = '這次選擇不正確。提示：' + concept.quiz.hint + ' 下方已列出完整解析。';
  return spa ? feedback + ' 已收入錯題本，於模擬考連續答對 2 次即可移出。' : feedback;
}

function restoreQuizState(concept) {
  const entry = readQuizCache()[concept.id];
  const choice = entry?.submittedChoice;
  if (entry?.attempted === true && Number.isInteger(choice) && choice >= 0 && choice < concept.quiz.options.length) {
    const correct = choice === concept.quiz.answer;
    return { choice, submittedChoice: choice, attempted: true, passed: entry.passed === true || (entry.passed === undefined && entry.correct === true && correct), correct, feedback: quizFeedback(concept, correct), numericInput: '', numericFeedback: '' };
  }
  return { choice: null, submittedChoice: null, attempted: false, passed: false, correct: false, feedback: '先選一個答案，再確認你的理解。', numericInput: '', numericFeedback: '' };
}

function saveQuizAttempt(id, { choice, submittedChoice, attempted, passed, correct }) {
  try {
    quizStore().setItem(quizCacheKey(), JSON.stringify({ ...readQuizCache(), [id]: { choice, submittedChoice, attempted, passed, correct } }));
  } catch {}
}

function canConfirmUnderstanding(conceptId, quizState) {
  return Boolean(quizState?.passed || savedProgress.completed.includes(conceptId));
}

function syncUnderstanding(button, hint, conceptId, quizState) {
  button.disabled = !canConfirmUnderstanding(conceptId, quizState);
  button.title = button.disabled ? understandingHint : '';
  hint.hidden = !button.disabled;
}

function refreshResetButton() {
  const reset = view.querySelector('#reset-progress');
  if (reset) {
    reset.disabled = !savedProgress.completed.length &&
      !Array.from(quizStates.values()).some(state => state.attempted) &&
      !Object.keys(readQuizCache()).length;
  }
}

function element(tag, text, className) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  if (className) result.className = className;
  return result;
}
function button(text, callback, className = "action-button") {
  const result = element("button", text, className);
  result.type = "button";
  result.addEventListener("click", callback);
  return result;
}
async function getJSON(path) {
  return BlanktimeData.json(path);
}
function refreshProgress() {
  const ids = lesson.concepts.map(c => c.id);
  const count = ids.filter(id => savedProgress.completed.includes(id)).length;
  if(view.querySelector("#progress"))view.querySelector("#progress").max = Math.max(ids.length, 1);
  if(view.querySelector("#progress"))view.querySelector("#progress").value = count;
  if(view.querySelector("#progress-label"))view.querySelector("#progress-label").textContent = `${count} / ${ids.length} 個觀念已理解`;
  refreshResetButton();
  if (!savedProgress.available && view.querySelector("#storage-note")) view.querySelector("#storage-note").textContent = "瀏覽器無法保存進度，本次仍可閱讀。";
  const nav = view.querySelector("#concept-nav");
  let feedback=view.querySelector('#chapter-feedback');
  if(!feedback){feedback=element('section',undefined,'chapter-feedback');feedback.id='chapter-feedback';const label=element('p');label.id='chapter-progress-label';label.setAttribute('role','status');const bar=element('progress');bar.id='chapter-mini-progress';bar.setAttribute('aria-label','本章理解進度');const toggle=button('只看未理解',()=>{onlyUnlearned=!onlyUnlearned;refreshProgress();},'concept-filter-toggle');toggle.id='concept-filter';toggle.setAttribute('aria-pressed','false');feedback.append(label,bar,toggle);nav.before(feedback);}
  feedback.querySelector('#chapter-progress-label').textContent=`已理解 ${count} / ${ids.length} 個觀念 · ${ids.length?Math.round(count/ids.length*100):0}%`;
  feedback.querySelector('#chapter-mini-progress').max=ids.length||1;feedback.querySelector('#chapter-mini-progress').value=count;feedback.querySelector('#concept-filter').setAttribute('aria-pressed',String(onlyUnlearned));
  if(window.MathJax?.typesetClear)window.MathJax.typesetClear([nav]);
  nav.replaceChildren();
  lesson.concepts.forEach((concept, index) => {
    if(onlyUnlearned&&savedProgress.completed.includes(concept.id))return;
    const item = element("a", `${savedProgress.completed.includes(concept.id) ? "✓ " : ""}${index + 1}. ${concept.title}`);
    item.href = `#${concept.id}`;
    if(spa)item.onclick=e=>{e.preventDefault();navigate(index);};
    if (index === currentIndex) item.setAttribute("aria-current", "step");
    nav.append(item);
  });
  if(!nav.children.length)nav.append(element("p","本章觀念已全部理解 ✓"));
  renderMath(nav,renderToken);
}
function rich(tag,text,className){return BlanktimeStudyTools.inline(element(tag,undefined,className),text);}
function renderBlock(block, host) {
  if(block.collapsible===true){const panel=element('details',undefined,'optional-block');panel.append(rich('summary',typeof block.title==='string'&&block.title.trim()?block.title:'選修補充'));renderBlock({...block,collapsible:false},panel);panel.addEventListener('toggle',()=>{if(panel.open)renderMath(panel);});host.append(panel);return;}
  if (block.type === "text") host.append(rich("p", block.text));
  if(block.type==='list'){const list=element(block.ordered?'ol':'ul');for(const item of block.items){const li=element('li'),keyword=item.match(/^([^：:\n]{1,32})[：:]/);if(keyword&&!item.startsWith('**')){li.append(rich('strong',keyword[0]));BlanktimeStudyTools.inline(li,item.slice(keyword[0].length));}else BlanktimeStudyTools.inline(li,item);list.append(li);}host.append(list);}
  if(block.type==='table'){const wrap=element('div',undefined,'table-scroll lesson-table-wrap'),table=element('table'),head=element('thead'),row=element('tr');if(block.caption)table.append(rich('caption',block.caption));wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','教材對照表（可橫向捲動）');for(const text of block.headers){const cell=rich('th',text);cell.scope='col';row.append(cell);}head.append(row);const body=element('tbody');for(const values of block.rows){const line=element('tr');for(const value of values)line.append(rich('td',value));body.append(line);}table.append(head,body);wrap.append(table);host.append(wrap);}
  if(block.type==='box'){const variant=block.variant||'key',box=element('aside',undefined,'lesson-key-box lesson-box--'+variant);if(block.title)box.append(rich('h3',block.title));if(block.text)box.append(rich('p',block.text));if(block.formula)renderBlock({type:'formula',text:block.formula},box);if(block.items)renderBlock({type:'list',items:block.items},box);for(const line of block.lines||[])box.append(rich('p',line));host.append(box);}
  if (block.type === "formula") host.append(element("div", `\\[${block.text}\\]`, "formula"));
  if (block.type === "diagram") {
    const figure = LectureFigures.figure(block);
    if (block.kind !== "svg") figure.append(element("p", "小螢幕可在圖表內橫向捲動。", "fine-print"));
    host.append(figure);
  }
  if (block.type === "image") {
    const figure = element("figure", undefined, "lesson-figure");
    const image = element("img");
    image.src = (spa?"modules/learning/":"../") + block.src; image.alt = block.alt;
    image.addEventListener("error", () => { image.replaceWith(element("p", "圖片無法載入，請查看圖說或回報此教材問題。")); });
    figure.append(image, rich("figcaption", block.caption || block.alt || "依本觀念資料繪製"));
    host.append(figure);
  }
}
function draftInput(concept,practice=false){
  const key='blanktime:review-draft:'+(currentCourseId||BlanktimeData.activeId())+':'+concept.id+(practice?':practice':''),store=window.BlanktimeStore||localStorage,input=element('textarea'),cacheId=concept.id+(practice?':practice':'');
  input.id=practice?'practice-derivation':'derivation';input.rows=4;input.maxLength=12000;input.placeholder=practice?'寫下你的列式與解題步驟…':concept.quiz.derivationPrompt||'用一句話說明原因，或寫出第一條算式…';
  try{input.value=drafts.get(cacheId)??store.getItem(key)??'';}catch{input.value=drafts.get(cacheId)||'';}
  input.addEventListener('input',()=>{drafts.set(cacheId,input.value);try{store.setItem(key,input.value);}catch{input.setAttribute('aria-description','草稿尚未保存，請先複製。');}});return input;
}
function copyActions(concept,input,host,practice=false){
  const actions=element('div',undefined,'quiz-copy-actions'),status=element('p',undefined,'source-note');status.setAttribute('role','status');
  let mode;
  if(!practice){
    const label=element('label','問 AI ');
    mode=element('select');mode.setAttribute('aria-label','AI 求助類型');
    for(const [value,text] of [['review','批改我的推導'],['help','這步還不懂（請補教）'],['variation','出同觀念變化題']]){
      const option=element('option',text);option.value=value;mode.append(option);
    }
    label.append(mode);actions.append(label);
  }
  actions.append(button(practice?'📋 複製給 AI 批改短題':'📋 複製給 AI',async()=>{
    const text=BlanktimeStudyTools.reviewPrompt(lesson,concept,quizStates.get(concept.id)?.choice,input.value,mode?.value||'review',practice);
    try{await navigator.clipboard.writeText(text);status.textContent='已複製，可貼到 ChatGPT、Gemini 或 Claude 對話。';}
    catch{
      let fallback=host.querySelector('.copy-fallback');
      if(!fallback){fallback=element('textarea',undefined,'copy-fallback');fallback.readOnly=true;fallback.setAttribute('aria-label','手動複製求助內容');host.append(fallback);}
      fallback.value=text;fallback.select();status.textContent='請從文字框手動複製。';
    }
  },'secondary-button'));
  host.append(actions,status);
}
let flushNote=()=>{},syncNote=()=>{};
function personalNote(concept){
  const id=currentCourseId,owner=window.BlanktimeStore.owner,D=window.BlanktimeData;
  const panel=element('section',undefined,'concept-note-panel');
  const label=element('label','我的本課筆記（自動同步並收錄於重點速查表）');
  const input=element('textarea');input.id='concept-personal-note';input.maxLength=4000;input.rows=4;label.htmlFor=input.id;
  const status=element('small','');status.setAttribute('role','status');
  let timer, baseline=D.studyMeta(id).notes?.[concept.id]?.text||'';
  input.value=baseline;panel.append(label,input,status);
  const save=()=>{
    clearTimeout(timer);
    if(owner!==window.BlanktimeStore.owner||baseline===input.value)return;
    const text=input.value;
    try{
      D.updateStudyMeta(id,m=>({...m,notes:{...m.notes,[concept.id]:{text,updatedAt:Date.now()}}}));
      baseline=text;status.textContent='已自動儲存';
    }catch{status.textContent='筆記暫未儲存，請再次編輯或離開欄位重試。';}
  };
  input.oninput=()=>{clearTimeout(timer);status.textContent='儲存中…';timer=setTimeout(save,350);};
  input.onblur=()=>{save();syncNote();};
  flushNote=save;
  syncNote=()=>{
    if(document.activeElement===input||input.value!==baseline||owner!==window.BlanktimeStore.owner)return;
    baseline=D.studyMeta(id).notes?.[concept.id]?.text||'';input.value=baseline;
  };
  panel.append(button('前往課程筆記區 →',()=>{
    flushNote();
    window.BlanktimeLearningUI.openCourseNotes(id);
  },'secondary-button'));
  return panel;
}
// Jump pills for the parts this concept actually has: idea, formula, example, quiz and note.
function addJumpNav(){
  const sections=[...target.querySelectorAll(':scope>.teaching-section')],heading=s=>s.querySelector(':scope>h2,:scope>summary')?.textContent||'';
  const formulaRe=/公式|算式|定義|定理/,exampleRe=/例題|範例|練習|實戰|計算|題/,isExample=s=>exampleRe.test(heading(s));
  const formula=sections.find(s=>s.querySelector('.formula')||formulaRe.test(heading(s)));
  const idea=sections.find(s=>!isExample(s)&&!formulaRe.test(heading(s)))||sections[0];
  const items=[['觀念',idea],['公式',formula],['例題',sections.find(isExample)||target.querySelector(':scope>.practice-panel')],['驗證題',target.querySelector(':scope>.quiz-panel:not(.practice-panel)')],['筆記',target.querySelector(':scope>.concept-note-panel')]];
  const seen=new Set(),valid=items.filter(([,el])=>el&&!seen.has(el)&&seen.add(el));
  if(valid.length<2)return;
  const nav=element('nav',undefined,'concept-jump-nav');nav.setAttribute('aria-label','本課段落導覽');
  for(const [label,el] of valid)nav.append(button(label,()=>{if(el.tagName==='DETAILS')el.open=true;el.scrollIntoView({block:'start',behavior:document.documentElement.classList.contains('reduce-motion')?'auto':'smooth'});},'concept-jump-pill'));
  const first=valid.map(x=>x[1]).sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1)[0];target.insertBefore(nav,sections[0]||first);
}
function renderConcept() {
  flushNote();flushNote=()=>{};syncNote=()=>{};
  const token = ++renderToken;
  const concept = lesson.concepts[currentIndex];
  savedProgress.visit(concept.id);
  const D=window.BlanktimeData,C=window.BlanktimeLearningCore;
  if(spa)D.updateStudyMeta(currentCourseId,m=>({...m,visited:{...m.visited,[concept.id]:Date.now()}}));
  const quizState = quizStates.get(concept.id) || restoreQuizState(concept);
  quizStates.set(concept.id, quizState);
  if (window.MathJax?.typesetClear) window.MathJax.typesetClear([target]);
  target.replaceChildren();
  target.append(element("p", `觀念 ${currentIndex + 1} / ${lesson.concepts.length}`, "eyebrow"), element("h1", concept.title));
  if(spa){
    const star=button('',()=>D.updateStudyMeta(currentCourseId,m=>({...m,bookmarks:{...m.bookmarks,[concept.id]:{starred:!m.bookmarks?.[concept.id]?.starred,updatedAt:Date.now()}}})),'secondary-button concept-bookmark');
    star.id='concept-bookmark';target.append(star);
  }
  document.title = `${concept.title} · 留白日程`;
  if(concept.goal)target.append(rich('p',concept.goal,'lead concept-goal'));
  const prerequisites=(concept.prerequisites||[]).filter(x=>x.trim()&&!/^(教材指定的基礎知識|無|無需|無先備知識|無需先備知識)[。.]?$/.test(x.trim()));
  if(prerequisites.length){const chips=element('div',undefined,'prerequisite-chips');chips.setAttribute('aria-label','先備知識');for(const text of prerequisites)chips.append(rich('span',text));target.append(chips);}
  if(concept.takeaway)target.append(rich('p',concept.takeaway,'concept-takeaway'));
  const sourcePanel=element('details',undefined,'sources');sourcePanel.append(element('summary','教材來源'));
  if(concept.sourceSummary)sourcePanel.append(rich('p',concept.sourceSummary));
  const warnings=BlanktimeData.active()?.warnings||[];for(const warning of warnings)sourcePanel.append(rich('p',warning));
  const origins=[...new Set(concept.sections.map(s=>s.origin).filter(Boolean))];for(const origin of origins)sourcePanel.append(rich('p',origin));
  for(const section of concept.sections){
    const audit=section.title.trim()==='來源與編寫狀態',folded=section.collapsible===true||section.title.trim()==='選修長推導',area=element(folded?'details':'section',undefined,'teaching-section');
    area.append(rich(folded?'summary':'h2',section.title));section.blocks.forEach(block=>renderBlock(block,area));(audit?sourcePanel:target).append(area);
  }
  LectureWorkspace.setSubject(concept.subject||lesson.subject);
  for(const source of lesson.sources.filter(s=>concept.sources.includes(s.id))){sourcePanel.append(element('p',[source.title,source.author,source.edition,source.section,source.pages&&'頁碼 '+source.pages,source.pdfPages&&'PDF 第 '+source.pdfPages+' 頁'].filter(Boolean).join(' · ')));if(source.url&&/^https?:\/\//.test(source.url)){const a=element('a','查看來源');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';sourcePanel.append(a);}}
  const quiz = element("section", undefined, "quiz-panel");
  quiz.append(element("h2", "換你試試看"));
  const form = element("form");
  const fieldset = element("fieldset"); fieldset.append(rich("legend", concept.quiz.prompt));
  if(concept.quiz.diagram)fieldset.append(LectureFigures.figure(concept.quiz.diagram));
  const optionRows=[];
  function syncOptionMarks(){
    for(const [i,{label,mark,radio}] of optionRows.entries()){
      const submitted=quizState.attempted&&quizState.submittedChoice!==null;
      const right=submitted&&i===concept.quiz.answer,wrong=submitted&&!right&&i===quizState.submittedChoice;
      label.classList.toggle('is-correct',right);label.classList.toggle('is-wrong',wrong);
      mark.textContent=right?'✓':wrong?'✕':'';
      if(right||wrong)radio.setAttribute('aria-label',concept.quiz.options[i]+'，'+(right?'正確答案':'所選答案錯誤'));else radio.removeAttribute('aria-label');
    }
  }
  concept.quiz.options.forEach((option, i) => {
    const label = element("label", undefined, "option");
    const radio = element("input"); radio.type = "radio"; radio.name = "answer"; radio.value = String(i); radio.required = true;
    radio.checked = quizState.choice === i;
    radio.addEventListener("change", () => {
      quizState.choice = i;
      quizState.submittedChoice = null;
      solution.hidden = true;
      syncOptionMarks();
      quizState.correct = false;
      quizState.feedback = "已選擇答案，請確認你的理解。";
      feedback.textContent = quizState.feedback;
      feedback.classList.remove("correct");
    });
    const mark=element('span','','option-mark');mark.setAttribute('aria-hidden','true');optionRows.push({label,mark,radio});
    label.append(radio, mark, rich("span",`${String.fromCharCode(65 + i)}. ${option}`)); fieldset.append(label);
  });
  const feedback = element("p", quizState.feedback, "feedback"); feedback.setAttribute("role", "status");
  feedback.classList.toggle("correct", quizState.correct);
  const submit = element("button", quizState.attempted ? "再次提交答案" : "提交答案", "action-button quiz-submit"); submit.type = "submit";
  const solution = element("div", undefined, "solution"); solution.hidden = quizState.submittedChoice === null;
  syncOptionMarks();
  solution.setAttribute("aria-live", "polite");
  solution.append(element("h3", `正確答案：${String.fromCharCode(65 + concept.quiz.answer)}`));
  concept.quiz.explanations.forEach((explanation, i) => solution.append(rich("p", `${String.fromCharCode(65 + i)}. ${explanation}`)));
  if(concept.quiz.solution)solution.append(element('h3','完整解法'),rich('p',concept.quiz.solution));
  if(concept.quiz.examShortcut){const box=element('aside',undefined,'lesson-key-box');box.append(element('h3','考場最精簡寫法'),rich('p',concept.quiz.examShortcut));solution.append(box);}
  const input=draftInput(concept),label=element('label','你的推導（建議用一句話說明）');label.htmlFor=input.id;
  form.append(fieldset,label,input,submit);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const selected = new FormData(form).get("answer");
    if (selected === null) return;
    if(!Number.isInteger(Number(selected))||Number(selected)<0||Number(selected)>=concept.quiz.options.length)return;
    if(spa)window.BlanktimeLearningUI.touchRecentCourse(currentCourseId);
    const correct = Number(selected) === concept.quiz.answer;
    if(spa&&!correct)D.updateStudyMeta(currentCourseId,m=>C.recordLessonQuiz(m,concept.id,{correct}));
    quizState.choice = Number(selected);
    quizState.submittedChoice = Number(selected);
    quizState.attempted = true;
    if (correct) quizState.passed = true;
    quizState.correct = correct;
    quizState.feedback = quizFeedback(concept, correct);
    syncUnderstanding(continueButton, lockHint, concept.id, quizState);
    saveQuizAttempt(concept.id, quizState);
    refreshResetButton();
    feedback.textContent = quizState.feedback;
    feedback.classList.toggle("correct", correct);
    solution.hidden = false;
    syncOptionMarks();
    renderMath(solution);
    submit.textContent = "再次提交答案";
    if(correct&&!input.value.trim())feedback.append(document.createTextNode(' 你已選對答案；再補一句原因或第一條算式，確認自己能獨立推導。'));
  });
  quiz.append(form, feedback, solution); copyActions(concept,input,quiz); target.append(quiz);
  if (concept.numeric) {
    const n = concept.numeric;
    const numeric = element("section", undefined, "quiz-panel"); numeric.append(element("h2", "數值練習"));
    const nform = element("form"); const number = element("input"); number.type = "text"; number.inputMode = "decimal"; number.id = "numeric-answer";
    number.value = quizState.numericInput;
    number.addEventListener("input", () => { quizState.numericInput = number.value; });
    const nlabel = element("label", `${n.prompt}（單位 ${n.unit || "無"}，容許誤差 ±${n.tolerance}）`); nlabel.htmlFor = number.id;
    const nresult = element("p", quizState.numericFeedback); nresult.setAttribute("role", "status");
    const nsubmit = element("button", "核對數值", "secondary-button"); nsubmit.type = "submit";
    nform.append(nlabel, number, nsubmit); numeric.append(nform, nresult);
    nform.addEventListener("submit", e => {
      e.preventDefault();
      const correct = core.checkNumeric(number.value, n.answer, n.tolerance);
      quizState.numericFeedback = correct === null ? "請輸入有限的數字，單位不需輸入。" : correct ? "數值正確。" : "數值還不一致，請檢查單位、代入與計算。";
      nresult.textContent = quizState.numericFeedback;
      if(spa&&correct!==null)window.BlanktimeLearningUI.touchRecentCourse(currentCourseId);
    });
    target.append(numeric);
  }
  if(concept.practice){const p=concept.practice,panel=element('section',undefined,'quiz-panel practice-panel');panel.append(element('h2','進階無選項短題'),rich('p',p.prompt));if(p.diagram)panel.append(LectureFigures.figure(p.diagram));const draft=draftInput(concept,true),label=element('label','你的短題推導');label.htmlFor=draft.id;panel.append(label,draft);const answer=element('details');answer.append(element('summary','參考步驟與考場精簡寫法'));for(const step of Array.isArray(p.referenceSteps)?p.referenceSteps:[p.referenceSteps])answer.append(rich('p',step));if(p.examShortcut)answer.append(rich('p',p.examShortcut));answer.addEventListener('toggle',()=>{if(answer.open)renderMath(answer);});panel.append(answer);copyActions(concept,draft,panel,true);target.append(panel);}
  const nextTitle=concept.nextPreview||lesson.concepts[currentIndex+1]?.title;
  if(nextTitle){const preview=element('aside',undefined,'next-preview');preview.append(element('h3','下一課預告'),rich('p',nextTitle));target.append(preview);}
  if(spa)target.append(personalNote(concept));
  addJumpNav();
  const controls=element('div',undefined,'lesson-controls');
  const previous=button('← 上一課',()=>navigate(currentIndex-1),'secondary-button');previous.disabled=currentIndex===0;
  const nextIndex=currentIndex+1,isChapterEnd=nextIndex===lesson.concepts.length;
  const chapterIndex=catalog.chapters.findIndex(chapter=>chapter.id===lesson.id);
  const nextChapter=isChapterEnd?catalog.chapters.slice(chapterIndex+1).find(chapter=>chapter.concepts.length):null;
  const nextChapterUrl=nextChapter?'../'+nextChapter.path+'#'+encodeURIComponent(nextChapter.concepts[0].id):null;
  function advance(){
    if(!isChapterEnd)navigate(nextIndex);
    else if(nextChapter){
      if(spa)window.BlanktimeLearningUI.openConcept(currentCourseId,nextChapter.concepts[0].id);
      else location.assign(nextChapterUrl);
    }
  }
  const skip=button(!isChapterEnd?'下一課 →':nextChapter?'前往下一章 →':'返回課程頁',()=>{
    if(!isChapterEnd||nextChapter)advance();
    else if(spa)window.BlanktimeLearningUI.openHub(currentCourseId);
    else location.assign(view.querySelector('.nav-home').href);
  },'secondary-button skip-next');
  const continueButton=button(isChapterEnd?'我已理解，完成本章 ✓':'我已理解，下一個觀念 →',()=>{
    if (!canConfirmUnderstanding(concept.id, quizState)) return;
    savedProgress.complete(concept.id);try{window.BlanktimePlanner?.completeConcept?.(currentCourseId||window.BlanktimeData?.activeId?.(),concept.id);}catch{}if(spa){D.updateStudyMeta(currentCourseId,m=>C.recordConceptUnderstood(m,concept.id));window.BlanktimeLearningUI.touchRecentCourse(currentCourseId);}refreshProgress();
    if(!isChapterEnd||nextChapter)advance();
    else continueButton.textContent=lesson.concepts.every(c=>savedProgress.completed.includes(c.id))?'本章已完成 ✓':'本課已理解 ✓';
  },'action-button confirm-understood');
  const lockHint = element('p', understandingHint, 'source-note');
  lockHint.id = 'confirm-understood-hint';
  continueButton.setAttribute('aria-describedby', lockHint.id);
  syncUnderstanding(continueButton, lockHint, concept.id, quizState);
  controls.append(previous,skip,continueButton);target.append(lockHint,controls,sourcePanel);
  syncProgress();
  renderMath(target, token);
}
function renderMath(host, token = renderToken) {
  if(!BlanktimeStudyTools.hasMath(host.textContent))return;
  window.ensureLocalMathJax().then(() => {
    mathQueue=mathQueue.catch(()=>{}).then(()=>{if(token===renderToken&&host.isConnected)return window.MathJax.typesetPromise([host]);});return mathQueue;
  }).catch(() => { if(token===renderToken&&host.isConnected&&!host.querySelector('.math-load-note'))host.append(element('p','公式暫時以原始算式顯示，可稍後重試。','math-load-note')); });
}
function navigate(index) { if(spa){currentIndex=index;renderConcept();view.querySelector('.learning-reading-area').scrollTop=0;}else location.hash=lesson.concepts[index].id; }
function selectHash() {
  const index = lesson.concepts.findIndex(c => `#${c.id}` === location.hash);
  currentIndex = index >= 0 ? index : 0;
  renderConcept();
  view.querySelector("#sidebar").classList.remove("is-open");
  view.querySelector("#menu-toggle").setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0, behavior: "auto" });
}
view.querySelector("#menu-toggle").addEventListener("click", e => {
  const open = e.currentTarget.getAttribute("aria-expanded") !== "true";
  e.currentTarget.setAttribute("aria-expanded", String(open)); view.querySelector("#sidebar").classList.toggle("is-open", open);
});
view.querySelector("#reset-progress")?.addEventListener("click", async () => {
  const key = quizCacheKey();
  const owner = window.BlanktimeStore?.owner;
  if (!await BlanktimeDialogs.ask('要重設這門課程的理解進度嗎？登入時會同步到其他裝置。')) return;
  if (key !== quizCacheKey() || owner !== window.BlanktimeStore?.owner) return;
  try { quizStore().removeItem(key); } catch {}
  savedProgress.reset();
  quizStates.clear();
  renderConcept();
});
function open(pkg,conceptId){
  flushNote();flushNote=()=>{};syncNote=()=>{};
  const changed=currentCourseId!==pkg.courseId;
  if(changed){quizStates.clear();drafts.clear();answerImages.clear();}
  catalog=core.validateCatalog(BlanktimeData.catalog());
  const chapter=catalog.chapters.find(c=>c.concepts.some(x=>x.id===conceptId));
  if(!chapter)throw Error('找不到對應觀念');
  lesson=core.validateLesson(pkg.lessons.find(l=>l.id===chapter.id),chapter);
  // The course identity is kept separately from package data (never mutate imported JSON).
  currentCourseId=pkg.courseId;
  savedProgress=core.storage(window.BlanktimeStore||localStorage);
  currentIndex=lesson.concepts.findIndex(c=>c.id===conceptId);
  view.querySelector('#chapter-name').textContent=chapter.title;
  renderConcept();
}
function syncProgress(){
  if (!lesson) return;
  syncNote();
  const conceptId = lesson.concepts[currentIndex].id;
  const star=target.querySelector('#concept-bookmark');
  if(star){const starred=!!window.BlanktimeData.studyMeta(currentCourseId).bookmarks?.[conceptId]?.starred;star.textContent=starred?'★ 已收藏':'☆ 收藏重點';star.setAttribute('aria-pressed',String(starred));}
  const confirm = target.querySelector('.confirm-understood');
  if (confirm) syncUnderstanding(confirm, target.querySelector('#confirm-understood-hint'), conceptId, quizStates.get(conceptId));
  refreshProgress();
}
if(!spa){
(async () => {
  try {
    catalog = core.validateCatalog(await getJSON("../content/catalog.json"));
    const chapter = catalog.chapters.find(c => c.id === document.body.dataset.chapter);
    if (!chapter) throw Error("這個章節尚未加入教材。請先回首頁查看已開放的章節。");
    lesson = core.validateLesson(await getJSON(`../content/${chapter.id}/lesson.json`), chapter);
    if (!lesson.concepts.length) throw Error("本章尚未加入觀念。");
    view.querySelector("#chapter-name").textContent = chapter.title;
    if (!location.hash) {
      const resume = core.resumeConcept([chapter], savedProgress.completed, savedProgress.lastId);
      history.replaceState(null, "", `#${resume.concept.id}`);
    }
    window.addEventListener("hashchange", selectHash); selectHash();
  } catch (error) {
    target.replaceChildren(element("h1", "教材準備中"), element("p", error.message));
    if(view.querySelector("#progress-label"))view.querySelector("#progress-label").textContent = "尚未開放";
    if(view.querySelector("#reset-progress"))view.querySelector("#reset-progress").disabled = true;
  }
})();


}
return {open,syncProgress,invalidate(){flushNote();flushNote=()=>{};syncNote=()=>{};renderToken++;quizStates.clear();drafts.clear();lesson=null;currentCourseId=null;},get courseId(){return currentCourseId;},get conceptId(){return lesson?.concepts[currentIndex]?.id;}};
}
window.BlanktimeLessonView={create:createLessonView};
if(!document.querySelector('#learning-reader')){
  const standalone=createLessonView(document,false);
  window.addEventListener('blanktime:store-change',e=>{if(e.detail.source==='remote')standalone.syncProgress();});
}
})();
