'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),safe=require('../skills/blanktime-study-coach/scripts/svg-safety.js'),{validatePackage}=require('../skills/blanktime-study-coach/scripts/validate-package.cjs'),B=require('../assets/backup-core.js'),P=require('../assets/planner-core.js');
const context={window:{}};vm.createContext(context);for(const file of ['skills/blanktime-study-coach/scripts/svg-safety.js','skills/blanktime-study-coach/scripts/diagram-validation.js','assets/package-validator.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context);const website=context.window.BlanktimeValidate;
const pkg=JSON.parse(fs.readFileSync('skills/blanktime-study-coach/examples/chalkboard-package.json','utf8')),sample=pkg.lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg'),wrap=svg=>{const p=structuredClone(pkg);p.lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg').svg=svg;return p;};website(pkg);validatePackage(pkg);const core=require('../modules/learning/assets/js/core.js');core.validateLesson(pkg.lessons[0],pkg.lessons[0]);
const minimal='<svg viewBox="0 0 100 100"><path d="M0 0 L10 10" stroke="#F4F4F6"/></svg>';
const bad=[
 '<svg viewBox="0 0 100 100"><script>alert(1)</script></svg>',
 '<svg viewBox="0 0 100 100"><foreignObject/></svg>',
 '<svg viewBox="0 0 100 100" onload="alert(1)"/>',
 '<svg viewBox="0 0 100 100" style="background:red"/>',
 '<svg viewBox="0 0 100 100"><path d="M0 0" fill="javascript:alert(1)"/></svg>',
 '<svg viewBox="0 0 100 100"><path d="M0 0" stroke="https://example.test/a"/></svg>',
 '<svg viewBox="0 0 100 100"><image href="data:image/svg+xml,x"/></svg>',
 '<svg viewBox="0 0 100 100"><use href="#outside"/></svg>',
 '<svg viewBox="0 0 100 100"><a href="https://example.test"/></svg>',
 '<svg viewBox="0 0 100 100"><style>path{}</style></svg>',
 '<svg viewBox="0 0 100 100"><animateTransform/></svg>',
 '<svg viewBox="0 0 100 100"><set/></svg>',
 '<svg viewBox="0 0 100 100"><iframe/></svg>',
 '<svg viewBox="0 0 100 100"><object/></svg>',
 '<svg viewBox="0 0 100 100"><embed/></svg>',
 '<svg><line x1="1"/></svg>',
 '<svg viewBox="0 0 0 100"/>','<svg viewBox="0 0 100 -1"/>','<svg viewBox="0 0 Infinity 10"/>',
 '<!DOCTYPE svg [<!ENTITY x SYSTEM "https://example.test">]><svg viewBox="0 0 10 10"/>',
 '<svg viewBox="0 0 10 10" xml:base="https://example.test"/>',
 '<svg viewBox="0 0 10 10"><path d="M0 0" fill="url(#outside)"/></svg>',
 '<svg viewBox="0 0 10 10"><path d="M0 0" marker-end="url(#outside)"/></svg>',
 '<svg viewBox="0 0 10 10"><g id="arrow"/><path d="M0 0" marker-end="url(#arrow)"/></svg>',
 '<svg viewBox="0 0 10 10"><marker id="arrow"/><path d="M0 0" marker-end="url(#arrow)"/></svg>',
 '<svg viewBox="0 0 10 10"><path d="M0 0" stroke="java&#x73;cript:alert(1)"/></svg>',
 '<svg viewBox="0 0 10 10"><path d="M0 0" stroke="url&#40;https://example.test/a&#41;"/></svg>',
 '<svg viewBox="0 0 10 10"><svg viewBox="0 0 10 10"/></svg>',
 '<svg viewBox="0 0 10 10"/><svg viewBox="0 0 10 10"/>',
 '<svg viewBox="0 0 10 10"><g id="dup"/><g id="dup"/></svg>',
 '<svg viewBox="0 0 10 10"><g></svg>',
 minimal+' '.repeat(40961),
 '<svg viewBox="0 0 10 10"><text>'+ '字'.repeat(14000)+'</text></svg>'
];
for(const svg of bad){assert.throws(()=>safe.validate(svg));assert.throws(()=>website(wrap(svg)));assert.throws(()=>validatePackage(wrap(svg)));assert.throws(()=>core.validateLesson(wrap(svg).lessons[0],pkg.lessons[0]));}
for(const key of ['alt','caption']){const p=structuredClone(pkg);p.lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg')[key]=' ';assert.throws(()=>website(p));assert.throws(()=>validatePackage(p));}
const exact=minimal+' '.repeat(40960-Buffer.byteLength(minimal));safe.validate(exact);assert.throws(()=>safe.validate(exact+' '));
const validators=[website,validatePackage,p=>core.validateLesson(p.lessons[0],pkg.lessons[0])];
function questionDiagram(field,diagram){
 const p=structuredClone(pkg),concept=p.lessons[0].concepts[0];
 if(field==='practice')concept.practice={prompt:'依圖列出關係式',referenceSteps:['標示各節點']};
 if(diagram!==undefined)concept[field].diagram=diagram;
 return p;
}
for(const field of ['quiz','practice']){
 const options={kind:'svg',svg:exact,alt:'題目已知節點',caption:'題目示意'};
 const valid=[undefined,options,{...options,type:'diagram'},
  {kind:'bode',cutoff:10,gain:1,unit:'Hz'},
  {kind:'vector',vector:[1,2,3],onto:[0,1,0]},
  {kind:'xy',xLabel:'t',yLabel:'v',points:[[0,0],[1,1]]}];
 const invalid=[null,[],{}, {kind:'unknown'},{...options,type:'image'},{...options,alt:' '},{...options,caption:''},
  {kind:'bode',cutoff:-1,gain:1,unit:'Hz'},{kind:'vector',vector:[1,2,3],onto:[0,0,0]},
  {kind:'xy',xLabel:'t',yLabel:'v',points:[[1,0],[0,1]]},
  ...bad.map(svg=>({...options,svg})),{...options,svg:exact+' '}];
 for(const validate of validators){
  for(const diagram of valid)assert.doesNotThrow(()=>validate(questionDiagram(field,diagram)),field+' valid '+diagram?.kind);
  for(const diagram of invalid)assert.throws(()=>validate(questionDiagram(field,diagram)),field+' invalid '+diagram?.kind);
 }
}
const backup={format:'blanktime.backup/v2',library:{courses:{[pkg.courseId]:pkg}},progress:{},mastery:{},schedule:P.blank(),timerRecords:[],preferences:{theme:'dusk',font:'standard',reduced:false}};B.validate(backup,validatePackage);const merged=B.merge({...backup,library:{courses:{}}},backup,validatePackage);assert.equal(merged.library.courses[pkg.courseId].lessons[0].concepts[0].sections[0].blocks.find(b=>b.kind==='svg').svg,sample.svg);
const figures=fs.readFileSync('modules/learning/assets/js/figures.js','utf8');assert(figures.includes('new DOMParser().parseFromString'));assert(figures.includes('document.createElementNS'));assert(!figures.includes('innerHTML'));
for(const cssFile of ['assets/learning.css','modules/learning/assets/css/integration.css']){const css=fs.readFileSync(cssFile,'utf8');assert(css.includes('.lesson-figure:not(.is-chalkboard-svg) svg'));assert(css.includes('background:#0D0E12'));assert(css.includes('min-width:0'));}
const weekly=fs.readFileSync('assets/weekly.js','utf8');assert(weekly.includes("e.source==='course'||e.rescheduledFrom"));assert(weekly.includes('BlanktimeCourses.openEvent(e)'));assert(weekly.includes("filter(Boolean).join('・')"));assert(fs.readFileSync('index.html','utf8').includes('id="week-new-event"'));
console.log('PASS: shared website/Skill SVG whitelist, '+bad.length+' unsafe/malformed/oversize cases, UTF-8 40KB boundary, metadata, local markers, v2 backup and weekly refinements.');
