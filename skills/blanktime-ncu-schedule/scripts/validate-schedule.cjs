'use strict';
const fs=require('node:fs'),path=require('node:path'),P=require(path.resolve(__dirname,'../../../assets/planner-core.js'));
const periods=['1','2','3','4','Z','5','6','7','8','9','A','B','C','D'];
function mergePeriods(slots){
 const groups=new Map();for(const slot of slots){const index=periods.indexOf(String(slot.period).toUpperCase());if(index<0||!Number.isInteger(slot.weekday)||slot.weekday<0||slot.weekday>6||typeof slot.room!=='string')throw Error('節次／星期／教室尚未核對');const key=slot.weekday+'|'+slot.room;if(!groups.has(key))groups.set(key,{weekday:slot.weekday,room:slot.room,values:new Set()});groups.get(key).values.add(index);}
 const out=[];for(const g of groups.values()){const values=[...g.values].sort((a,b)=>a-b);let start=null,end=null;const flush=()=>{if(start!==null)out.push({weekday:g.weekday,room:g.room,start:P.time((8+start)*60),end:P.time((9+end)*60)});};for(const n of values){if(start===null){start=end=n;}else if(n===end+1)end=n;else{flush();start=end=n;}}flush();}return out.sort((a,b)=>a.weekday-b.weekday||a.start.localeCompare(b.start)||a.room.localeCompare(b.room));
}
const {prepareScheduleImport}=require(path.resolve(__dirname,'../../../assets/schedule-import-core.js'));
function validateSchedule(raw){
 return prepareScheduleImport(P.blank(),raw,'append',Date.now(),{strict:true}).nextState;
}
module.exports={validateSchedule,mergePeriods};
if(require.main===module){try{if(!process.argv[2])throw Error('請提供課表 JSON 檔案路徑');const state=validateSchedule(JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'')));console.log('PASS：'+state.courses.length+' 個上課時段、'+state.events.length+' 個事項');}catch(e){console.error(e.message);process.exitCode=1;}}
