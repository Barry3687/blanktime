(() => {
  'use strict';
  const store = window.BlanktimeStore || localStorage;
  const KEY = 'blanktime:library:v1';
  const ACTIVE = 'blanktime:active-course:v1';
  function library() {
    const raw = JSON.parse(store.getItem(KEY) || '{"courses":{}}');
    if (!raw || typeof raw.courses !== 'object' || Array.isArray(raw.courses)) throw Error('教材資料無法讀取，請保留備份後再試。');
    raw.trash ||= {};raw.removed ||= {};raw.states ||= {};return raw;
  }
  function activeId() { try { return store.getItem(ACTIVE) || ''; } catch { return ''; } }
  function active() { try { return library().courses[activeId()] || null; } catch { return null; } }
  function select(id) {
    if (!Object.hasOwn(library().courses, id)) throw Error('找不到課程');
    store.setItem(ACTIVE, id);
  }
  function importPackage(pkg, targetId='', {prepared=false}={}) {
    pkg=window.BlanktimeLearningCore.normalizePackage(pkg);window.BlanktimeValidate(pkg);
    const next = library(), previous = next.courses[pkg.courseId];
    if(next.removed[pkg.courseId])throw Error('這個課程 ID 已永久清除，請以新的 courseId 建立課程');
    if(next.trash[pkg.courseId])throw Error('課程在垃圾桶內，請先還原再更新教材');
    if(prepared){if(previous&&(pkg.revision<previous.revision||pkg.revision===previous.revision&&!window.BlanktimeValue.equal(pkg,previous)))throw Error('教材已更新，請重新預覽後再匯入。');}
    else pkg=window.BlanktimeLearningCore.automaticRevision(previous,pkg);
    window.BlanktimeValidate(pkg);
    // One library write commits the validated package; progress has a separate key.
    next.courses = { ...next.courses, [pkg.courseId]: pkg };
    if(next.states[pkg.courseId])next.states[pkg.courseId].package=pkg;
    if(targetId){const schedule=window.BlanktimePlanner.read(),bound=window.BlanktimeLearningCore.bindMaterial(schedule,library().courses,targetId,pkg.courseId);store.batch([[KEY,JSON.stringify(next)],['blanktime:planner:v1',JSON.stringify(bound)]]);}else store.setItem(KEY, JSON.stringify(next));
    try { store.setItem(ACTIVE, pkg.courseId); } catch {}
    return pkg;
  }
  function mergePackageChapters(targetCourseId,incomingPkg,now=Date.now()){
    const next=library(),existing=next.courses[targetCourseId];
    if(next.removed[targetCourseId])throw Error('這個課程 ID 已永久清除，無法合併教材');
    if(next.trash[targetCourseId])throw Error('目標課程在垃圾桶內，請先還原再合併');
    if(!existing)throw Error('請選擇已有使用中教材的目標課程，才能合併章節');
    const result=window.BlanktimeLearningCore.mergeChapters(existing,incomingPkg,{validatePackage:window.BlanktimeValidate});window.BlanktimeValidate(result.mergedPkg);
    const pk='blanktime:learning:progress:'+targetCourseId,sk='blanktime:planner:v1',removed=new Set(result.removedConceptIds),last=store.getItem(pk+':last');
    const schedule=JSON.parse(store.getItem(sk)||'null')||window.BlanktimePlannerCore.blank(),clean=window.BlanktimeLearningCore.removeConceptPlans(schedule,targetCourseId,result.removedConceptIds,now);
    next.courses[targetCourseId]=result.mergedPkg;if(next.states[targetCourseId])next.states[targetCourseId].package=result.mergedPkg;
    store.batch([[KEY,JSON.stringify(next)],[pk,JSON.stringify(progress(targetCourseId).filter(id=>!removed.has(id)))],[pk+':last',removed.has(last)?null:last],[sk,JSON.stringify(clean.schedule)],...(store.getItem(metaKey(targetCourseId))!==null?[metaEntry(targetCourseId,result.mergedPkg)]:[])],'chapter-merge');
    window.dispatchEvent(new Event('blanktime:library-refresh'));return {...result,removedEventIds:clean.removedEventIds};
  }
  function deleteChapter(courseId,chapterId,now=Date.now()){
    const next=library(),pkg=next.courses[courseId];if(!pkg)throw Error('這門課的教材已不在課程清單，請重新查看');
    const progressKey='blanktime:learning:progress:'+courseId,masteryKey='blanktime:mastery:'+courseId,scheduleKey='blanktime:planner:v1';
    const schedule=JSON.parse(store.getItem(scheduleKey)||'null')||window.BlanktimePlannerCore.blank();
    const result=window.BlanktimeLearningCore.removeChapter(pkg,chapterId,{completed:progress(courseId),lastId:store.getItem(progressKey+':last'),mastery:JSON.parse(store.getItem(masteryKey)||'{}'),schedule,now});
    if(result.lastChapter){lifecycle(courseId,'trash');return result;}
    window.BlanktimeValidate(result.nextPkg);next.courses[courseId]=result.nextPkg;if(next.states[courseId])next.states[courseId].package=result.nextPkg;
    // Commit all local keys before notifications; a failed write rolls everything back.
    store.batch([[KEY,JSON.stringify(next)],[progressKey,JSON.stringify(result.completed)],[progressKey+':last',result.lastId],[masteryKey,JSON.stringify(result.mastery)],[scheduleKey,JSON.stringify(result.schedule)],...(store.getItem(metaKey(courseId))!==null?[metaEntry(courseId,result.nextPkg)]:[])],'chapter-delete');
    window.dispatchEvent(new Event('blanktime:library-refresh'));return result;
  }
  function catalog() {
    const pkg = active();
    return {version:1, chapters: (pkg?.lessons || []).map(lesson => ({id:lesson.id, title:lesson.title, path:`chapters/lesson.html?chapter=${encodeURIComponent(lesson.id)}&v=learning-grid1`, concepts:lesson.concepts.map(c => ({id:c.id,title:c.title}))}))};
  }
  async function json(path) {
    const pkg = active();
    if (pkg && path.endsWith('catalog.json')) return catalog();
    const id = path.match(/content\/([^/]+)\/lesson\.json$/)?.[1];
    if (pkg && id) {
      const lesson = pkg.lessons.find(x => x.id === id);
      if (!lesson) throw Error('找不到章節');
      return lesson;
    }
    const response = await fetch(path);
    if (!response.ok) throw Error('無法讀取教材');
    return response.json();
  }
  const metaKey=id=>'blanktime:study-meta:'+id;
  function studyMeta(id){return JSON.parse(store.getItem(metaKey(id))||'{}');}
  function metaEntry(id,pkg){const meta=window.BlanktimeStudyMeta.clean(studyMeta(id),new Set(pkg.lessons.flatMap(l=>l.concepts.map(c=>c.id))));return [metaKey(id),Object.keys(meta).length?JSON.stringify(meta):null];}
  function updateStudyMeta(id,update){
    const pkg=library().courses[id];if(!pkg)return;
    const before=studyMeta(id),next=window.BlanktimeStudyMeta.clean(update(before),new Set(pkg.lessons.flatMap(l=>l.concepts.map(c=>c.id))));
    if(JSON.stringify(before)!==JSON.stringify(next))store.setItem(metaKey(id),JSON.stringify(next));
  }
  function resetStudyProgress(id){
    const meta=studyMeta(id);delete meta.reviews;
    const key='blanktime:learning:progress:'+id;
    store.batch([[key,null],[key+':last',null],['blanktime:quiz-state:'+id,null],[metaKey(id),Object.keys(meta).length?JSON.stringify(meta):null]],'study-reset');
  }
  function progress(id = activeId()) {
    return JSON.parse(store.getItem('blanktime:learning:progress:' + id) || '[]');
  }
  function putDocument(doc,source='local') {
    window.BlanktimeCourseState.validate(doc,window.BlanktimeValidate);
    store.setItem(KEY,JSON.stringify(window.BlanktimeCourseState.apply(library(),doc)),source);
    if(window.BlanktimeCourseState.status(doc)==='purged'){
      for(const key of ['blanktime:learning:progress:'+doc.courseId,'blanktime:learning:progress:'+doc.courseId+':last','blanktime:mastery:'+doc.courseId,metaKey(doc.courseId)])store.removeItem(key,source);
    }
    window.dispatchEvent(new Event('blanktime:library-refresh'));
  }
  function expire(now=Date.now()) { for(const doc of Object.values(library().trash))if(now>=doc.purgeAt)putDocument(window.BlanktimeCourseState.purge(doc,now,crypto.randomUUID())); }
  function lifecycle(id,action) {
    const doc=window.BlanktimeCourseState.documents(library())[id];if(!doc)throw Error('找不到課程');
    putDocument(window.BlanktimeCourseState[action](doc,Date.now(),crypto.randomUUID()));
  }
  function openConcept(courseId,conceptId,{exact=false}={}) {
    const p=library().courses[courseId];if(!p)throw Error('課程已刪除或尚未同步');
    const l=p.lessons.find(x=>x.concepts.some(c=>c.id===conceptId));if(!l)throw Error('找不到對應觀念');
    const done=progress(courseId),target=!exact&&done.includes(conceptId)?l.concepts.find(c=>!done.includes(c.id))||l.concepts.find(c=>c.id===conceptId):l.concepts.find(c=>c.id===conceptId);
    select(courseId);window.dispatchEvent(new Event('blanktime:course-selected'));document.querySelector('[data-page="materials"]').click();
    window.BlanktimeLearningUI.openConcept(courseId,target.id);
  }
  window.BlanktimeData = {studyMeta,updateStudyMeta,resetStudyProgress,mergePackageChapters,deleteChapter,library, activeId, active, select, importPackage, catalog, json, progress,putDocument,expire,lifecycle,openConcept};
  const chapter = new URLSearchParams(location.search).get('chapter');
  if (chapter) document.body.dataset.chapter = chapter;
})();
