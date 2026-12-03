(function(scope){
  'use strict';
  function observe(state,timer){
    if(!timer)return state;
    if(timer.phase==='focus'&&['running','paused'].includes(timer.status)){
      if(state.active?.id===timer.id)return state;
      return {...state,active:{id:timer.id,courseId:state.courseId}};
    }
    // A focus completion message may follow the timer-store update. Keep the
    // completed session's attribution through the break.
    return state;
  }
  function enter(state,courseId){
    if(state.lockedManual||state.courseId===courseId)return state;
    return {...state,courseId};
  }
  function choose(state,courseId){return {...state,courseId,lockedManual:true};}
  function finish(state,message,visibleCourse,now){
    if(message.phase==='break')return {state:{courseId:visibleCourse,lockedManual:false,active:null},tag:null};
    if(message.phase!=='focus'||!message.recordId)return {state,tag:null};
    const courseId=state.active?.id===message.recordId?state.active.courseId:state.courseId;
    return {state,tag:courseId?{courseId,updatedAt:now}:null};
  }
  const api={observe,enter,choose,finish,initial:()=>({courseId:null,lockedManual:false,active:null})};
  scope.BlanktimeFocusCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
