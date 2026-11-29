// Generate the checked-in basic festival dates; no Intl or network needed at runtime.
const fs=require('fs'),fmt=new Intl.DateTimeFormat('en-u-ca-chinese',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric'}),rows={};
const key=d=>d.toISOString().slice(0,10),add=(date,title)=>{(rows[date]??=[]).push(title);};
const qing=[4,5,5,5,4,5,5,5,4,4,5,5,4,4,5,5,4,4,5,5,4,4,5,5,4,4,5,5,4,4,5,5,4,4,5,5];
for(let year=2000;year<=2035;year++){
 for(const [date,title] of [['01-01','元旦'],['02-28','和平紀念日'],['04-04','兒童節'],['04-0'+qing[year-2000],'清明節'],['05-01','勞動節'],['09-28','教師節'],['10-10','國慶日'],['10-25','光復紀念日'],['12-25','行憲紀念日']])add(year+'-'+date,title);
 for(let at=Date.UTC(year,0,1);at<Date.UTC(year+1,0,1);at+=86400000){const d=new Date(at),parts=Object.fromEntries(fmt.formatToParts(d).map(x=>[x.type,x.value])),m=parts.month,day=+parts.day;
 if(m==='1'&&day<=3){add(key(d),'春節初'+['','一','二','三'][day]);if(day===1){const eve=new Date(at-86400000);if(eve.getUTCFullYear()>=2000)add(key(eve),'除夕');}}
 if(m==='5'&&day===5)add(key(d),'端午節');if(m==='8'&&day===15)add(key(d),'中秋節');
 }
}
const text='// Basic festival dates, not historical or future official days-off. See references/calendar-sources.md.\n(function(s){const rows='+JSON.stringify(rows)+';if(typeof module!=="undefined")module.exports=rows;else s.BlanktimeHolidayDates=rows;})(typeof window==="undefined"?globalThis:window);\n';
fs.writeFileSync('assets/holiday-dates.js',text);
