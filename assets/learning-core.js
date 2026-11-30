(function(scope){
  'use strict';
  const P=scope.BlanktimePlannerCore||(typeof module!=='undefined'?require('./planner-core.js'):null);
  function nextAvailableCourseId(baseId,library){
    if(typeof baseId!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(baseId))throw Error('教材識別碼格式錯誤');
    const used=new Set(['courses','trash','removed','states'].flatMap(key=>Object.keys(library?.[key]||{})));
    if(!used.has(baseId))return baseId;
    const tail=baseId.match(/^(.*)-(\d+)$/),stem=tail?tail[1]:baseId;let number=tail?BigInt(tail[2])+1n:2n;if(number<2n)number=2n;
    for(;;number++){const suffix='-'+number.toString(),room=160-suffix.length;if(room<1)throw Error('無法分配教材識別碼，請縮短原識別碼');const prefix=stem.slice(0,room).replace(/-+$/,'');if(!prefix)throw Error('無法分配教材識別碼');const id=prefix+suffix;if(!used.has(id))return id;}
  }
  function normalizePackage(pkg){const next=JSON.parse(JSON.stringify(pkg));if(next.revision===undefined)next.revision=1;return next;}
  function sameContent(a,b){const x={...a},y={...b};delete x.revision;delete y.revision;return samePackage(x,y);}
  function automaticRevision(current,pkg){
    const next=normalizePackage(pkg);if(current&&sameContent(current,next)){next.revision=current.revision;return next;}
    if(current)next.revision=Math.max(current.revision||0,next.revision||0)+1;
    if(!Number.isSafeInteger(next.revision)||next.revision<=0)throw Error('教材內部同步序號超出安全範圍，請先備份並重新建立課程');return next;
  }
  function prepareMaterialImport(pkg,library,schedule,targetId=''){
    const originalId=pkg.courseId,reason=Object.hasOwn(library.removed||{},originalId)?'removed':Object.hasOwn(library.trash||{},originalId)?'trash':null;
    let next=normalizePackage(pkg);if(reason)next.courseId=nextAvailableCourseId(originalId,library);
    const current=library.courses?.[next.courseId];
    next=automaticRevision(current,next);
    if(targetId)bindMaterial(schedule,library.courses||{},targetId,next.courseId);
    return {pkg:next,originalId,reason,targetId};
  }
  function samePackage(a,b){const V=scope.BlanktimeValue||(typeof module!=='undefined'?require('./value.js'):null);return V.equal(a,b);}
  function formalTitle(pkg,schedule){return [...(schedule.courses||[]),...(schedule.studyCourses||[])].find(c=>c.linkedCourseId===pkg.courseId&&c.title?.trim())?.title||pkg.title;}
  function summary(pkg,completed=[],mastery={},schedule={},now=Date.now()){
    const ids=new Set(pkg.lessons.flatMap(l=>l.concepts.map(c=>c.id)));
    const done=new Set(completed.filter(id=>ids.has(id)));
    const chapters=pkg.lessons.map(l=>({id:l.id,title:l.title,total:l.concepts.length,done:l.concepts.filter(c=>done.has(c.id)).length,mastery:mastery[l.id]||pkg.study?.find(s=>s.chapterId===l.id)?.mastery||'未評估'}));
    const deadline=P.courseDeadline(schedule,pkg.courseId),at=deadline.at;
    const diff=at?new Date(at).getTime()-now:null;
    const countdown=diff===null?'':diff<0?'期限已過':diff<3600000?'不到 1 小時':diff<86400000?'剩餘 '+Math.ceil(diff/3600000)+' 小時':'剩餘 '+Math.ceil(diff/86400000)+' 天';
    return {courseId:pkg.courseId,title:formalTitle(pkg,schedule),materialTitle:pkg.title,revision:pkg.revision,total:ids.size,done:done.size,pending:ids.size-done.size,chapters,at,deadlineTitle:deadline.title,deadlineEventId:deadline.event?.id||null,warning:diff!==null&&diff<=3*86400000,countdown,classes:(schedule.courses||[]).filter(c=>c.linkedCourseId===pkg.courseId).map(c=>({code:c.code||'',professor:c.professor||'',room:c.room||'',weekday:c.weekday,start:c.start,end:c.end}))};
  }

  function searchCourseConcepts(pkg,query,{completed=[]}={}){
    const plain=value=>String(value??'').normalize('NFKC').replace(/\\[()[\]]/g,'').replace(/[{}$]/g,'').replace(/\s+/g,' ').trim();
    const words=plain(query).toLowerCase().split(/\s+/).filter(Boolean);if(!words.length)return [];
    const done=new Set(completed),results=[];
    for(const [chapterIndex,chapter] of (pkg?.lessons||[]).entries())for(const [conceptIndex,concept] of (chapter.concepts||[]).entries()){
      const parts=[chapter.title,concept.title,concept.goal,concept.takeaway,...(concept.prerequisites||[])];
      for(const section of concept.sections||[]){parts.push(section.title);for(const block of section.blocks||[]){
        if(block.type==='text'||block.type==='formula')parts.push(block.text,block.formula);
        if(block.type==='list')parts.push(...(block.items||[]));
        if(block.type==='table')parts.push(...(block.headers||[]),...(block.rows||[]).flat(),block.caption);
        if(block.type==='box')parts.push(block.title,block.text,block.formula,...(block.items||[]),...(block.lines||[]));
      }}
      const texts=parts.map(plain).filter(Boolean),haystack=texts.join(' ').toLowerCase();if(!words.every(word=>haystack.includes(word)))continue;
      const score=text=>words.filter(word=>text.toLowerCase().includes(word)).length,candidates=[...texts.slice(2),...texts.slice(0,2)],excerpt=candidates.reduce((best,text)=>score(text)>score(best)?text:best,'')||texts[0]||'',at=Math.max(0,excerpt.toLowerCase().indexOf(words.find(word=>excerpt.toLowerCase().includes(word))||words[0])-32),snippet=(at?'…':'')+excerpt.slice(at,at+140)+(excerpt.length>at+140?'…':'');
      results.push({chapterId:chapter.id,chapterTitle:chapter.title,chapterIndex,conceptId:concept.id,conceptIndex,title:concept.title,completed:done.has(concept.id),snippet});
    }return results;
  }
  function next(pkg,completed=[],last=''){
    const all=pkg.lessons.flatMap(l=>l.concepts.map(c=>({chapterId:l.id,conceptId:c.id})));
    return all.find(x=>x.conceptId===last&&!completed.includes(x.conceptId))||all.find(x=>!completed.includes(x.conceptId))||all[0]||null;
  }
  function position(x,y,width,height,vw,vh){return {left:Math.max(8,Math.min(x,vw-width-8)),top:Math.max(8,Math.min(y,vh-height-8))};}
  function moved(start,point){return Math.hypot(point.x-start.x,point.y-start.y)>10;}
  function recent(ids,courses){if(!Array.isArray(ids))ids=[];return [...new Set([...ids,...Object.keys(courses)])].filter(id=>Object.hasOwn(courses,id));}
  function courseTasks(pkg,completed,mastery,schedule){
    const tasks=[],deadline=P.courseDeadline(schedule,pkg.courseId).at;
    for(const chapter of pkg.study){const lesson=pkg.lessons.find(l=>l.id===chapter.chapterId),grade=mastery[lesson.id]||chapter.mastery,chapterIndex=pkg.lessons.indexOf(lesson)+1;
      for(const task of chapter.tasks){if(completed.includes(task.conceptId))continue;const index=lesson.concepts.findIndex(c=>c.id===task.conceptId),concept=lesson.concepts[index];
        tasks.push({id:pkg.courseId+':'+task.conceptId,title:formalTitle(pkg,schedule)+'・第'+chapterIndex+'章・第'+(index+1)+'課 '+concept.title,courseId:pkg.courseId,conceptId:concept.id,chapterId:lesson.id,mastery:grade||null,minutes:['F','C'].includes(grade)?60:task.minutes,deadline,importance:({F:85,C:75,B:60,A:40,'A+':25})[grade]||65,prerequisites:task.prerequisiteIds.filter(id=>!completed.includes(id)).map(id=>pkg.courseId+':'+id)});
      }}return tasks;
  }
  function catalog(schedule={},packages={}){
    const groups=new Map(),hash=value=>{let n=14695981039346656037n;for(const ch of value)n=BigInt.asUintN(64,(n^BigInt(ch.codePointAt(0)))*1099511628211n);return n.toString(16);};
    const key=c=>c.linkedCourseId?'linked:'+c.linkedCourseId:P.normalizeCourseCode(c.code||'')?'code:'+P.normalizeCourseCode(c.code):'title:'+c.title.trim();
    const add=(c,manual=false)=>{const k=key(c),id=c.linkedCourseId|| (manual?c.id:'timetable:'+hash(k));let row=groups.get(k);if(!row){row={courseId:id,title:c.title.trim(),classes:[],slotIds:[],manualIds:[],aliases:[id],material:packages[id]||null};groups.set(k,row);}row[manual?'manualIds':'slotIds'].push(c.id);row.classes.push({...c,code:P.normalizeCourseCode(c.code||'')});if(!row.aliases.includes(c.id)&&manual)row.aliases.push(c.id);};
    for(const c of schedule.courses||[])add(c);for(const c of schedule.studyCourses||[])add(c,true);
    // A manually added linked course and fixed slots are represented by one card.
    const rows=[...groups.values()];for(const [id,pkg] of Object.entries(packages)){let row=rows.find(r=>r.courseId===id);if(!row){row={courseId:id,title:pkg.title,classes:[],slotIds:[],manualIds:[],aliases:[id],material:pkg};rows.push(row);}row.material=pkg;row.materialTitle=pkg.title;}
    const unified=new Map();for(const row of rows){const old=unified.get(row.courseId);if(!old){unified.set(row.courseId,row);continue;}for(const key of ['classes','slotIds','manualIds','aliases'])old[key]=[...new Set([...old[key],...row[key]])];if(row.material){old.material=row.material;old.materialTitle=row.material.title;}}return [...unified.values()];
  }
  function catalogSummary(row,completed,mastery,schedule,now=Date.now()){
    if(row.material)return {...row,...summary(row.material,completed,mastery,schedule,now),material:true,title:row.title,classes:row.classes};
    const deadline=P.courseDeadline(schedule,row.courseId),diff=deadline.at?Date.parse(deadline.at)-now:null;
    return {...row,revision:null,total:0,done:0,pending:0,chapters:[],at:deadline.at,deadlineTitle:deadline.title,deadlineEventId:deadline.event?.id||null,warning:diff!==null&&diff<=259200000,countdown:diff===null?'':diff<0?'期限已過':'剩餘 '+Math.ceil(diff/86400000)+' 天'};
  }
  function bindMaterial(schedule,packages,targetId,packageId,now=Date.now()){
    const row=catalog(schedule,packages).find(r=>r.courseId===targetId);if(!row)throw Error('目標課程已改變，請重新選擇');
    if(row.material&&row.courseId!==packageId)throw Error('這門課已有另一份教材，請更新原教材 courseId，或選擇其他課程');
    const out=JSON.parse(JSON.stringify(schedule)),ids=new Set(row.aliases);
    for(const c of out.courses)if(row.slotIds.includes(c.id)){c.linkedCourseId=packageId;c.updatedAt=now;}
    for(const c of out.studyCourses||[])if(row.manualIds.includes(c.id)){c.linkedCourseId=packageId;c.updatedAt=now;}
    for(const e of out.events)if(ids.has(e.courseId)){e.courseId=packageId;e.updatedAt=now;}
    out.deadlines||={};let current=out.deadlines[packageId];
    for(const id of ids)if(id!==packageId&&out.deadlines[id]?.at){const old=out.deadlines[id];if(current?.at&&current.at!==old.at){out.events.push({id:'migrated-deadline:'+id+':'+now,title:row.title+'・複習期限',courseId:packageId,date:P.dateKey(new Date(old.at)),deadline:old.at,type:'exam',source:'user',importance:95,includeCalendar:true,includeMatrix:true,completed:false,updatedAt:now});}else{current={...old,updatedAt:now};out.deadlines[packageId]=current;}out.deadlines[id]={at:null,updatedAt:now};}
    return P.validate(out);
  }
  function mergeChapters(existingPkg,incomingPkg,options={}){
    const validate=options.validatePackage||scope.BlanktimeValidate||(typeof module!=='undefined'?require('../skills/blanktime-study-coach/scripts/validate-package.cjs').validatePackage:null);
    if(!validate)throw Error('教材驗證器尚未載入');
    const existing=normalizePackage(existingPkg),incoming=normalizePackage(incomingPkg);
    for(const pkg of [existing,incoming])if(Array.isArray(pkg.warnings))pkg.warnings=pkg.warnings.filter(w=>typeof w!=='string'||w.trim()).map(w=>typeof w==='string'?w.trim():w);
    validate(existing);validate(incoming); // Incoming prerequisites must be valid without help from the old package.
    const prefixes=new Map(),prefix=id=>id.match(/^ch(\d{2})-/)?.[1];
    for(const chapter of [...existing.lessons,...incoming.lessons]){const key=prefix(chapter.id),used=prefixes.get(key);if(used&&used!==chapter.id)throw Error('章號 ch'+key+' 已使用章節 ID「'+used+'」；請沿用相同章節 ID 原地更新，或改用未使用的章號（本次為「'+chapter.id+'」）。');prefixes.set(key,chapter.id);}
    const lessons=new Map(existing.lessons.map(l=>[l.id,l])),study=new Map(existing.study.map(c=>[c.chapterId,c])),addedChapters=[],updatedChapters=[],removedConceptIds=[];
    const changed=new Set(incoming.lessons.map(l=>l.id));
    for(const chapter of incoming.lessons){const old=lessons.get(chapter.id);if(old){updatedChapters.push(chapter.id);const kept=new Set(chapter.concepts.map(c=>c.id));removedConceptIds.push(...old.concepts.filter(c=>!kept.has(c.id)).map(c=>c.id));}else addedChapters.push(chapter.id);lessons.set(chapter.id,chapter);}
    for(const chapter of incoming.study)study.set(chapter.chapterId,chapter);
    let mergedPkg={...existing};mergedPkg.lessons=[...lessons.values()].sort((a,b)=>Number(prefix(a.id))-Number(prefix(b.id)));mergedPkg.study=mergedPkg.lessons.map(l=>study.get(l.id));
    const order=new Map(mergedPkg.lessons.flatMap(l=>l.concepts).map((c,i)=>[c.id,i]));
    for(const chapter of mergedPkg.study)if(!changed.has(chapter.chapterId))for(const task of chapter.tasks)task.prerequisiteIds=task.prerequisiteIds.filter(id=>order.has(id)&&order.get(id)<order.get(task.conceptId));
    mergedPkg.warnings=[...new Set([...existing.warnings,...incoming.warnings])];mergedPkg.revision=incoming.revision;
    mergedPkg=automaticRevision(existing,mergedPkg);
    validate(mergedPkg);
    return {mergedPkg,addedChapters,updatedChapters,removedConceptIds,retainedChapters:existing.lessons.length-updatedChapters.length};
  }
  function removeConceptPlans(schedule,courseId,conceptIds,now=Date.now()){
    if(!Number.isFinite(now))throw Error('排程檢查時間錯誤');const removedIds=new Set(conceptIds),out=JSON.parse(JSON.stringify(schedule));
    const removed=out.events.filter(e=>e.courseId===courseId&&e.type==='study'&&e.source==='plan'&&(removedIds.has(e.conceptId)||conceptIds.some(id=>e.taskId===courseId+':'+id))&&!P.retainPlan(e,now));
    out.events=out.events.filter(e=>!removed.includes(e));out.tombstones=[...new Set([...(out.tombstones||[]),...removed.map(e=>e.id)])];return {schedule:P.validate(out),removedEventIds:removed.map(e=>e.id)};
  }
  function removeChapter(pkg,chapterId,{completed=[],lastId=null,mastery={},schedule=P.blank(),now=Date.now()}={}){
    const chapter=pkg.lessons.find(l=>l.id===chapterId);if(!chapter)throw Error('這個章節已刪除或不存在，請重新查看課程');
    const conceptIds=chapter.concepts.map(c=>c.id),deleted=new Set(conceptIds);
    if(pkg.lessons.length===1)return {lastChapter:true,conceptIds};
    const nextPkg=JSON.parse(JSON.stringify(pkg));nextPkg.lessons=nextPkg.lessons.filter(l=>l.id!==chapterId);nextPkg.study=nextPkg.study.filter(l=>l.chapterId!==chapterId);
    for(const chapter of nextPkg.study)for(const task of chapter.tasks)task.prerequisiteIds=task.prerequisiteIds.filter(id=>!deleted.has(id));
    nextPkg.revision+=1;if(!Number.isSafeInteger(nextPkg.revision))throw Error('教材版本過大，請先備份並重新建立教材');
    const nextMastery={...mastery};delete nextMastery[chapterId];
    const nextSchedule=JSON.parse(JSON.stringify(schedule));const removed=nextSchedule.events.filter(e=>e.courseId===pkg.courseId&&e.type==='study'&&e.source==='plan'&&(e.chapterId===chapterId||deleted.has(e.conceptId)||conceptIds.some(id=>e.taskId===pkg.courseId+':'+id))&&e.start&&!P.retainPlan(e,now));
    nextSchedule.events=nextSchedule.events.filter(e=>!removed.includes(e));nextSchedule.tombstones=[...new Set([...(nextSchedule.tombstones||[]),...removed.map(e=>e.id)])];
    return {lastChapter:false,nextPkg,conceptIds,completed:completed.filter(id=>!deleted.has(id)),lastId:deleted.has(lastId)?null:lastId,mastery:nextMastery,schedule:P.validate(nextSchedule)};
  }
  const api={searchCourseConcepts,normalizePackage,sameContent,automaticRevision,mergeChapters,removeConceptPlans,nextAvailableCourseId,prepareMaterialImport,removeChapter,catalog,catalogSummary,bindMaterial,summary,next,position,moved,recent,courseTasks};if(typeof module!=='undefined')module.exports=api;else scope.BlanktimeLearningCore=api;
})(typeof window==='undefined'?globalThis:window);
