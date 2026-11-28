"use strict";
document.querySelector('a.nav-home[aria-current="page"]')?.addEventListener('click',event=>{
  event.preventDefault();window.scrollTo({top:0,behavior:document.documentElement.classList.contains('reduce-motion')?'auto':'smooth'});
});
const chapterList = document.querySelector('#standalone-courses');
function render(){
 const S=window.BlanktimeStore,D=window.BlanktimeData,C=window.BlanktimeLearningCore;chapterList.replaceChildren();
 const schedule=JSON.parse(S.getItem('blanktime:planner:v1')||'{}');
 for(const pkg of Object.values(D.library().courses)){
  const row=C.summary(pkg,D.progress(pkg.courseId),{},schedule),a=document.createElement('a');a.className='learning-course-card';
  const t=C.next(pkg,D.progress(pkg.courseId),S.getItem('blanktime:learning:progress:'+pkg.courseId+':last'));
  a.href='chapters/lesson.html?chapter='+encodeURIComponent(t.chapterId)+'&v=learning-grid1#'+t.conceptId;a.onclick=()=>D.select(pkg.courseId);
  for(const [tag,text] of [['h2',row.title],['p','v'+row.revision+' · '+row.chapters.length+' 章'],['p','已理解 '+row.done+' / '+row.total+' 觀念'],['p',row.at?new Date(row.at).toLocaleString('zh-TW')+' · '+row.countdown:'尚未設定考試／複習期限'],['span','進入學習 →']]){const e=document.createElement(tag);e.textContent=text;a.append(e);}
  chapterList.append(a);
 }
 if(!chapterList.children.length){const p=document.createElement('p');p.textContent='尚未加入教材，請按 ＋ 開啟留白日程匯入。';chapterList.append(p);}
}
render();window.addEventListener('blanktime:store-change',render);
