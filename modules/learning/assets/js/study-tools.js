(function(scope){
  'use strict';
  // Only emphasis and explicit line breaks are interpreted. HTML remains plain text.
  function inline(host,value){const doc=host.ownerDocument||document,text=String(value??'');let from=0;for(const m of text.matchAll(/\*\*([^]*?)\*\*|\n/g)){if(m.index>from)host.append(doc.createTextNode(text.slice(from,m.index)));if(m[0]==='\n')host.append(doc.createElement('br'));else{const strong=doc.createElement('strong');strong.append(doc.createTextNode(m[1]));host.append(strong);}from=m.index+m[0].length;}if(from<text.length)host.append(doc.createTextNode(text.slice(from)));return host;}
  function blockText(b){if(b.type==='table')return [b.headers.join(' | '),...b.rows.map(r=>r.join(' | '))].join('\n');if(b.type==='list')return b.items.join('\n');if(b.type==='box')return [b.title,b.text,b.formula,...(b.items||b.lines||[])].filter(Boolean).join('\n');return b.text||[b.alt,b.caption].filter(Boolean).join(' · ');}
  function reviewPrompt(lesson,concept,choice,draft,mode='review',practice=false){
    const sources=lesson.sources.filter(s=>concept.sources.includes(s.id)).map(s=>[s.title,s.section,s.pages&&'頁碼 '+s.pages,s.pdfPages&&'PDF 第 '+s.pdfPages+' 頁'].filter(Boolean).join('・'));
    const requests={review:'以7分制批改，各項1分：①選擇題正確性 ②題意與適用條件 ③公式來源與符號 ④獨立列式與推導邏輯 ⑤代入、運算與單位 ⑥結論與自我檢查 ⑦考場最精簡寫法。選對與能獨立推導分開評估，不因選對就判定精熟。先指出正確處與第一個錯誤，再補必要步驟。',help:'這步還不懂：找出我缺少的中間觀念，用白話與一個小例子補教，一次只問一件事，先不要直接給完整答案。',variation:'出一道同觀念、適度變化的題目或無選項短題，只用本課與先備，先不要公布答案，等我回答再批改。',exam:'根據本課做考前精簡複習：題型辨識、適用條件、關鍵公式、最短列式與常見陷阱，不引入未學概念。'};
    const grading=mode==='review'||mode==='exam'||!requests[mode];
    const question=practice?concept.practice.prompt:concept.quiz.prompt;
    const answer=practice?'無選項短題（見我的步驟）':choice===null||choice===undefined?'尚未選擇':String.fromCharCode(65+choice)+'. '+concept.quiz.options[choice];
    return ['請用繁體中文回答。'+(grading?'依教授筆記／投影片 ＞ 歷屆考古題 ＞ 原文書核對；教材不足就明說缺口，不假裝已批改。':''),requests[mode]||requests.review,
      '觀念：'+concept.title,concept.takeaway||concept.goal||'','本課內容：',...concept.sections.flatMap(s=>[s.title,...s.blocks.map(blockText)]),
      (practice?'短題：':'題目：')+question,...(practice?[]:concept.quiz.options.map((x,i)=>String.fromCharCode(65+i)+'. '+x)),
      '我的答案：'+answer,'我的步驟與算式：\n'+(draft||'尚未填寫'),'來源：'+(concept.sourceSummary||''),...sources].filter(Boolean).join('\n\n');
  }
  function chapterReviewPrompt({courseTitle,scopeTitle,lessons,completed=[],studyMeta={},mastery={}}){
    const done=new Set(completed);
    function brief(value,limit){
      return String(value??'').replace(/<svg\b[^>]*\/>|<svg\b[^>]*>(?:[\s\S]*?<\/svg\s*>|[\s\S]*)/gi,'')
        .replace(/<\/?(?:svg|path|g|div|span|p|script|iframe|img|strong|em|table|td|tr|figure|section|br)\b[^>]*>/gi,'').replace(/\s+/g,' ').trim().slice(0,limit);
    }
    const content=[];
    for(const lesson of lessons){
      content.push('【'+brief(lesson.title,160)+'】熟悉度：'+(brief(mastery[lesson.id],10)||'未評估'));
      for(const concept of lesson.concepts){
        const labels=[
          studyMeta.mistakes?.[concept.id]?.active&&'❌ 錯題本',
          !done.has(concept.id)&&'○ 尚未理解',
          studyMeta.bookmarks?.[concept.id]?.starred&&'★ 收藏'
        ].filter(Boolean);
        const formulas=new Set();
        for(const section of concept.sections||[])for(const block of section.blocks||[]){
          const value=block.type==='formula'?(block.formula||block.text):block.type==='box'?block.formula:null;
          const formula=brief(value,180);
          if(formula)formulas.add(formula);
        }
        const key=brief(concept.takeaway||concept.goal,170),note=brief(studyMeta.notes?.[concept.id]?.text,110);
        content.push('- '+brief(concept.title,160)+(labels.length?' ['+labels.join('｜')+']':'')+
          (key?'｜核心：'+key:'')+
          (formulas.size?'｜公式：'+[...formulas].join('；'):'')+
          (note?'｜我的筆記：'+note:''));
      }
    }
    return [
      '請用繁體中文擔任我的一對一考前複習教練，採用「以題帶觀念」。',
      '課程：'+brief(courseTitle,200),
      '本次複習範圍：'+brief(scopeTitle,200),
      '優先挑選 ❌ 錯題本、○ 尚未理解、★ 收藏與本範圍的核心考點。每次只出一道代表題，附足夠條件和情境。先不要公布答案或解析。',
      '等我回答或寫出思路後，先批改我的想法。借這道題的推導反推完整觀念，講清楚物理或數學直覺、公式的適用條件與考場陷阱。',
      '確認我聽懂後再出下一題，逐步覆蓋指定範圍。最後整理「本輪仍不熟的觀念清單」。如果現有摘要不足以確認考頻或題意，請明說。',
      '',
      ...content
    ].join('\n');
  }
  function hasMath(text){if(/\\[([]/.test(text))return true;let start=-1;for(let i=0;i<text.length;i++){if(text[i]==='\n'){start=-1;continue;}if(text[i]!=='$')continue;let slash=0;for(let j=i-1;j>=0&&text[j]==='\\';j--)slash++;if(slash%2)continue;if(start>=0&&i>start+1)return true;start=start<0?i:-1;}return false;}
  const api={inline,blockText,reviewPrompt,chapterReviewPrompt,hasMath};scope.BlanktimeStudyTools=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
