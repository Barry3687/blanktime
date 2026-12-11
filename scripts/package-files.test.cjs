const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),F=require('../assets/package-files.js'),L=require('../assets/learning-core.js'),{validatePackage:V}=require('../skills/blanktime-study-coach/scripts/validate-package.cjs'),{createImportHarness}=require('./import-ui-harness.cjs');
const clone=x=>JSON.parse(JSON.stringify(x)),sample=JSON.parse(fs.readFileSync('skills/blanktime-study-coach/examples/minimal-package.json','utf8'));
function chapter(n,id='zip-course'){const p=clone(sample),prefix='ch'+String(n).padStart(2,'0');p.courseId=id;p.lessons[0].id=prefix+'-chapter';p.lessons[0].title='第'+n+'章';p.lessons[0].concepts=[{...clone(sample.lessons[0].concepts[0]),id:prefix+'-c01'}];p.study=[{chapterId:p.lessons[0].id,mastery:null,tasks:[{conceptId:prefix+'-c01',minutes:30,prerequisiteIds:[]}]}];return p;}
// Minimal zip writer: stored or deflated entries, optional UTF-8 name flag (off = Big5 name like old Windows zips).
function zip(entries){const locals=[],centrals=[];let offset=0;for(const e of entries){const name=e.big5?Buffer.from(e.big5,'hex'):Buffer.from(e.name,'utf8'),raw=Buffer.from(e.text??'','utf8'),data=e.store?raw:zlib.deflateRawSync(raw),flag=e.big5?0:0x800,method=e.store?0:8;
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(flag,6);local.writeUInt16LE(method,8);local.writeUInt32LE(data.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(name.length,26);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(flag,8);central.writeUInt16LE(method,10);central.writeUInt32LE(data.length,20);central.writeUInt32LE(raw.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42);
  locals.push(local,name,data);centrals.push(central,name);offset+=30+name.length+data.length;}
  const dir=Buffer.concat(centrals),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);const b=Buffer.concat([...locals,dir,end]);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
const file=(name,body)=>typeof body==='string'?{name,size:Buffer.byteLength(body),text:async()=>body}:{name,size:body.byteLength,arrayBuffer:async()=>body};
(async()=>{
 const c1=JSON.stringify(chapter(1)),c2='```json\n'+JSON.stringify(chapter(2))+'\n```',c3=JSON.stringify(chapter(3));
 // Big5 「第3章」 = b2c4 33 b3b9
 const z=zip([{name:'課程/第2章、二.json',text:c2},{name:'課程/第1章、一.txt',text:c1,store:true},{name:'__MACOSX/._x.json',text:'x'},{name:'課程/',text:''},{name:'readme.md',text:'skip'},{big5:'b2c433b3b92e6a736f6e',text:c3}]);
 const entries=await F.readZip(z);assert.deepEqual(entries.map(e=>e.name).sort(),['第1章、一.txt','第2章、二.json','第3章.json'].sort());
 const files=await F.readFiles([file('b.zip',z)]);assert.deepEqual(files.map(f=>f.name),['第1章、一.txt','第2章、二.json','第3章.json']);
 const merged=F.combine(files,L,true);V(merged);assert.deepEqual(merged.lessons.map(l=>l.title),['第1章、一','第2章、二','第3章']);assert.deepEqual(merged.study.map(s=>s.chapterId),merged.lessons.map(l=>l.id));assert.deepEqual(F.combine(files,L,false).lessons.map(l=>l.title),['第1章','第2章','第3章']);
 assert.throws(()=>F.combine([{name:'a.json',text:c1},{name:'b.json',text:JSON.stringify(chapter(2,'other'))}],L),/另一門課/);
 assert.throws(()=>F.combine([{name:'a.json',text:c1},{name:'b.json',text:c1}],L),/同時出現/);
 assert.throws(()=>F.combine([{name:'a.json',text:c1},{name:'b.json',text:'{'}],L),/「b.json」/);
 await assert.rejects(F.readFiles([file('x.pdf','x')]),/不是教材檔案/);await assert.rejects(F.readZip(new ArrayBuffer(10)),/不是有效/);await assert.rejects(F.readZip(zip([{name:'a.md',text:'x'}])),/沒有/);
 await assert.rejects(F.readFiles([{name:'big.json',size:6*1024*1024,text:async()=>{throw Error('should not read');}}]),/5 MB/);
 // Real UI: pick two files plus a zip, preview combined chapters, confirm, then merge more into the same course.
 const ui=createImportHarness(),{node,D,h}=ui;h.context.TextDecoder=TextDecoder;h.context.Blob=Blob;h.context.Response=Response;h.context.DecompressionStream=DecompressionStream;
 node('material-import-dialog').showModal();node('material-target').value='';node('material-target').dispatchEvent({type:'change'});
 node('package-file').files=[file('第2章、二.json',c2),file('第1章、一.json',c1)];await node('package-file').onchange();
 assert.equal(node('package-confirm').hidden,false,node('package-preview').textContent);assert.match(node('package-transfer-status').textContent,/2 份教材/);assert.match(node('package-preview').textContent,/第1章、一[\s\S]*第2章、二/);
 await node('package-confirm').onclick();assert.deepEqual(clone(D.library().courses['zip-course'].lessons.map(l=>l.title)),['第1章、一','第2章、二']);
 node('material-import-dialog').showModal();node('material-target').value='zip-course';node('material-target').dispatchEvent({type:'change'});node('material-import-mode').value='merge';
 node('package-file').files=[file('more.zip',zip([{name:'第3章、三.json',text:c3},{name:'第4章、四.json',text:JSON.stringify(chapter(4))}]))];await node('package-file').onchange();
 assert.equal(node('package-confirm').hidden,false,node('package-preview').textContent);assert.match(node('package-preview').textContent,/新增章節：第3章、三、第4章、四/);
 await node('package-confirm').onclick();assert.deepEqual(clone(D.library().courses['zip-course'].lessons.map(l=>l.title)),['第1章、一','第2章、二','第3章、三','第4章、四']);
 node('package-file').files=[file('a.json',c1),file('b.json',JSON.stringify(chapter(2,'other')))];await node('package-file').onchange();assert.equal(node('package-confirm').hidden,true);assert.match(node('package-preview').textContent,/另一門課/);
 const html=fs.readFileSync('index.html','utf8');assert.match(html,/id="package-file"[^>]*multiple/);assert.match(html,/accept="[^"]*\.zip/);assert.ok(html.indexOf('assets/package-files.js')<html.indexOf('assets/library.js'));
 console.log('PASS: zip (stored/deflate, UTF-8/Big5 names, skips folders/__MACOSX/non-package), multi-file sort and filename titles, course/duplicate/parse errors, size limits, real multi-file and zip preview-confirm-merge.');
})().catch(e=>{console.error(e);process.exitCode=1;});
