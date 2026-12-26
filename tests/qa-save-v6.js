'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','src','save-v6.js'),'utf8'),KEY='orbital-workshop-save',LEG='orbital-workshop-epoch-pixel-v2';
function boot(store,time,step=20,denied=false){let t={wall:time,mono:0},context={Date:{now:()=>t.wall},performance:{now:()=>t.mono},localStorage:{getItem:k=>{if(denied)throw Error('denied');return store.has(k)?store.get(k):null},setItem:(k,v)=>{if(denied)throw Error('denied');store.set(k,String(v))}},console};context.window=context;vm.createContext(context);vm.runInContext(src,context);let save=context.OrbitSave.open({legacyKey:LEG,speedLegacy:1800,step,shortcuts:false});return {save,t}}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b),base=1760000000000;
let s=new Map(),{save,t}=boot(s,base);near(save.elapsed(),0);assert.equal(save.stage,0);
t.wall+=45000;t.mono+=45000;near(save.elapsed(),45);assert.equal(save.stage,2);save.checkpoint(45,{inventory:'ok'});
let b=boot(s,t.wall+65000);near(b.save.elapsed(),110);assert.equal(b.save.stage,5);assert.equal(b.save.extra.inventory,'ok');
let c=boot(s,b.t.wall,10);near(c.save.elapsed(),55);assert.equal(c.save.stage,5);
let stable=JSON.parse(s.get(KEY));assert.equal(stable.step,10);assert.equal(stable.stage,5);
c.t.wall-=100000;c.t.mono+=10000;near(c.save.elapsed(),65);c.save.checkpoint();assert.equal(c.save.stage,6);
let d=boot(s,c.t.wall,10);near(d.save.elapsed(),65);d.t.wall=stable.savedAt;d.t.mono+=5000;near(d.save.elapsed(),70);
let migration=new Map([[LEG,String(base-3600000)],[LEG+'-elapsed','5400']]);let m=boot(migration,base,20);near(m.save.elapsed(),60);assert.equal(m.save.stage,3);
let corrupt=new Map([[KEY,'not json'],[LEG,String(base-1800000)]]);near(boot(corrupt,base).save.elapsed(),20);
let oldBackup=m.save.exportText();assert.equal(d.save.importText(oldBackup).ok,true);assert.ok(d.save.elapsed()>=70);
let newer={schema:1,elapsed:120,step:20,stage:6,savedAt:base};let r=d.save.importText(JSON.stringify(newer));assert.equal(r.ok,true);assert.ok(r.elapsed>=70);
assert.equal(d.save.importText('{"schema":1,"elapsed":10,"step":20,"stage":999,"savedAt":1760000000000}').ok,false);
let blocked=boot(new Map(),base,20,true);assert.equal(blocked.save.storageOK,false);blocked.t.wall+=25000;blocked.t.mono+=25000;near(blocked.save.elapsed(),25);assert.equal(blocked.save.stage,1);assert.equal(blocked.save.checkpoint().persisted,false);
console.log('PASS: new save, checkpoint, 65-second offline resume, step-rate migration preserving stage/fraction, wall-clock rollback and restart, v5 legacy epoch+peak, corrupt save recovery, non-rewinding portable import, invalid data rejection, denied-storage in-memory continuity.');
