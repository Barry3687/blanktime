/* Shared, dependency-free SVG policy for the portable Skill, importer and renderer. */
(function(scope){
 'use strict';
 const NS='http://www.w3.org/2000/svg',LIMIT=40960;
 const tags=['svg','g','title','desc','defs','marker','path','line','polyline','polygon','rect','circle','ellipse','text','tspan'];
 const common=['font-family','font-size','font-weight','text-anchor','dominant-baseline','letter-spacing','id','fill','stroke','color','stroke-width','stroke-linecap','stroke-linejoin','stroke-miterlimit','stroke-dasharray','stroke-dashoffset','fill-rule','opacity','fill-opacity','stroke-opacity','transform','vector-effect','marker-start','marker-mid','marker-end'];
 const specific={svg:['viewBox','width','height','xmlns','preserveAspectRatio','role','aria-label'],g:[],title:[],desc:[],defs:[],marker:['viewBox','refX','refY','markerWidth','markerHeight','markerUnits','orient','preserveAspectRatio'],path:['d','pathLength'],line:['x1','x2','y1','y2','pathLength'],polyline:['points','pathLength'],polygon:['points','pathLength'],rect:['x','y','width','height','rx','ry','pathLength'],circle:['cx','cy','r','pathLength'],ellipse:['cx','cy','rx','ry','pathLength'],text:['x','y','dx','dy','text-anchor','dominant-baseline','font-size','font-family','font-weight','letter-spacing'],tspan:['x','y','dx','dy','text-anchor','dominant-baseline','font-size','font-family','font-weight','letter-spacing']};
 const idPattern=/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/,number='[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?',numberRe=new RegExp('^'+number+'$');
 const fail=message=>{throw Error('SVG：'+message);};
 function xmlChar(n){return n===9||n===10||n===13||n>=32&&n<=0xD7FF||n>=0xE000&&n<=0xFFFD||n>=0x10000&&n<=0x10FFFF;}
 function bytes(text){let size=0;for(const ch of text){const n=ch.codePointAt(0);if(!xmlChar(n))fail('含有非法 XML 字元');size+=n<128?1:n<2048?2:n<65536?3:4;}return size;}
 function decode(value){if(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(value))fail('不允許自訂或不完整實體');return value.replace(/&([^;]+);/g,(_,entity)=>{const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};if(Object.hasOwn(named,entity))return named[entity];const n=entity[1]==='x'?parseInt(entity.slice(2),16):Number(entity.slice(1));if(!xmlChar(n))fail('實體字元錯誤');return String.fromCodePoint(n);});}
 function numbers(value){const parts=value.trim().split(/[\s,]+/);if(!parts.length||parts.some(v=>!numberRe.test(v)||!Number.isFinite(Number(v))))fail('數值格式錯誤');return parts.map(Number);}
 function attribute(tag,name,value,isRoot=false){
  if(!tags.includes(tag)||!common.includes(name)&&!specific[tag].includes(name)||/^on/i.test(name)||name==='style')fail('不允許屬性 '+name);
  if(name==='xmlns'){if(!isRoot||value!==NS)fail('命名空間錯誤');return value;}
  if(/(?:javascript|data|https?)\s*:/i.test(value.replace(/\s/g,''))||/[\\\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value))fail('不允許連線或可執行屬性');
  if(name.startsWith('marker-')&&['marker-start','marker-mid','marker-end'].includes(name)){if(value!=='none'&&!/^url\(#[A-Za-z][A-Za-z0-9_.-]{0,63}\)$/.test(value))fail('箭頭只能參照同圖 defs');return value;}
  if(/url\s*\(/i.test(value))fail('不允許 url 參照');
  if(name==='id'){if(!idPattern.test(value))fail('ID 格式錯誤');}
  else if(name==='viewBox'){const v=numbers(value);if(v.length!==4||v[2]<=0||v[3]<=0)fail('viewBox 須含四個有限數值且寬高為正');}
  else if(['fill','stroke','color'].includes(name)){if(!/^(?:#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|[A-Za-z]+|currentColor|context-stroke|context-fill)$/.test(value))fail('請使用靜態色碼');}
  else if(name==='transform'){const matches=[...value.matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^()]*)\)/g)];if(!matches.length||value.replace(/(matrix|translate|scale|rotate|skewX|skewY)\s*\([^()]*\)/g,'').trim())fail('transform 格式錯誤');for(const m of matches){const n=numbers(m[2]).length;if(!({matrix:[6],translate:[1,2],scale:[1,2],rotate:[1,3],skewX:[1],skewY:[1]})[m[1]].includes(n))fail('transform 參數錯誤');}}
  else if(name==='d'){if(!value.trim()||!/^[MmZzLlHhVvCcSsQqTtAaEe0-9.,+\-\s]+$/.test(value)||[...value.matchAll(new RegExp(number,'g'))].some(m=>!Number.isFinite(Number(m[0]))))fail('path 僅支援靜態幾何');}
  else if(name==='points'){const v=numbers(value);if(v.length<4||v.length%2)fail('points 須為座標對');}
  else if(['opacity','fill-opacity','stroke-opacity'].includes(name)){if(!numberRe.test(value)||Number(value)<0||Number(value)>1)fail('透明度須介於0至1');}
  else if(name==='stroke-linecap'){if(!['butt','round','square'].includes(value))fail('linecap 錯誤');}
  else if(name==='stroke-linejoin'){if(!['miter','round','bevel'].includes(value))fail('linejoin 錯誤');}
  else if(name==='fill-rule'){if(!['nonzero','evenodd'].includes(value))fail('fill-rule 錯誤');}
  else if(name==='vector-effect'){if(value!=='non-scaling-stroke'&&value!=='none')fail('vector-effect 錯誤');}
  else if(name==='stroke-dasharray'){if(value!=='none')numbers(value);}
  else if(name==='text-anchor'){if(!['start','middle','end'].includes(value))fail('文字對齊錯誤');}
  else if(name==='dominant-baseline'){if(!['auto','middle','central','hanging','alphabetic','text-before-edge','text-after-edge','ideographic','mathematical'].includes(value))fail('baseline 錯誤');}
  else if(name==='font-family'){if(!/^[A-Za-z0-9 ,"'\-]+$/.test(value))fail('請使用本機字體名稱');}
  else if(name==='font-weight'){if(!/^(normal|bold|[1-9]00)$/.test(value))fail('字重錯誤');}
  else if(name==='preserveAspectRatio'){if(!/^(?:none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max)(?: (?:meet|slice))?)$/.test(value))fail('縮放模式錯誤');}
  else if(name==='markerUnits'){if(!['strokeWidth','userSpaceOnUse'].includes(value))fail('箭頭單位錯誤');}
  else if(name==='orient'){if(!['auto','auto-start-reverse'].includes(value))numbers(value.replace(/deg$/,''));}
  else if(name==='role'){if(value!=='img')fail('僅允許圖片角色');}
  else if(name!=='aria-label'){const raw=value.replace(/(?:px|%)$/,'');numbers(raw);}
  return value;
 }
 function validate(svg){
  if(typeof svg!=='string'||!svg.trim())fail('內容不可為空');if(bytes(svg)>LIMIT)fail('單張圖不可超過40 KB');
  const stack=[],ids=new Map(),refs=[];let root=null,index=0,count=0;
  while(index<svg.length){
   if(svg[index]!=='<'){const end=svg.indexOf('<',index),raw=svg.slice(index,end<0?svg.length:end);if(raw.includes(']]>'))fail('非法文字');const text=decode(raw);if(text.trim()&&(!stack.length||!['text','tspan','title','desc'].includes(stack.at(-1).tag)))fail('文字只能放在標籤節點');index=end<0?svg.length:end;continue;}
   const closing=svg.slice(index).match(/^<\/([A-Za-z][A-Za-z0-9]*)\s*>/);if(closing){if(stack.pop()?.tag!==closing[1])fail('元素未正確配對');index+=closing[0].length;continue;}
   const opening=svg.slice(index).match(/^<([A-Za-z][A-Za-z0-9]*)(?=[\s/>])/);if(!opening||!tags.includes(opening[1]))fail('不允許元素或宣告');
   const tag=opening[1],isRoot=!stack.length;if(isRoot&&(root||tag!=='svg'))fail('必須為單一 svg 根元素');if(!isRoot&&tag==='svg')fail('不允許巢狀 svg');if(++count>2048||stack.length>=48)fail('圖形結構過於複雜');index+=opening[0].length;const attrs={};let selfClose=false;
   while(true){const tail=svg.slice(index),end=tail.match(/^\s*(\/?)>/);if(end){selfClose=!!end[1];index+=end[0].length;break;}const a=tail.match(/^\s+([A-Za-z][A-Za-z0-9-]*)\s*=\s*(["'])([^<]*?)\2/);if(!a||Object.hasOwn(attrs,a[1]))fail('屬性格式錯誤或重複');if(Object.keys(attrs).length>=32)fail('屬性過多');const value=decode(a[3]);attribute(tag,a[1],value,isRoot);attrs[a[1]]=value;index+=a[0].length;}
   if(attrs.id){if(ids.has(attrs.id))fail('重複 ID');ids.set(attrs.id,{tag,inDefs:stack.some(n=>n.tag==='defs')});}
   for(const key of ['marker-start','marker-mid','marker-end'])if(attrs[key]&&attrs[key]!=='none')refs.push(attrs[key].slice(5,-1));
   const item={tag,attrs};if(isRoot){root=item;if(!attrs.viewBox)fail('缺少 viewBox');}if(!selfClose)stack.push(item);
  }
  if(stack.length||!root)fail('SVG 結構不完整');for(const id of refs)if(ids.get(id)?.tag!=='marker'||!ids.get(id).inDefs)fail('箭頭必須指向同圖 defs 內 marker');return {ids:[...ids.keys()],viewBox:root.attrs.viewBox};
 }
 function validateBlock(block){if(block?.kind!=='svg'||typeof block.alt!=='string'||!block.alt.trim()||typeof block.caption!=='string'||!block.caption.trim())fail('需要非空 alt 與 caption');return validate(block.svg);}
 const api={NS,LIMIT,tags,attribute,validate,validateBlock};if(typeof module!=='undefined')module.exports=api;else scope.BlanktimeSvgSafety=api;
})(typeof window==='undefined'?globalThis:window);
