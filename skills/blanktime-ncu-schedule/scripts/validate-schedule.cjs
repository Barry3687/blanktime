'use strict';
const fs=require('node:fs'),path=require('node:path'),P=require(path.resolve(__dirname,'../../../assets/planner-core.js'));
const periods=['1','2','3','4','Z','5','6','7','8','9','A','B','C','D'];
function mergePeriods(slots){
 const groups=new Map();for(const slot of slots){const index=periods.indexOf(String(slot.period).toUpperCase());if(index<0||!Number.isInteger(slot.weekday)||slot.weekday<0||slot.weekday>6||typeof slot.room!=='string')throw Error('節次／星期／教室尚未核對');const key=slot.weekday+'|'+slot.room;if(!groups.has(key))groups.set(key,{weekday:slot.weekday,room:slot.room,values:new Set()});groups.get(key).values.add(index);}
 const out=[];for(const g of groups.values()){const values=[...g.values].sort((a,b)=>a-b);let start=null,end=null;const flush=()=>{if(start!==null)out.push({weekday:g.weekday,room:g.room,start:P.time((8+start)*60),end:P.time((9+end)*60)});};for(const n of values){if(start===null){start=end=n;}else if(n===end+1)end=n;else{flush();start=end=n;}}flush();}return out.sort((a,b)=>a.weekday-b.weekday||a.start.localeCompare(b.start)||a.room.localeCompare(b.room));
}
function fields(obj,allowed){if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('資料必須是物件');for(const key of Object.keys(obj))if(!allowed.includes(key))throw Error('拒絕非課表欄位：'+key+'；請移除姓名、學號或其他額外資料');}
function validateSchedule(raw){
 fields(raw,['format','courses','events','academicMarks','calendarPrefs']);if(raw.format!=='blanktime.schedule/v1'||!Array.isArray(raw.courses)||!Array.isArray(raw.events))throw Error('格式需為 blanktime.schedule/v1');
 const state=P.blank();if(raw.academicMarks!==undefined){fields(raw.academicMarks,['winterStart','winterEnd','summerStart','summerEnd','updatedAt']);state.academicMarks=raw.academicMarks;}if(raw.calendarPrefs!==undefined){fields(raw.calendarPrefs,['showTaiwanHolidays','updatedAt']);state.calendarPrefs=raw.calendarPrefs;}state.courses=raw.courses.map(c=>{fields(c,['id','code','title','professor','room','linkedCourseId','weekday','start','end','from','to','exceptions','skipHolidays','updatedAt']);if(typeof c.code==='string'&&/\s*-\*\s*$/.test(c.code))throw Error('無分班課號不得附加 -*，請輸出純課號');return {...c,exceptions:c.exceptions??[],skipHolidays:c.skipHolidays??true};});
 state.events=raw.events.map(e=>{fields(e,['id','title','code','professor','room','linkedCourseId','type','date','start','end','importance','includeCalendar','includeMatrix','completed','source','updatedAt','rescheduledFrom','deadline','courseId','note']);return {...e,source:'user',importance:e.importance??0,completed:e.completed??false};});
 for(const e of state.events){if(e.rescheduledFrom){fields(e.rescheduledFrom,['courseId','date']);const c=state.courses.find(c=>c.id===e.rescheduledFrom.courseId),date=e.rescheduledFrom.date;if(!c)throw Error('補課找不到原課程');P.day(date);if(date<c.from||date>c.to||P.day(date).getDay()!==c.weekday||!c.exceptions.includes(date))throw Error('調課原日期必須符合課表且列於 exceptions');}}
 return P.validate(state);
}
module.exports={validateSchedule,mergePeriods};
if(require.main===module){try{if(!process.argv[2])throw Error('請提供課表 JSON 檔案路徑');const state=validateSchedule(JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'')));console.log('PASS：'+state.courses.length+' 個上課時段、'+state.events.length+' 個事項');}catch(e){console.error(e.message);process.exitCode=1;}}
