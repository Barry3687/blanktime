'use strict';
// Local storage usage, backup reminder rules and readable quota errors.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const H=require('../assets/storage-health.js');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',DAY=86400000;
const fake=entries=>{const keys=Object.keys(entries);return {length:keys.length,key:i=>keys[i]??null,getItem:k=>entries[k]??null};};
const sizeOf=(rows,label)=>rows.find(r=>r.label===label)?.size||0;
const data={
  'blanktime:library:v1':'g'.repeat(100),
  ['blanktime:user:'+A+':blanktime:library:v1']:'a'.repeat(1000),
  ['blanktime:user:'+A+':blanktime:study-meta:circuits']:'n'.repeat(500),
  ['blanktime:user:'+A+':blanktime:sync:pending:v1']:'p'.repeat(50),
  ['blanktime:user:'+B+':blanktime:library:v1']:'b'.repeat(300),
  'blanktime:auth:v1':'t'.repeat(40),'blanktime:holiday-cache:v1':'h'.repeat(60),
  'window-seat-pomodoro-v1':'w'.repeat(20),'other-site-key':'x'.repeat(10)
};
const signed=H.usage(fake(data),A),total=Object.entries(data).reduce((n,[k,v])=>n+k.length+v.length,0);
assert.equal(signed.used,total);assert.equal(signed.rows.reduce((n,r)=>n+r.size,0),total,'every key is counted once');
assert.equal(sizeOf(signed.rows,'教材'),('blanktime:user:'+A+':blanktime:library:v1').length+1000);
assert.ok(sizeOf(signed.rows,'學習紀錄與筆記')>500);assert.ok(sizeOf(signed.rows,'待同步的變更')>50);
assert.ok(sizeOf(signed.rows,'其他帳號')>300,'another account on this browser');
assert.equal(sizeOf(signed.rows,'訪客資料'),'blanktime:library:v1'.length+100+'window-seat-pomodoro-v1'.length+20);
assert.ok(sizeOf(signed.rows,'共用快取')>100);assert.equal(sizeOf(signed.rows,'同網域其他網站'),'other-site-key'.length+10);
const guest=H.usage(fake(data),null);
assert.equal(sizeOf(guest.rows,'教材'),'blanktime:library:v1'.length+100);assert.equal(sizeOf(guest.rows,'番茄鐘'),'window-seat-pomodoro-v1'.length+20);
assert.equal(sizeOf(guest.rows,'訪客資料'),0);assert.ok(sizeOf(guest.rows,'其他帳號')>1300,'signed-in caches are other accounts for a guest');
assert.deepEqual(signed.rows.map(r=>r.label).slice(0,3),['教材','學習紀錄與筆記','待同步的變更']);
assert.equal(H.usage(fake({'blanktime:library:v1':'x'.repeat(H.LIMIT)}),null).ratio>1,true);
assert.equal(H.format(512),'1 KB');assert.equal(H.format(30*1024),'30 KB');assert.equal(H.format(2.25*1024*1024),'2.3 MB');
const now=Date.UTC(2026,11,13);
assert.equal(H.backupDue({now,since:now-6*DAY,signedIn:false,hasData:true}),false);
assert.equal(H.backupDue({now,since:now-7*DAY,signedIn:false,hasData:true}),true,'guest: 7 days');
assert.equal(H.backupDue({now,last:now-29*DAY,since:now-90*DAY,signedIn:true,hasData:true}),false,'last backup wins over first-seen');
assert.equal(H.backupDue({now,last:String(now-30*DAY),signedIn:true,hasData:true}),true,'signed in: 30 days');
assert.equal(H.backupDue({now,since:now-99*DAY,signedIn:false,hasData:false}),false,'nothing to back up');
assert.equal(H.backupDue({now,signedIn:false,hasData:true}),false,'no first-seen yet');
assert.equal(H.daysAgo(now-3*DAY-1,now),3);assert.notEqual(H.today(now),H.today(now+DAY));
// storage.js turns a real quota error into a readable one, rolls back and notifies.
const values=new Map(),events=[];let full=false;
const quota=()=>Object.assign(Error('The quota has been exceeded.'),{name:'QuotaExceededError',code:22});
const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{if(full&&String(v).length>(values.get(k)?.length??-1))throw quota();values.set(k,String(v));},removeItem:k=>values.delete(k),key:i=>[...values.keys()][i],get length(){return values.size;}};
const scope={localStorage,document:{querySelectorAll:()=>[]},addEventListener(){},dispatchEvent:e=>events.push(e.type)};scope.parent=scope;
const context={window:scope,CustomEvent:class{constructor(type,o){this.type=type;this.detail=o?.detail;}}};vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/storage.js'),'utf8'),context);
const S=scope.BlanktimeStore;S.setItem('k','one');full=true;
assert.throws(()=>S.setItem('k','two-longer'),e=>e.name==='QuotaExceededError'&&/本機空間已滿/.test(e.message)&&e.cause?.code===22);
assert.equal(S.getItem('k'),'one');assert.ok(events.includes('blanktime:storage-full'));
events.length=0;assert.throws(()=>S.batch([['k','three-longer']]),/本機空間已滿/);assert.equal(S.getItem('k'),'one');assert.deepEqual(events,['blanktime:storage-full']);
full=false;localStorage.setItem=()=>{throw Error('disk error');};events.length=0;
assert.throws(()=>S.setItem('k','four'),/disk error/,'other errors are passed through unchanged');assert.deepEqual(events,[]);
assert.equal(H.isQuota(quota()),true);assert.equal(H.isQuota(Error('quota')),false);
console.log('PASS: storage usage by owner/category, size format, backup reminder windows, readable quota errors with rollback and notice.');
