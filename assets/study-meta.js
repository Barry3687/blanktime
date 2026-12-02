(function(scope){
  'use strict';
  const fields=['visited','mistakes','bookmarks','mock','reviews','notes'];
  const counter=value=>Number.isSafeInteger(value)&&value>=0;
  const shapes={
    mistakes:r=>typeof r.active==='boolean'&&counter(r.wrongCount)&&counter(r.recoveryStreak),
    bookmarks:r=>typeof r.starred==='boolean',
    mock:r=>counter(r.correctCount)&&counter(r.wrongCount)&&counter(r.streak)&&[null,'correct','wrong'].includes(r.lastResult),
    reviews:r=>counter(r.lastReviewedAt)&&counter(r.streak)&&Number.isInteger(r.intervalDays)&&r.intervalDays>=1&&r.intervalDays<=30,
    notes:r=>typeof r.text==='string'&&r.text.length<=4000
  };
  function clean(meta,allowed){
    const result={};
    for(const field of fields){
      const entries=Object.entries(meta?.[field]||{}).filter(([id,value])=>{
        if(!/^ch\d{2}-c\d{2}$/.test(id)||allowed&&!allowed.has(id))return false;
        if(field==='visited')return Number.isFinite(value)&&value>=0;
        if(!value||!Number.isFinite(value.updatedAt)||value.updatedAt<0)return false;
        return shapes[field](value);
      });
      if(entries.length)result[field]=Object.fromEntries(entries);
    }
    return result;
  }
  function merge(local,remote){
    const left=clean(local),right=clean(remote),out={};
    for(const field of fields){
      const rows={...right[field]};
      for(const [id,a] of Object.entries(left[field]||{})){
        const b=rows[id];
        if(field==='visited'){rows[id]=Math.max(a,b||0);continue;}
        if(!b){rows[id]={...a};continue;}
        const winner=a.updatedAt>b.updatedAt?a:b;
        rows[id]={...winner};
        for(const key of field==='mock'?['correctCount','wrongCount']:field==='mistakes'?['wrongCount']:[])rows[id][key]=Math.max(a[key]||0,b[key]||0);
      }
      if(Object.keys(rows).length)out[field]=rows;
    }
    return out;
  }
  const api={clean,merge,key:id=>'blanktime:study-meta:'+id};
  scope.BlanktimeStudyMeta=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
