/* Browser test: open scripts/math-render.test.html over the normal local server. */
(async()=>{
  'use strict';
  const result=document.getElementById('result'),host=document.getElementById('fixture');
  const assert=(condition,message)=>{if(!condition)throw Error(message);};
  const add=(id,text)=>{const p=document.createElement('p');p.id=id;p.textContent=text;host.append(p);return p;};
  try{
    await window.MathJax.startup.promise;
    const formula=add('formula','\\[N=\\frac{nq}{1}\\]'),question=add('question','題幹：\\(N=3\\times4\\)'),option=add('option','B. \\(12\\)');
    await window.MathJax.typesetPromise([host]);
    for(const target of [formula,question,option])assert(target.querySelector('mjx-container[jax="CHTML"] mjx-math'),target.id+' 未產生 CHTML 字形');
    const explanation=add('explanation','作答後解析：\\[N=3\\times4=12\\]');
    await window.MathJax.typesetPromise([explanation]);
    assert(explanation.querySelector('mjx-container[jax="CHTML"] mjx-math'),'即時解析未產生 CHTML');
    assert(!host.querySelector('[data-mjx-error]'),'公式解析錯誤');
    await document.fonts.ready;
    const fontURL=new URL('../modules/learning/assets/vendor/mathjax/output/chtml/fonts/woff-v2/',location.href);
    const fontFiles=["MathJax_AMS-Regular.woff2", "MathJax_Calligraphic-Bold.woff2", "MathJax_Calligraphic-Regular.woff2", "MathJax_Fraktur-Bold.woff2", "MathJax_Fraktur-Regular.woff2", "MathJax_Main-Bold.woff2", "MathJax_Main-Italic.woff2", "MathJax_Main-Regular.woff2", "MathJax_Math-BoldItalic.woff2", "MathJax_Math-Italic.woff2", "MathJax_Math-Regular.woff2", "MathJax_SansSerif-Bold.woff2", "MathJax_SansSerif-Italic.woff2", "MathJax_SansSerif-Regular.woff2", "MathJax_Script-Regular.woff2", "MathJax_Size1-Regular.woff2", "MathJax_Size2-Regular.woff2", "MathJax_Size3-Regular.woff2", "MathJax_Size4-Regular.woff2", "MathJax_Typewriter-Regular.woff2", "MathJax_Vector-Bold.woff2", "MathJax_Vector-Regular.woff2", "MathJax_Zero.woff2"];
    // Exercise every shipped font, including fonts not needed by this small fixture.
    for(const [i,file] of fontFiles.entries())await new FontFace('OfflineFont'+i,'url("'+new URL(file,fontURL).href+'") format("woff2")').load();
    const css=[...document.querySelectorAll('style')].map(s=>s.textContent).join('\n');
    assert(css.includes('.woff2')&&!css.includes('cdn.jsdelivr'),'font-face 非本地 WOFF2');
    const urls=[...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m=>new URL(m[1],location.href));
    assert(urls.length>0&&urls.every(u=>u.origin===location.origin&&u.pathname.includes('/woff-v2/')&&u.pathname.endsWith('.woff2')),'font-face 字型路徑錯誤');
    const resources=performance.getEntriesByType('resource');
    assert(resources.every(r=>new URL(r.name).origin===location.origin),'測試載入了外部資源');
    const fonts=resources.filter(r=>/\.woff2(\?|$)/i.test(r.name));assert(new Set(fonts.map(r=>new URL(r.name).pathname)).size===23,'未完整驗證23份字型');assert(fonts.every(r=>r.responseStatus===undefined||r.responseStatus===200),'字型載入失敗');
    result.textContent='PASS：公式、題幹、選項與動態解析共 4 個 CommonHTML；23 份本地 WOFF2 字型完整載入，零外部資源。';document.title='PASS · 本機 MathJax';
  }catch(error){result.textContent='FAIL：'+error.message;document.title='FAIL · 本機 MathJax';console.error(error);}
})();
