(function(scope){
  'use strict';
  const P=scope.BlanktimePlannerCore||(typeof module!=='undefined'?require('./planner-core.js'):null);
  const courseKeys=['id','code','title','professor','room','linkedCourseId','weekday','start','end','from','to','exceptions','skipHolidays','updatedAt'];
  const eventKeys=['id','title','code','professor','room','linkedCourseId','type','date','start','end','importance','includeCalendar','includeMatrix','completed','manualIncomplete','source','updatedAt','rescheduledFrom','deadline','deadlineOnly','courseId','conceptId','conceptIds','taskId','estimate','note'];
  const settings={academicMarks:['winterStart','winterEnd','summerStart','summerEnd','updatedAt'],calendarPrefs:['showTaiwanHolidays','autoSync','updatedAt']};
  const shape='blanktime.schedule/v1';
  const pick=(object,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(object,key)).map(key=>[key,object[key]]));

  function fields(object, keys) {
    if(!object||typeof object!=='object'||Array.isArray(object))throw Error('課表資料必須是物件');
    const invalid=Object.keys(object).find(key=>!keys.includes(key));
    if(invalid)throw Error('拒絕非課表欄位：'+invalid+'，請移除額外資料與學生個資');
  }

  function scheduleDocument(courses=[]) {
    return {format:shape,courses:courses.map(c=>({...pick(c,courseKeys),code:P.normalizeCourseCode(c.code||'')})),events:[]};
  }

  function buildSchedulePrompt({mode='new',school='',semester='',timeStyle='hourly',existingCourses=[],skillUrl=''}={}) {
    const schoolName=mode==='ncu'?'國立中央大學':school.trim();
    const lines=[
      '請使用 $blanktime-ncu-schedule '+(mode==='update'?'更新我現有的課表（加退選／微調）。':'整理我的學期課表。'),
      '學校：'+(schoolName||'未填')+'；學年度／學期：'+(semester.trim()||'未填')+'。從資料無法確認才詢問。',
      '先判讀截圖、文字或 CSV。課名、星期、起訖、教室與教授清楚就直接採用，只補查官方校曆。缺少教室／時刻或只有節次代碼才查課程系統。課號以我的截圖為準，星號班別只輸出純課號，不得附加 -*。',
      '先查該校官方校曆的實際上課起訖（from/to），並核對寒暑假（academicMarks）、全校停補課與明確考週（exceptions/events 或交付摘要）。必要時查該校官方節次鐘點表。不套用其他學校的鐘點。',
      timeStyle==='actual'?'時間採學校實際鐘點。依官方鐘點表、以合法 5 分鐘倍數輸出，同教室連堂可合併如 09:00–11:50，交付摘要附來源。':'時間採整點排程。依該校節次對齊整點，同日相鄰且同教室合併；NCU 第 2–4 節為 09:00–12:00。不同地點、日期或不相鄰時段拆開。',
      '確實查不到的選填欄（例如教授、教室）留空字串，逐項列明先匯入再到網站補填。必填起訖無法確認時列為待補並先交付可驗證資料。嚴格排除學生姓名、學號及原始個資。'
    ];
    if(mode==='ncu'||/中央大學|\bNCU\b/i.test(schoolName))lines.push('需要查中大課程時，依流水號、課號＋班別與教師於 https://ncucf.zetaraku.dev/ 比對，點課程名稱進詳細頁逐節核對時間與教室。避免混用學期，禁止覆蓋截圖課號。');
    if(mode==='update')lines.push('只修改、新增或移除受影響的課程，其餘課程保留原 id、linkedCourseId、exceptions。保持既有個人 events。若只交付新增／異動資料請指定「依 ID 合併更新」；有退選則交付完整更新後課表並指定「取代本學期固定課表」。本站目前固定課表：\n'+JSON.stringify(scheduleDocument(existingCourses)));
    lines.push('輸出可驗證的 '+shape+' UTF-8 JSON 與來源摘要。固定課表範例：\n'+JSON.stringify({format:shape,courses:[{id:'course-example',code:'',title:'課名',professor:'',room:'',linkedCourseId:'',weekday:1,start:'09:00',end:'12:00',from:'YYYY-MM-DD',to:'YYYY-MM-DD',exceptions:[],skipHolidays:true}],events:[]}));
    lines.push('週日 weekday=0。每個上課時段各用穩定 ID。補課事件用 type:"class"、符合原課日期的 rescheduledFrom:{courseId,date}，原上課日同時加入 exceptions。交付前用 Skill 的 validate-schedule.cjs 驗證。完整 Skill：'+skillUrl);
    return lines.join('\n\n');
  }

  function extractScheduleJson(raw) {
    const input=String(raw??'').replace(/^\uFEFF/,'').trim();
    try{return JSON.parse(input);}catch{}
    const fenced=[...input.matchAll(/(?:^|\n)[ \t]*\x60\x60\x60(?:json)?[ \t]*\r?\n([\s\S]*?)\x60\x60\x60/gi)];
    for(const match of fenced){
      try{const value=JSON.parse(match[1].trim());if(value?.format===shape)return value;}catch{}
    }
    let start=-1,depth=0,quoted=false,escaped=false,first;
    for(let i=0;i<input.length;i++){
      const char=input[i];
      if(start<0){if(char==='{'){start=i;depth=1;}continue;}
      if(quoted){if(escaped)escaped=false;else if(char==='\\')escaped=true;else if(char==='"')quoted=false;continue;}
      if(char==='"')quoted=true;
      else if(char==='{')depth++;
      else if(char==='}'&&--depth===0){
        try{const value=JSON.parse(input.slice(start,i+1));if(value?.format===shape)return value;first??=value;}catch{}
        start=-1;
      }
    }
    if(first!==undefined)return first;
    if(start>=0)throw Error('課表資料似乎在結尾被截斷，請取得完整 JSON。');
    if(input.includes('{')||input.startsWith('['))throw Error('課表 JSON 有語法錯誤，請檢查引號、逗號與括號。');
    throw Error('找不到課表 JSON，請貼上完整回覆或選擇檔案。');
  }

  function buildScheduleFixPrompt(errorMessage,raw) {
    return '請修正以下 '+shape+' 課表 JSON。網站檢查回報：'+errorMessage+'\n請修正語法、格式與必填欄位，保留課程的 id、linkedCourseId、exceptions 和個人事項，排除學生姓名學號，不猜測未核對的資料。交付完整可驗證 JSON。\n\n原始回覆：\n'+raw;
  }

  function prepareScheduleImport(currentState,incomingRaw,mode='append',now=Date.now(),{strict=false}={}) {
    fields(incomingRaw,['format','courses','events',...Object.keys(settings)]);
    if(incomingRaw.format!==shape||!Array.isArray(incomingRaw.courses)||!Array.isArray(incomingRaw.events))throw Error('格式需為 '+shape+'，含 courses、events 陣列');
    if(!['append','merge','replace'].includes(mode))throw Error('請選擇匯入方式');
    const next=structuredClone(currentState);
    const previousCourses=new Map(next.courses.map(c=>[c.id,c]));
    const previousEvents=new Map(next.events.map(e=>[e.id,e]));
    const summary={addedCourses:0,updatedCourses:0,removedCourses:0,addedEvents:0,updatedEvents:0,preservedLinks:0};
    const removedCourses=[],courses=[],events=[];
    const used=new Set([...previousCourses.keys(),...previousEvents.keys(),...(next.studyCourses||[]).map(c=>c.id),...next.tombstones]);
    const occupied=new Set([...(next.studyCourses||[]).map(c=>c.id),...next.tombstones]);
    const incomingIds=new Set();
    const version=old=>Math.max(now,(old?.updatedAt??0)+1);
    function importedId(id,category,index,previous) {
      if(id===undefined&&!strict){
        let suffix=index+1;
        do{id='schedule-'+category+'-'+now+'-'+suffix++;}while(used.has(id)||incomingIds.has(id));
      }
      if(typeof id!=='string'||!id.trim())throw Error('行程 ID 必須是非空字串');
      if(incomingIds.has(id)||occupied.has(id)||used.has(id)&&!previous.has(id))throw Error('重複或無法使用的行程 ID：'+id);
      if(previous.has(id)&&mode==='append')throw Error('已有相同 ID：'+id+'，請改選「依 ID 合併更新」');
      incomingIds.add(id);
      return id;
    }
    function normalizeCode(row) {
      if(strict&&typeof row.code==='string'&&/\s*-\*\s*$/.test(row.code))throw Error('無分班課號不得附加 -*，請輸出純課號');
      if(row.code!==undefined)row.code=P.normalizeCourseCode(row.code);
    }
    function inheritedLink(row,old) {
      if(row.linkedCourseId)return;
      let value=old?.linkedCourseId;
      if(!value&&mode==='replace'){
        const known=next.courses.filter(c=>c.linkedCourseId);
        const code=typeof row.code==='string'?row.code.toLowerCase():'';
        const matches=(code?known.filter(c=>P.normalizeCourseCode(c.code||'').toLowerCase()===code):[]);
        const candidates=matches.length?matches:known.filter(c=>c.title.trim()===(typeof row.title==='string'?row.title.trim():''));
        const links=new Set(candidates.map(c=>c.linkedCourseId));
        if(links.size===1)value=[...links][0];
      }
      if(value){row.linkedCourseId=value;summary.preservedLinks++;}
    }
    for(const [index,input] of incomingRaw.courses.entries()){
      fields(input,courseKeys);
      const id=importedId(input.id,'course',index,previousCourses),old=previousCourses.get(id);
      const row={...old,...input,id,updatedAt:version(old)};
      normalizeCode(row);
      if(input.exceptions!==undefined&&!Array.isArray(input.exceptions))throw Error('停課日期格式錯誤');
      if(row.skipHolidays!==undefined&&typeof row.skipHolidays!=='boolean')throw Error('略過假日須為布林值');
      row.exceptions=[...new Set([...(old?.exceptions||[]),...(input.exceptions||[])])];
      row.skipHolidays??=true;
      if(row.linkedCourseId===undefined||row.linkedCourseId==='')inheritedLink(row,old);
      else if(row.linkedCourseId===old?.linkedCourseId)summary.preservedLinks++;
      courses.push(row);
      summary[old?'updatedCourses':'addedCourses']++;
    }
    if(mode==='replace'){
      removedCourses.push(...next.courses.filter(c=>!incomingIds.has(c.id)));
      summary.removedCourses=removedCourses.length;
      next.tombstones=[...new Set([...next.tombstones,...removedCourses.map(c=>c.id)])];
      next.courses=courses;
    }else{
      const updates=new Map(courses.map(c=>[c.id,c]));
      next.courses=next.courses.map(c=>updates.get(c.id)||c).concat(courses.filter(c=>!previousCourses.has(c.id)));
    }
    for(const [index,input] of incomingRaw.events.entries()){
      fields(input,eventKeys);
      for(const field of ['includeMatrix','completed','manualIncomplete','deadlineOnly'])if(input[field]!==undefined&&typeof input[field]!=='boolean')throw Error('事項欄位 '+field+' 須為布林值');
      if(input.conceptIds!==undefined&&(!Array.isArray(input.conceptIds)||input.conceptIds.length<1||input.conceptIds.length>20||input.conceptIds.some(id=>typeof id!=='string'||!id||id.length>200)))throw Error('事項欄位 conceptIds 須為 1–20 個 200 字元以內的非空字串陣列');
      for(const field of ['conceptId','taskId','professor','room','linkedCourseId'])if(input[field]!==undefined&&(typeof input[field]!=='string'||input[field].length>200))throw Error('事項欄位 '+field+' 須為 200 字元以內的字串');
      if(input.source!==undefined&&!['user','plan'].includes(input.source))throw Error('事項來源格式錯誤');
      if(input.rescheduledFrom!==undefined)fields(input.rescheduledFrom,['courseId','date']);
      if(input.id&&previousEvents.has(input.id)&&mode==='replace')continue;
      const id=importedId(input.id,'event',index,previousEvents),old=previousEvents.get(id);
      const row={...old,...input,id,source:old?.source||'user',updatedAt:version(old)};
      normalizeCode(row);
      row.importance??=P.DEFAULT_IMPORTANCE[row.type]??0;
      row.includeMatrix=row.type!=='holiday'&&(row.includeMatrix??true);
      row.completed=old?.completed??false;
      if(old?.manualIncomplete!==undefined)row.manualIncomplete=old.manualIncomplete;
      else delete row.manualIncomplete;
      if(row.rescheduledFrom){
        const course=next.courses.find(c=>c.id===row.rescheduledFrom.courseId),date=row.rescheduledFrom.date;
        if(!course)throw Error('補課找不到對應固定課程');
        P.day(date);
        if(date<course.from||date>course.to||P.day(date).getDay()!==course.weekday)throw Error('補課原上課日期不符合課表');
        if(!course.exceptions.includes(date)){
          if(strict)throw Error('調課原日期必須列於 exceptions');
          course.exceptions.push(date);
          course.updatedAt=Math.max(course.updatedAt||0,version(previousCourses.get(course.id)));
        }
      }
      events.push(row);
      summary[old?'updatedEvents':'addedEvents']++;
    }
    const updates=new Map(events.map(e=>[e.id,e]));
    next.events=next.events.map(e=>updates.get(e.id)||e).concat(events.filter(e=>!previousEvents.has(e.id)));
    for(const [key,keys] of Object.entries(settings))if(incomingRaw[key]!==undefined){
      fields(incomingRaw[key],keys);
      next[key]={...next[key],...incomingRaw[key],updatedAt:version(next[key])};
    }
    return {nextState:P.validate(next),summary,courses,events,removedCourses};
  }

  const api={buildSchedulePrompt,extractScheduleJson,buildScheduleFixPrompt,scheduleDocument,prepareScheduleImport};
  if(typeof module!=='undefined')module.exports=api;
  else scope.BlanktimeScheduleImport=api;
})(typeof window==='undefined'?globalThis:window);
