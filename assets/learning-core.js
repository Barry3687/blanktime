(function(scope){
  'use strict';
  function summary(pkg,completed=[],mastery={},schedule={},now=Date.now()){
    const ids=new Set(pkg.lessons.flatMap(l=>l.concepts.map(c=>c.id)));
    const done=new Set(completed.filter(id=>ids.has(id)));
    const chapters=pkg.lessons.map(l=>({id:l.id,title:l.title,total:l.concepts.length,done:l.concepts.filter(c=>done.has(c.id)).length,mastery:mastery[l.id]||pkg.study?.find(s=>s.chapterId===l.id)?.mastery||'未評估'}));
    const at=schedule.deadlines?.[pkg.courseId]?.at||null;
    const diff=at?new Date(at).getTime()-now:null;
    const countdown=diff===null?'':diff<0?'期限已過':diff<3600000?'不到 1 小時':diff<86400000?'剩餘 '+Math.ceil(diff/3600000)+' 小時':'剩餘 '+Math.ceil(diff/86400000)+' 天';
    return {courseId:pkg.courseId,title:pkg.title,revision:pkg.revision,total:ids.size,done:done.size,chapters,at,countdown,classes:(schedule.courses||[]).filter(c=>c.linkedCourseId===pkg.courseId).map(c=>({professor:c.professor||'',room:c.room||''}))};
  }
  function next(pkg,completed=[],last=''){
    const all=pkg.lessons.flatMap(l=>l.concepts.map(c=>({chapterId:l.id,conceptId:c.id})));
    return all.find(x=>x.conceptId===last&&!completed.includes(x.conceptId))||all.find(x=>!completed.includes(x.conceptId))||all[0]||null;
  }
  function position(x,y,width,height,vw,vh){return {left:Math.max(8,Math.min(x,vw-width-8)),top:Math.max(8,Math.min(y,vh-height-8))};}
  function moved(start,point){return Math.hypot(point.x-start.x,point.y-start.y)>10;}
  function recent(ids,courses){if(!Array.isArray(ids))ids=[];return [...new Set([...ids,...Object.keys(courses)])].filter(id=>Object.hasOwn(courses,id));}
  const api={summary,next,position,moved,recent};if(typeof module!=='undefined')module.exports=api;else scope.BlanktimeLearningCore=api;
})(typeof window==='undefined'?globalThis:window);
