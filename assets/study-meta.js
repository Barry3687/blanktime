(function(scope){
  'use strict';
  const V=scope.BlanktimeValue||(typeof module!=='undefined'?require('./value.js'):null);
  const courseFields=['folders','chapterFolders','courseNotes'];
  const fields=['visited','mistakes','bookmarks','mock','reviews','notes',...courseFields];
  const validId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id);
  function normalizeTags(tags){
    return [...new Set(tags.map(t=>t.trim().replace(/^#+/,'').trim()).filter(t=>t.length&&t.length<=30))].slice(0,20);
  }
  const deleted=r=>r.deleted===undefined||typeof r.deleted==='boolean';
  const counter=value=>Number.isSafeInteger(value)&&value>=0;
  const shapes={
    mistakes:r=>typeof r.active==='boolean'&&counter(r.wrongCount)&&counter(r.recoveryStreak),
    bookmarks:r=>typeof r.starred==='boolean',
    mock:r=>counter(r.correctCount)&&counter(r.wrongCount)&&counter(r.streak)&&[null,'correct','wrong'].includes(r.lastResult),
    reviews:r=>counter(r.lastReviewedAt)&&counter(r.streak)&&Number.isInteger(r.intervalDays)&&r.intervalDays>=1&&r.intervalDays<=60&&
      (r.easeFactor===undefined||Number.isFinite(r.easeFactor)&&r.easeFactor>=1.3&&r.easeFactor<=3),
    notes:r=>typeof r.text==='string'&&r.text.length<=4000,
    folders:r=>typeof r.name==='string'&&r.name.trim().length>0&&r.name.trim().length<=40&&counter(r.order)&&r.order<=10000&&deleted(r),
    chapterFolders:r=>r.folderId===null||validId(r.folderId),
    courseNotes:r=>typeof r.title==='string'&&r.title.trim().length>0&&r.title.trim().length<=120&&typeof r.content==='string'&&r.content.length<=50000&&deleted(r)&&
      (r.tags===undefined||Array.isArray(r.tags)&&r.tags.length<=20&&r.tags.every(t=>typeof t==='string'&&normalizeTags([t]).length))
  };
  function clean(meta,allowed=null,allowedChapters=null){
    const result={};
    for(const field of fields){
      const entries=Object.entries(meta?.[field]||{}).filter(([id,value])=>{
        if(courseFields.includes(field)){
          if(field==='chapterFolders'?(!id.trim()||id.length>120||allowedChapters&&!allowedChapters.has(id)):!validId(id))return false;
        }else if(!/^ch\d{2}-c\d{2}$/.test(id)||allowed&&!allowed.has(id))return false;
        if(field==='visited')return Number.isFinite(value)&&value>=0;
        if(!value||!Number.isFinite(value.updatedAt)||value.updatedAt<0)return false;
        return shapes[field](value);
      });
      if(field==='courseNotes')entries.sort((a,b)=>b[1].updatedAt-a[1].updatedAt||(a[0]<b[0]?-1:a[0]>b[0]?1:0)).splice(100);
      if(entries.length)result[field]=Object.fromEntries(entries.map(([id,row])=>{
        if(field==='folders')return [id,{name:row.name.trim(),order:row.order,updatedAt:row.updatedAt,...(row.deleted!==undefined?{deleted:row.deleted}:{})}];
        if(field==='chapterFolders')return [id,{folderId:row.folderId,updatedAt:row.updatedAt}];
        if(field==='courseNotes')return [id,{title:row.title.trim(),content:row.content,updatedAt:row.updatedAt,...(row.tags?{tags:normalizeTags(row.tags)}:{}),...(row.deleted!==undefined?{deleted:row.deleted}:{})}];
        return [id,row];
      }));
    }
    return result;
  }
  function merge(local,remote){
    const left=clean(local),right=clean(remote),out={};
    for(const field of fields){
      const rows=Object.assign(Object.create(null),right[field]);
      for(const [id,a] of Object.entries(left[field]||{})){
        const b=Object.hasOwn(rows,id)?rows[id]:null;
        if(field==='visited'){rows[id]=Math.max(a,b||0);continue;}
        if(!b){rows[id]={...a};continue;}
        const winner=a.updatedAt>b.updatedAt||a.updatedAt===b.updatedAt&&courseFields.includes(field)&&V.canonical(a)>V.canonical(b)?a:b;
        rows[id]={...winner};
        for(const key of field==='mock'?['correctCount','wrongCount']:field==='mistakes'?['wrongCount']:[])rows[id][key]=Math.max(a[key]||0,b[key]||0);
      }
      if(Object.keys(rows).length)out[field]=rows;
    }
    return clean(out);
  }
  const api={clean,merge,normalizeTags,key:id=>'blanktime:study-meta:'+id};
  scope.BlanktimeStudyMeta=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
