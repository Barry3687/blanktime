(function(scope){
  'use strict';
  // One local CommonHTML engine and font directory for the entire workspace session.
  const base=new URL('../',document.currentScript.src);
  const fontURL=new URL('modules/learning/assets/vendor/mathjax/output/chtml/fonts/woff-v2',base).href;
  scope.MathJax ||= {tex:{inlineMath:[['\\(','\\)'],['$','$']],processEscapes:true,displayMath:[['\\[','\\]']],packages:['base','ams','newcommand','noundefined','configmacros']},chtml:{fontURL,scale:1.04,minScale:0.78,adaptiveCSS:true},options:{enableMenu:false},startup:{typeset:false}};
  if(!scope.MathJax.startup?.promise)scope.MathJax.chtml={...scope.MathJax.chtml,fontURL,scale:1.04,minScale:0.78,adaptiveCSS:true};
  const source=new URL('modules/learning/assets/vendor/mathjax/tex-chtml.js?v=3.2.2',base).href;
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
