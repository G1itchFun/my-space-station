'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const KEY='orbital-workshop-save',start=1760000000000,sources=['save-v111.js','events-v7.js','events-checkpoint-v120.js','bridge-v120.js'].map(p=>fs.readFileSync(__dirname+'/'+p,'utf8'));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
function boot({store=new Map(),wall=start,controlled=false,enabled=false,remote=false,hostname=null,commands=[],step=20}={}){
 const time={wall,mono:0};const calls=[],applied=[];
 const context={Date:{now:()=>time.wall},performance:{now:()=>time.mono},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},location:remote||hostname?{protocol:'https:',hostname:hostname||'example.com',origin:'https://'+(hostname||'example.com')}:{protocol:'file:',hostname:'',origin:'null'},console};
 context.window=context;vm.createContext(context);for(const src of sources)vm.runInContext(src,context);
 const save=context.OrbitSave.open({step,controlled,shortcuts:false}),bridge=context.OrbitBridge.open({save,step,enabled,manual:true,onCommand:c=>applied.push({...c}),fetch:async(u,o)=>{calls.push({u,o});const value=commands.shift();if(value instanceof Error)throw value;return{ok:true,status:o.method==='POST'?204:200,text:async()=>JSON.stringify(value)}}});
 return{save,bridge,ctx:context,time,store,calls,applied,advance:s=>{time.wall+=s*1000;time.mono+=s*1000}}
}
(async()=>{
 const c0={seq:0,speed:1,paused:false,eventMode:'normal'},off={seq:1,speed:2,paused:false,eventMode:'off'},stop={seq:2,speed:2,paused:true,eventMode:'high'},slow={seq:0,speed:.25,paused:false,eventMode:'low'};
 let idle=boot();await idle.bridge.poll();idle.advance(7);near(idle.save.elapsed(),7);assert.equal(idle.calls.length,0);assert.equal(await idle.bridge.notify('dock'),false);
 let remote=boot({enabled:true,remote:true,controlled:true,commands:[off]});await remote.bridge.poll();assert.equal(remote.bridge.available,false);assert.equal(remote.calls.length,0);
 let lively=boot({enabled:true,hostname:'0123456789abcdef.localhost',commands:[off]});assert.equal(lively.bridge.available,true);assert.equal(await lively.bridge.poll(),true);assert.equal(lively.save.rate,2);assert.equal(lively.calls.length,1);
 for(const hostname of ['example.localhost','012abc.localhost.evil.com','012abc.other.localhost','012abc.localhost.','a'.repeat(64)+'.localhost','012abc.localhost@evil.com']){let bad=boot({enabled:true,hostname,commands:[off]});assert.equal(bad.bridge.available,false);assert.equal(await bad.bridge.poll(),false);assert.equal(bad.calls.length,0)}

 let legacy=new Map([[KEY,JSON.stringify({schema:1,elapsed:100,step:20,stage:5,savedAt:start,extra:{layoutProfile:'balanced'}})]]);
 let a=boot({store:legacy,wall:start+5000,enabled:true,controlled:true,commands:[off,stop,slow,new Error('offline'),{seq:3,speed:99,paused:false,eventMode:'off'}]});
 near(a.save.elapsed(),105);assert.equal(a.save.extra.layoutProfile,'balanced');assert.equal(await a.bridge.poll(),true);assert.equal(a.save.rate,2);a.advance(10);near(a.save.elapsed(),125);
 assert.equal(await a.bridge.poll(),true);assert.equal(a.save.rate,0);a.advance(30);near(a.save.elapsed(),125);
 a.save.checkpoint(undefined,{layoutProfile:'portrait'});const persisted=JSON.parse(a.store.get(KEY));assert.equal(persisted.extra._orbitClockRate,0);assert.equal(persisted.extra.layoutProfile,'portrait');assert.equal(persisted.extra._orbitEventModes.length,2);
 let b=boot({store:a.store,wall:a.time.wall+40000,enabled:true,controlled:true,commands:[slow]});near(b.save.elapsed(),125);assert.equal(await b.bridge.poll(),true);assert.equal(b.save.rate,1);b.advance(40);near(b.save.elapsed(),165);assert.equal(b.bridge.command.seq,0);assert.equal(b.bridge.connected,true);
 assert.equal(await b.bridge.notify('dock'),true);assert.equal(b.calls.at(-1).u,'http://127.0.0.1:37641/event');assert.equal(b.calls.at(-1).o.body,'dock');assert.equal(await b.bridge.notify('not-command'),false);
 const telemetry={fuel:10,fuelCapacity:12,generation:24,load:3.5,bufferCapacity:18,cargoDelivered:32,kitsUsed:6,installed:29,status:'impact'};
 assert.equal(await idle.bridge.telemetry(telemetry),false);assert.equal(idle.calls.length,0);
 assert.equal(await b.bridge.telemetry(telemetry),true);assert.equal(b.calls.at(-1).u,'http://127.0.0.1:37641/telemetry');
 assert.equal(b.calls.at(-1).o.body,'fuel=10.000&fuelCapacity=12.000&generation=24.000&load=3.500&bufferCapacity=18.000&cargoDelivered=32.000&kitsUsed=6&installed=29&status=impact');
 const telemetryCalls=b.calls.length;assert.equal(await b.bridge.telemetry(telemetry),false);assert.equal(b.calls.length,telemetryCalls);
 b.advance(1);assert.equal(await b.bridge.telemetry({...telemetry,foo:'exec'}),false);assert.equal(await b.bridge.telemetry({...telemetry,fuel:13}),false);assert.equal(await b.bridge.telemetry({...telemetry,load:NaN}),false);assert.equal(await b.bridge.telemetry({...telemetry,kitsUsed:33}),false);assert.equal(await b.bridge.telemetry({...telemetry,installed:100001}),false);assert.equal(await b.bridge.telemetry({...telemetry,status:'script'}),false);assert.equal(await b.bridge.telemetry(telemetry),true);
 
 b.bridge.setEnabled(false);assert.equal(b.save.rate,1);b.advance(10);near(b.save.elapsed(),176);const n=b.calls.length;await b.bridge.poll();assert.equal(b.calls.length,n);
 let pausedOffline=boot({store:new Map([[KEY,JSON.stringify(persisted)]]),wall:a.time.wall+60000});near(pausedOffline.save.elapsed(),125);pausedOffline.advance(10);near(pausedOffline.save.elapsed(),135);
 let e=boot({enabled:true,controlled:true,commands:[slow,new Error('offline'),{seq:3,speed:99,paused:false,eventMode:'off'},c0]});assert.equal(await e.bridge.poll(),true);assert.equal(await e.bridge.poll(),false);assert.equal(await e.bridge.poll(),false);assert.equal(e.save.rate,1);assert.equal(await e.bridge.poll(),true);assert.equal(e.save.rate,1);
 for(const legacyRate of [.25,.5]){const stored=new Map([[KEY,JSON.stringify({schema:1,elapsed:3000,step:20,stage:150,savedAt:start,extra:{_orbitClockRate:legacyRate}})]]);const z=boot({store:stored,wall:start+10000,controlled:true});near(z.save.elapsed(),3000+10*legacyRate);assert.equal(z.save.rate,1);z.advance(8);near(z.save.elapsed(),3008+10*legacyRate);z.save.checkpoint();assert.notEqual(JSON.parse(z.store.get(KEY)).extra?._orbitClockRate,legacyRate);}
 const base=e.ctx.OrbitEvents.make(),history=e.ctx.OrbitBridge.makeEvents({rateSwitch:20001});
 for(let i=0;i<=20000;i+=.25)assert.equal(JSON.stringify(base.at(i)),JSON.stringify(history.at(i)));
 const old=Array.from({length:1001},(_,i)=>JSON.stringify(history.at(i+.5)));
 assert.equal(history.setMode('off',1000.8),true);for(let i=0;i<old.length;i++)assert.equal(JSON.stringify(history.at(i+.5)),old[i]);
 for(let i=1004;i<5000;i++)assert.equal(history.at(i).active,false);
 const prior=history.at(4999.4);assert.equal(history.setMode('high',4999.4),true);assert.equal(JSON.stringify(history.at(4999.4)),JSON.stringify(prior));
 const loaded=e.ctx.OrbitBridge.makeEvents({history:JSON.parse(JSON.stringify(history.history)),rateSwitch:history.rateSwitch});let active=0;for(let i=0;i<10000;i++){assert.equal(JSON.stringify(history.at(i+.3)),JSON.stringify(loaded.at(i+.3)));if(i>5000&&history.at(i).active)active++}

 assert.ok(active>0);
 const migrationCycle=2143.6,migrationStore=new Map([[KEY,JSON.stringify({schema:1,elapsed:migrationCycle*20,step:20,stage:Math.floor(migrationCycle),savedAt:start,extra:{layoutProfile:'balanced'}})]]),migrated=boot({store:migrationStore});
 assert.equal(migrated.save.eventRateSwitch,2144);assert.equal(migrated.bridge.events.rateSwitch,2144);
 for(let i=0;i<=Math.floor(migrationCycle);i++)assert.equal(JSON.stringify(base.at(i+.5)),JSON.stringify(migrated.bridge.events.at(i+.5)));
 assert.equal(JSON.stringify(base.at(migrationCycle)),JSON.stringify(migrated.bridge.events.at(migrationCycle)));migrated.advance(200);migrated.save.checkpoint(undefined,{layoutProfile:'balanced'});
 const resumed=boot({store:migrationStore,wall:migrated.time.wall});assert.equal(resumed.save.eventRateSwitch,2144);assert.equal(resumed.bridge.events.rateSwitch,2144);
 const oldModeHistory=[[300,'high'],[900,'off'],[1200,'low'],[1800,'normal']],modeStore=new Map([[KEY,JSON.stringify({schema:1,elapsed:migrationCycle*20,step:20,stage:Math.floor(migrationCycle),savedAt:start,extra:{_orbitEventModes:oldModeHistory}})]]),modeMigrated=boot({store:modeStore});
 const oldMode=e.ctx.OrbitBridge.makeEvents({history:oldModeHistory,rateSwitch:100000});for(let i=0;i<=2143;i++)assert.equal(JSON.stringify(oldMode.at(i+.75)),JSON.stringify(modeMigrated.bridge.events.at(i+.75)));
 const countMode=mode=>{const m=e.ctx.OrbitBridge.makeEvents({history:[[1,mode]]});let fault=0,impact=0;for(let i=0;i<120000;i++){const q=m.at(i);if(q.start===i){if(q.kind==='fault')fault++;if(q.kind==='impact')impact++}}return{fault,impact}};
 const low=countMode('low'),normal=countMode('normal'),high=countMode('high'),disabled=countMode('off');assert.equal(disabled.fault,0);assert.equal(disabled.impact,0);
 console.log('1.1.0 event starts per 120000 cycles:',JSON.stringify({low,normal,high,disabled}));
 assert.ok(low.fault>1700&&low.fault<2300&&normal.fault>7500&&normal.fault<8500&&high.fault>18500&&high.fault<21000);
 assert.ok(low.impact>15&&low.impact<45&&normal.impact>65&&normal.impact<135&&high.impact>230&&high.impact<370);
 assert.ok([a,b,e].every(x=>x.calls.every(y=>y.u.startsWith('http://127.0.0.1:37641/')&&y.o.redirect==='error'&&y.o.credentials==='omit')));
 console.log('PASS: offline default/no calls, remote origin blocked, Lively hexadecimal .localhost allowed, disguised domains blocked, v6 migration, 2x/pause/0.25x, persisted pause across reload, explicit disconnect restores 1x, local POST event/telemetry allowlist and 1-second telemetry throttle, malformed response rejection, reconnect sequence restart, unchanged legacy schedule through 20000 cycles, new event rates and cut persistence, future-only mode changes and deterministic restored history.');
})().catch(e=>{console.error(e);process.exitCode=1});
