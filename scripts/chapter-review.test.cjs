'use strict';
const assert=require('node:assert/strict');
const T=require('../modules/learning/assets/js/study-tools.js');
const lesson=(id,title,conceptId,conceptTitle,blocks)=>({id,title,concepts:[{id:conceptId,title:conceptTitle,takeaway:'理解重點',sections:[{blocks}]}]});
const first=lesson('ch01-first','第一章','ch01-c01','歐姆定律',[
 {type:'formula',text:'V=IR'},
 {type:'box',formula:'V=IR'},
 {type:'formula',formula:'x<y > z'},
 {type:'diagram',kind:'svg',svg:'<svg><text>RAW_DIAGRAM</text></svg>',caption:'圖說'},
]);
const second=lesson('ch02-second','第二章','ch02-c01','基爾霍夫定律',[{type:'box',formula:'ΣI=0'}]);
const prompt=T.chapterReviewPrompt({
 courseTitle:'電路學',scopeTitle:'期中範圍',lessons:[first,second],completed:['ch02-c01'],
 studyMeta:{mistakes:{'ch01-c01':{active:true}},bookmarks:{'ch01-c01':{starred:true}},notes:{'ch02-c01':{text:'我的筆記重點 <svg><path d="RAW_NOTE_SVG"/></svg>'}}},
 mastery:{'ch01-first':'B'}
});
for(const part of ['電路學','期中範圍','第一章','第二章','歐姆定律','基爾霍夫定律','熟悉度：B','熟悉度：未評估','V=IR','x<y > z','ΣI=0','❌ 錯題本｜○ 尚未理解｜★ 收藏','我的筆記重點','每次只出一道代表題','先不要公布答案或解析','借這道題的推導反推完整觀念','本輪仍不熟的觀念清單'])assert(prompt.includes(part),part);
assert(!/<(?:svg|path)|RAW_/.test(prompt));
assert.equal(prompt.split('V=IR').length,2);
assert(!prompt.split('\n').find(line=>line.includes('基爾霍夫定律')).includes('尚未理解'));
console.log('PASS: chapter/folder review includes concepts, unique formulas, mastery and priorities, strips SVG, and requests one question at a time.');
