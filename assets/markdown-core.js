(function(scope){
  'use strict';
  const M=scope.BlanktimeStudyMeta||(typeof module!=='undefined'?require('./study-meta.js'):null);
  const split=text=>String(text??'').replace(/\r\n?/g,'\n').split('\n');
  const fileTitle=name=>String(name||'').split(/[/\\]/).pop().replace(/\.(md|txt)$/i,'').trim();
  const filename=title=>(String(title).replace(/[/\\:*?"<>|\u0000-\u001f]/g,'_').replace(/[. ]+$/,'').trim()||'筆記')+'.md';
  const fence=/^\s{0,3}\x60{3,}([^\x60]*)$/;
  const item=/^\s{0,3}([-*+]|\d+\.)\s+(.+)$/;
  const separator=/^\s*\|?[\t ]*:?-{3,}:?[\t ]*(?:\|[\t ]*:?-{3,}:?[\t ]*)+\|?\s*$/;
  function tokens(text){
    const pattern=/(\\[\\*\x60~=$#[\]])|(\x60[^\x60\n]+\x60)|(\$(?!\$)[^$\n]+\$)|(\\\([^\n]*?\\\))|(!?\[\[[^\]\n]+\]\])|(!?\[[^\]\n]*\]\([^\n]*?\))|(<\/?[A-Za-z][^>\n]*>)|(\*\*[^*\n]+\*\*|\*[^*\n]+\*|~~[^~\n]+~~|==[^=\n]+==)/g;
    const out=[];let at=0;
    for(const m of text.matchAll(pattern)){
      if(m.index>at)out.push({kind:'text',value:text.slice(at,m.index)});
      const [,escaped,code,dollar,paren,wiki,link,tag,emphasis]=m;
      out.push({kind:escaped?'escaped':code?'code':dollar||paren?'math':wiki?'wiki':link?'link':tag?'html':'emphasis',value:m[0]});
      at=m.index+m[0].length;
    }
    if(at<text.length)out.push({kind:'text',value:text.slice(at)});
    return out;
  }
  function extractTags(text){
    const found=[];let inFence=false,inMath=false;
    for(const line of split(text)){
      if(fence.test(line)){inFence=!inFence;continue;}
      if(inFence)continue;
      const marker=line.trim().startsWith('$$');
      if(marker){if(line.trim().length===2||!line.trim().slice(2).endsWith('$$'))inMath=!inMath;continue;}
      if(inMath)continue;
      for(const {kind,value} of tokens(line)){
        if(kind==='emphasis'){found.push(...extractTags(value.slice(value.startsWith('*')&&!value.startsWith('**')?1:2,value.startsWith('*')&&!value.startsWith('**')?-1:-2)));continue;}
        if(kind!=='text')continue;
        for(const match of value.matchAll(/(?:^|[\s(（>])#([\p{L}\p{N}_/-]{1,31})(?![\p{L}\p{N}_/-])/gu))found.push(match[1]);
      }
    }
    return M.normalizeTags(found);
  }
  function scalar(text){
    const s=text.trim();
    if(s.startsWith('"')){try{const v=JSON.parse(s);if(typeof v==='string')return v;}catch{}}
    if(s.startsWith("'")&&s.endsWith("'"))return s.slice(1,-1).replace(/''/g,"'");
    return s;
  }
  function parseMarkdownImport(name,rawText){
    let content=String(rawText??'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'),title='',tags=[],readTags=false;
    const front=/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(content);
    if(front){
      for(const line of split(front[1])){
        const field=/^([a-zA-Z][\w-]*):\s*(.*)$/.exec(line);
        if(field){
          readTags=field[1]==='tags';
          if(field[1]==='title')title=scalar(field[2]);
          if(readTags&&field[2]){
            try{const list=JSON.parse(field[2]);if(Array.isArray(list))tags.push(...list.filter(x=>typeof x==='string'));else tags.push(field[2]);}
            catch{tags.push(...field[2].replace(/^\[|\]$/g,'').split(',').map(scalar));}
          }
        }else if(readTags&&/^\s*-\s+/.test(line))tags.push(scalar(line.replace(/^\s*-\s+/,'')));
      }
      content=content.slice(front[0].length);
    }
    const localImage=/(?:!\[\[(?!diagram:)[^\]]+\.(?:png|jpe?g|gif|svg|webp|bmp|avif)(?:\|[^\]]*)?\]\]|!\[[^\]]*\]\((?!https?:\/\/)[^)]+\))/i.test(content);
    if(content.length>50000)throw Error('筆記內容超過 50,000 字。');
    return {title:(title.trim()||fileTitle(name)||'未命名筆記').slice(0,120),content,tags:M.normalizeTags([...tags,...extractTags(content)]),localImage};
  }
  function markdownExport(note){
    return '---\ntitle: '+JSON.stringify(note.title)+'\ntags: '+JSON.stringify(note.tags||[])+'\n---\n'+note.content;
  }
  function mergeNoteImports(current,imports,mode,makeId,now=Date.now()){
    const notes={...current},ids=[];
    const activeTitle=title=>Object.entries(notes).find(([,row])=>!row.deleted&&row.title.trim()===title.trim());
    for(const row of imports){
      let title=row.title,match=activeTitle(title),id;
      if(mode==='overwrite'&&match)id=match[0];
      else{
        if(Object.keys(notes).length>=100)throw Error('單科最多保留 100 篇筆記（含同步用刪除紀錄）。');
        for(let n=2;match;n++){
          const suffix='（'+n+'）';title=row.title.slice(0,120-suffix.length)+suffix;match=activeTitle(title);
        }
        id=makeId();
      }
      notes[id]={title,content:row.content,tags:row.tags||[],updatedAt:Math.max(now,(notes[id]?.updatedAt||0)+1)};
      ids.push(id);
    }
    return {notes,ids};
  }
  function toggleTodo(text,line,checked){
    const lines=split(text);
    if(line>=0&&line<lines.length)lines[line]=lines[line].replace(/^((?:\s*>\s*)*\s*[-*+]\s+\[)[ xX](\])/,(_,start,end)=>start+(checked?'x':' ')+end);
    return lines.join('\n');
  }

  function renderMarkdown(doc,text,options={}){
    const create=(tag,value,cls)=>{const el=doc.createElement(tag);if(value!==undefined)el.textContent=value;if(cls)el.className=cls;return el;};
    const button=(value,run,cls)=>{const el=create('button',value,cls);el.type='button';el.onclick=run;return el;};
    const raw=value=>doc.createTextNode(value);
    function inline(host,text,depth=0){
      if(depth>4){host.append(raw(text));return;}
      for(const {kind,value} of tokens(text)){
        if(kind==='escaped'){host.append(raw(value.slice(1)));continue;}
        if(kind==='code'){const el=create('code',value.slice(1,-1));el.className='md-literal';host.append(el);continue;}
        if(kind==='html'){host.append(create('span',value,'md-literal'));continue;}
        if(kind==='emphasis'){
          const mark=value.startsWith('**')?['strong',2]:value.startsWith('~~')?['del',2]:value.startsWith('==')?['mark',2]:['em',1];
          const el=create(mark[0],undefined,mark[0]==='mark'?'md-highlight':undefined);inline(el,value.slice(mark[1],-mark[1]),depth+1);host.append(el);continue;
        }
        if(kind==='wiki'){
          const embed=value[0]==='!',body=value.slice(embed?3:2,-2),bar=body.indexOf('|'),target=(bar<0?body:body.slice(0,bar)).trim(),label=(bar<0?target:body.slice(bar+1).trim())||target;
          const diagram=embed&&/^diagram:([a-z0-9-]+)#([1-9]\d*)$/i.exec(target);
          if(diagram){
            let image;
            try{image=options.renderDiagram?.(diagram[1],Number(diagram[2]),bar<0?'':label);}catch{}
            host.append(image||create('span','原教材圖解未找到：'+target,'md-missing'));continue;
          }
          if(embed){host.append(create('span',value,'md-literal'));continue;}
          const resolved=options.resolveWiki?.(target);
          const el=button(resolved?label:'＋ '+label,()=>options.onWiki?.(target,resolved),'md-wiki md-wikilink'+(resolved?'':' is-missing'));
          if(!resolved)el.title='點擊新建筆記：'+target;
          host.append(el);continue;
        }
        if(kind==='link'){
          const match=/^\[([^\]]*)\]\((.*)\)$/.exec(value);
          if(match&&/^https?:\/\//i.test(match[2])){
            try{const url=new URL(match[2]),a=create('a',match[1]);a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';host.append(a);continue;}catch{}
          }
          host.append(create('span',value,'md-literal'));continue;
        }
        host.append(raw(value));
      }
      return host;
    }
    const lines=split(text),root=doc.createDocumentFragment();
    const rows=lines.map((value,index)=>({value,index}));
    const cells=line=>line.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(v=>v.trim().replace(/\\\|/g,'|'));
    function blocks(host,rows,depth=0){
      let i=0;
      const isBlock=(value,next)=>!value.trim()||fence.test(value)||/^\s{0,3}(?:#{1,6}\s+|>|---\s*$|\$\$)/.test(value)||item.test(value)||value.includes('|')&&separator.test(next||'');
      while(i<rows.length){
        const {value,index}=rows[i++],trim=value.trim();
        if(!trim)continue;
        if(fence.test(value)){
          const code=[];
          while(i<rows.length&&!fence.test(rows[i].value))code.push(rows[i++].value);
          if(i<rows.length)i++;
          const body=code.join('\n'),box=create('div',undefined,'md-code md-literal'),pre=create('pre');pre.append(create('code',body));
          const copy=button('複製程式碼',async()=>{try{await options.copy?.(body);copy.textContent='已複製';}catch{copy.textContent='請手動複製程式碼';}});box.append(copy,pre);host.append(box);continue;
        }
        if(trim.startsWith('$$')){
          let math=trim.slice(2),closed=math.endsWith('$$');
          if(!closed)while(i<rows.length){const line=rows[i++].value;math+='\n'+line;if(line.trimEnd().endsWith('$$')){closed=true;break;}}
          host.append(create('div',closed?'\\['+math.trimEnd().slice(0,-2).trim()+'\\]':'$$'+math,'formula md-formula'));continue;
        }
        const heading=/^\s{0,3}(#{1,6})\s+(.+)$/.exec(value);
        if(heading){host.append(inline(create('h'+heading[1].length),heading[2]));continue;}
        if(trim==='---'){host.append(create('hr'));continue;}
        if(trim.startsWith('>')&&depth<8){
          const quote=[{value:value.replace(/^\s*>\s?/,''),index}];
          while(i<rows.length&&rows[i].value.trimStart().startsWith('>')){const row=rows[i++];quote.push({...row,value:row.value.replace(/^\s*>\s?/,'')});}
          const callout=/^\[!(note|tip|warning|important)\]\s*(.*)$/i.exec(quote[0].value);
          const box=create(callout?'aside':'blockquote',undefined,callout?'md-callout md-'+callout[1].toLowerCase():undefined);
          if(callout){quote.shift();box.append(inline(create('strong'),callout[2]||({note:'筆記',tip:'提示',warning:'注意',important:'重要'})[callout[1].toLowerCase()]));}
          blocks(box,quote,depth+1);host.append(box);continue;
        }
        if(value.includes('|')&&separator.test(rows[i]?.value||'')){
          i++;const table=create('table'),head=create('thead'),body=create('tbody');
          function tableRow(parent,line,tag){const tr=create('tr');for(const cell of cells(line)){const td=inline(create(tag),cell);if(tag==='th')td.scope='col';tr.append(td);}parent.append(tr);}
          tableRow(head,value,'th');
          while(i<rows.length&&rows[i].value.includes('|')&&rows[i].value.trim())tableRow(body,rows[i++].value,'td');
          table.append(head,body);const scroll=create('div',undefined,'table-scroll');scroll.append(table);host.append(scroll);continue;
        }
        const list=item.exec(value);
        if(list){
          const ordered=list[1].endsWith('.'),ul=create(ordered?'ol':'ul');
          if(ordered)ul.start=parseInt(list[1],10);
          function add(match,line){
            const li=create('li'),task=!ordered&&/^\[([ xX])\]\s*(.*)$/.exec(match[2]);
            if(task){
              li.className='md-task-item';
              const label=create('label'),check=create('input');check.type='checkbox';check.checked=task[1]!==' ';check.disabled=!options.onTodo;
              check.onchange=()=>options.onTodo?.(line,check.checked);label.append(check,inline(create('span'),task[2]));li.append(label);
            }else inline(li,match[2]);
            ul.append(li);
          }
          add(list,index);
          while(i<rows.length){const match=item.exec(rows[i].value);if(!match||match[1].endsWith('.')!==ordered)break;add(match,rows[i++].index);}
          host.append(ul);continue;
        }
        const paragraph=create(/^\s*!\[\[diagram:/i.test(value)?'div':'p');
        inline(paragraph,value);
        while(i<rows.length&&!isBlock(rows[i].value,rows[i+1]?.value)){
          paragraph.append(create('br'));inline(paragraph,rows[i++].value);
        }
        host.append(paragraph);
      }
    }
    blocks(root,rows);
    return root;
  }
  const api={renderMarkdown,extractTags,parseMarkdownImport,markdownExport,filename,mergeNoteImports,toggleTodo};
  if(typeof module!=='undefined')module.exports=api;
  else scope.BlanktimeMarkdown=api;
})(typeof window==='undefined'?globalThis:window);
