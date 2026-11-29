(function(scope){
  'use strict';
  // A single local SVG engine lives for the entire workspace session.
  scope.MathJax ||= {tex:{inlineMath:[['\\(','\\)'],['$','$']],processEscapes:true,displayMath:[['\\[','\\]']],packages:['base','ams','newcommand','noundefined','configmacros']},svg:{fontCache:'local'},options:{enableMenu:false},startup:{typeset:false}};
  const source=new URL('modules/learning/assets/vendor/mathjax/tex-svg.js?v=3.2.2',new URL('../',document.currentScript.src)).href;
  let loading=null;
  scope.ensureLocalMathJax=function(){
    if(scope.MathJax?.startup?.promise)return scope.MathJax.startup.promise;
    if(loading)return loading;
    loading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=source;script.async=true;
      script.onload=()=>{if(!scope.MathJax?.startup?.promise){loading=null;script.remove();reject(Error('本機公式引擎未啟動'));return;}scope.MathJax.startup.promise.then(resolve,reject);};
      script.onerror=()=>{loading=null;script.remove();reject(Error('本機公式引擎暫時無法載入'));};document.head.append(script);
    });return loading;
  };
})(window);
