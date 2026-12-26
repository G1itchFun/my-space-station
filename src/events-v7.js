(function(global){
'use strict';
const DEFAULT=0x4f524249,START=14,IMPACT=2000,FAULT=500;
function seedValue(seed){if(typeof seed==='number'&&Number.isFinite(seed))return seed>>>0;let h=2166136261;for(const ch of String(seed))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0}
function hash(seed,cycle){if(cycle===undefined){cycle=seed;seed=DEFAULT}const floor=Math.floor(Number(cycle)||0),lo=floor>>>0,hi=Math.floor(floor/4294967296)>>>0;let x=(seedValue(seed)^Math.imul(lo^0x9e3779b9,0x85ebca6b)^Math.imul(hi,0xc2b2ae35))>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return(x^(x>>>16))>>>0}
function make(seed=DEFAULT,options={}){
 if(seed&&typeof seed==='object'){options=seed;seed=options.seed??DEFAULT}
 seed=seedValue(seed);
 const impactEvery=Math.max(1,Math.floor(options.impactEvery||IMPACT)),faultEvery=Math.max(1,Math.floor(options.faultEvery||FAULT)),initial=Math.max(14,Math.floor(options.initial||START));
 const events=[];let next=initial,lost=0;
 function random(cycle,salt=0){return hash(seed^seedValue(salt),cycle)}
 function ensure(t){while(next<=t){
   const start=next;
   const kind=random(start,0x93a5f12d)%impactEvery===0?'impact':random(start,0x731bc4a9)%faultEvery===0?'fault':null;
   if(kind){const length=kind==='impact'?3:1;events.push({start,length,kind,lostBefore:lost,targetSeed:random(start,0xb725903d)});lost+=length;next+=length}
   else next++;
 }}
 function at(timeCycle){
   if(!Number.isFinite(timeCycle)||timeCycle<0)throw Error('Invalid time cycle');
   const t=Math.floor(timeCycle),fraction=timeCycle-t;ensure(t);
   let lo=0,hi=events.length-1,i=-1;while(lo<=hi){const m=(lo+hi)>>1;if(events[m].start<=t){i=m;lo=m+1}else hi=m-1}
   const ev=i>=0?events[i]:null,active=!!ev&&t<ev.start+ev.length;
   const spent=ev?ev.lostBefore+Math.max(0,Math.min(ev.length,t-ev.start)):0;
   const buildCycle=t-spent;
   const phaseIndex=active?t-ev.start:-1,kind=active?ev.kind:null,phase=active?(kind==='impact'?['damage','depart','replace'][phaseIndex]:'repair'):null;
   return {active,kind,phase,start:active?ev.start:null,buildCycle,buildProgress:active?0:fraction,phaseIndex,phaseProgress:active?fraction:0,targetSeed:active?ev.targetSeed:null,length:active?ev.length:0,timeCycle:t};
 }
 return {at,hash:random,seed,impactEvery,faultEvery,initial};
}
global.OrbitEvents={make,hash};
})(window);