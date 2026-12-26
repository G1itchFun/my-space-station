const fs=require('fs'),vm=require('vm'),assert=require('assert'),crypto=require('crypto').webcrypto;
const code=fs.readFileSync(__dirname+'/../src/integration/bridge.js','utf8');
const requestId='c'.repeat(32),newRun='d'.repeat(32);
let traffic=[],runId='legacy',calls=0,acks=0,valid=true,approved=true,activeRequest=null,proof=null,replay=null;
const win={location:{protocol:'file:'},crypto,OrbitEvents:{hash:()=>1},performance:{now:()=>1},setTimeout,clearTimeout};
vm.runInNewContext(code,{window:win,Date,Promise,JSON,Math});
const fetch=async(url,opt)=>{
 traffic.push([url,opt.body]);
 const response=data=>({status:200,ok:true,text:async()=>JSON.stringify(data)});
 if(url.endsWith('/command'))return response({seq:1,speed:2,paused:false,eventMode:'normal'});
 if(url.endsWith('/reset-sync')){
  const form=new URLSearchParams(opt.body);
  if(form.has('result')){assert.equal(form.get('requestId'),requestId);assert.equal(form.get('result'),approved?'applied':'rejected');if(approved)assert.equal(form.get('proof'),proof);acks++;activeRequest=null;return response({receipt:form.get('result'),requestId,challenge:form.get('challenge')})}
  if(!activeRequest||!valid)return response({});
  if(replay)return response(replay);if(form.get('phase')==='verify')proof=form.get('challenge');return response({requestId,expectedRunId:form.get('runId'),clientId:form.get('clientId'),challenge:form.get('challenge'),confirmed:true})
 }
 return response({})
};
(async()=>{
 let bridge=win.OrbitBridge.open({manual:true,fetch});await bridge.poll();assert.equal(traffic.length,0);
 bridge.setEnabled(true);await bridge.poll();assert.equal(traffic.length,1);bridge.close();
 const opts={manual:true,fetch,enabled:true,reset:{getRunId:()=>runId,onRequest:async(req,verify)=>{calls++;assert.equal(req.expectedRunId,runId);const can=await verify();if(can&&approved){runId=newRun;return {result:'applied',runId};}return {result:'rejected',runId};},afterAck:()=>{assert(acks>0)}}};
 bridge=win.OrbitBridge.open(opts);activeRequest=true;await bridge.poll();assert.equal(runId,newRun);assert.equal(calls,1);assert.equal(acks,1);await bridge.poll();assert.equal(calls,1);bridge.close();
 runId='legacy';approved=false;bridge=win.OrbitBridge.open(opts);activeRequest=true;await bridge.poll();assert.equal(runId,'legacy');assert.equal(calls,2);assert.equal(acks,2);bridge.close();
 replay={requestId,expectedRunId:'legacy',clientId:'0'.repeat(32),challenge:'0'.repeat(32),confirmed:true};runId='legacy';activeRequest=true;bridge=win.OrbitBridge.open(opts);await bridge.poll();assert.equal(calls,2);bridge.close();replay=null;
 bridge=win.OrbitBridge.open({...opts,enabled:false});const n=traffic.length;await bridge.poll();assert.equal(traffic.length,n);bridge.close();
 console.log('PASS browser reset opt-in, one apply, verifyPending, confirmed response, rejection, old bridge compatibility');
})().catch(e=>{console.error(e);process.exitCode=1});
