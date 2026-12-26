const fs=require('fs'),vm=require('vm'),assert=require('assert'),crypto=require('crypto').webcrypto;
const {spawn}=require('child_process'),readline=require('readline');
if(!process.argv[2])throw Error('Pass the compiled reset-bridge-probe executable path');const child=spawn(process.argv[2]);const lines=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]();
const ask=async line=>{child.stdin.write(line+'\n');return (await lines.next()).value};
const win={location:{protocol:'file:'},crypto,OrbitEvents:{hash:()=>1},performance:{now:()=>1},setTimeout,clearTimeout};vm.runInNewContext(fs.readFileSync(__dirname+'/../src/integration/bridge.js','utf8'),{window:win,Date,Promise,JSON,Math});
let run='legacy',calls=0,reloads=0;
const fetch=async(url,opt)=>{
 const response=(status,data)=>({status,ok:status===200,text:async()=>data});
 if(url.endsWith('/command'))return response(200,JSON.stringify({seq:1,speed:1,paused:false,eventMode:'normal'}));
 if(url.endsWith('/reset-sync')){const line=await ask(opt.body),i=line.indexOf(' ');return response(+line.slice(0,i),line.slice(i+1))}
 throw Error(url);
};
(async()=>{
 const bridge=win.OrbitBridge.open({manual:true,enabled:true,fetch,reset:{getRunId:()=>run,onRequest:async(req,verify)=>{calls++;assert(await verify());run='d'.repeat(32);return {result:'applied',runId:run};},afterAck:()=>reloads++}});
 await bridge.poll();assert.equal(await ask('queue'),'OK');await bridge.poll();assert.equal(await ask('status'),'applied '+run);assert.equal(calls,1);assert.equal(reloads,1);await bridge.poll();assert.equal(calls,1);assert.equal(await ask('queue'),'BLOCKED');
 bridge.close();child.stdin.end();console.log('PASS actual JS bridge ↔ C++ HTTP parser + native queue/target/receipt, one apply and replay rejected (host callback fixture)');
})().catch(e=>{console.error(e);child.kill();process.exitCode=1});
