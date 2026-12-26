(() => {
'use strict';
const TYPES = {core:'核心舱',verticalHub:'六向核心舱',storage:'储存舱',power:'动力部',solar:'太阳能翼',hab:'居住舱',lab:'实验舱',observation:'观测舱',comms:'通信阵列',dock:'对接港',truss:'连接桁架',thermal:'热控散热',greenhouse:'生命保障温室',fuel:'燃料补给',workshop:'维修制造',medical:'医疗舱',shipyard:'在轨建造港'};
const cols={core:'#91e5e2',storage:'#eec19a',power:'#f7a86d',solar:'#81b9f9',hab:'#cae5e0',lab:'#b9c8f5',observation:'#6ac7e7',comms:'#d8b6ec',dock:'#e4dccc',truss:'#b4c3d6'};
const $=s=>document.querySelector(s);
const cfg=new URLSearchParams(location.search), demoDefault=window.ORBIT_DEMO_DEFAULT!==false, demo=cfg.has('demo')?cfg.get('demo')!=='0':demoDefault;
document.body.classList.toggle('demo',demo);
const stepReal=20,stepDemo=10,save=demo?null:OrbitSave.open({legacyKey:'orbital-workshop-epoch-pixel-v2',speedLegacy:1800,step:stepReal});
let savedTick=-1;
let paused=false, speed=1, demoElapsed=0, lastFrame=performance.now(), stageLast=-1, uiLast=0, lastRender=0;
const S=3.2, core={type:'verticalHub',x:0,y:0,z:0,rot:0,axis:'x',direction:1,parent:null,id:0};
// Connected lattice. Each completed module has a fixed integer address. Later modules never replace old ones.
// The first nine expand in paired directions from the core; later construction follows branches.
const seed=[
 ['verticalHub',-1,0,0],['power',-2,0,0],['solar',-3,0,0],['fuel',-4,0,0],['solar',-5,0,0],['solar',-6,0,0],
 ['verticalHub',1,0,0],['storage',2,0,0],['verticalHub',0,1,Math.PI/2],['verticalHub',0,-1,Math.PI/2],
 ['verticalHub',1,1,Math.PI/2],['verticalHub',-1,1,Math.PI/2],['verticalHub',1,-1,Math.PI/2],['verticalHub',-1,-1,Math.PI/2],
 ['dock',0,2,Math.PI/2],['hab',0,-2,Math.PI/2],['lab',1,2,Math.PI/2],
 ['observation',-1,-2,Math.PI/2],['comms',-1,2,Math.PI/2],['truss',3,0,0],
 ['verticalHub',4,0,0],['truss',4,1,Math.PI/2],['hab',4,2,Math.PI/2],['truss',4,-1,Math.PI/2],
 ['lab',4,-2,Math.PI/2],['storage',5,0,0],['power',6,0,0],
 ['thermal',1,3,Math.PI/2],['fuel',-1,-3,Math.PI/2],['greenhouse',4,3,Math.PI/2],
 ['medical',4,4,Math.PI/2],['workshop',4,-3,Math.PI/2],['shipyard',4,-4,Math.PI/2]
];
const layer=[];
for(const yy of [1,-1])for(const xx of [0,-1,1])for(const zz of [0,-1,1])layer.push(['verticalHub',xx,zz,0,yy,'y',yy]);
const initial=[...seed.slice(0,14),...layer,...seed.slice(14)];
const firstAspect=typeof window.innerWidth==='number'&&window.innerHeight>0?window.innerWidth/window.innerHeight:16/9;
const layoutProfile=save&&['wide','portrait','balanced'].includes(save.extra?.layoutProfile)?save.extra.layoutProfile:firstAspect>2.05?'wide':firstAspect<1.1?'portrait':'balanced';
const rayMap={yp:['y',1,2],yn:['y',-1,2],zp:['z',1,3],zn:['z',-1,3],xp:['x',1,7],xn:['x',-1,7]};
const rays=(layoutProfile==='wide'?['xp','xn','zp','zn','yp','yn']:layoutProfile==='portrait'?['yp','yn','zp','zn','xp','xn']:['yp','yn','xp','xn','zp','zn']).map(k=>rayMap[k]);
const axes=['x','y','z'];
const axisNumber=a=>axes.indexOf(a);
const addr=p=>p.join(',');
function candidate(type,p,axis,dir){return [type,p[0],p[2],axis==='z'?Math.PI/2:0,p[1],axis,dir];}
function coords(a){return [a[1],a[4]||0,a[2]];}
function alignment(a){const axis=a[5]||(Math.abs(a[3])>.1?'z':'x'),p=coords(a),dir=a[6]||Math.sign(p[axisNumber(axis)]||1);return {axis,dir,p};}
function parentAddress(a){const {axis,dir,p}=alignment(a);p[axisNumber(axis)]-=dir;return addr(p);}
function district(n){
 const [axis,dir,start]=rays[n],d=axisNumber(axis),hub=[0,0,0];hub[d]=dir*(start+2);
 const trunk=['truss','power','verticalHub',axis==='z'&&dir<0?'thermal':'solar','fuel','storage'];
 if((layoutProfile==='wide'&&axis==='x')||(layoutProfile==='portrait'&&axis==='y'))trunk.push('hab','dock');
 if((layoutProfile==='wide'&&axis==='y')||(layoutProfile==='portrait'&&axis==='x'))trunk.pop();
 const out=[];
 for(let j=0;j<trunk.length;j++){let p=[0,0,0];p[d]=dir*(start+j);out.push(candidate(trunk[j],p,axis,dir));}
 const others=axes.filter(a=>a!==axis),arms=['hab','thermal','medical','workshop'];let k=0;
 for(const other of others)for(const sign of [-1,1]){
   if(axis==='z'&&dir<0&&other==='x'&&sign===1){k++;continue;}
   let p=hub.slice();p[axisNumber(other)]+=sign;out.push(candidate(arms[k++],p,other,sign));
   if((other===others[0]&&sign===-1)||(other===others[1]&&sign===1)){let q=p.slice();q[axisNumber(other)]+=sign;out.push(candidate(sign<0?'greenhouse':'shipyard',q,other,sign));}
 }
 return out.map((a,rank)=>({a,rank}));
}
const MAX_MODULE_ID=initial.length+rays.reduce((n,_,i)=>n+district(i).length,0);
const loadBy={core:1,verticalHub:1,storage:.4,power:.6,solar:.25,hab:1.3,lab:2.0,observation:.6,comms:.8,dock:.5,truss:.08,thermal:.4,greenhouse:1.7,fuel:.35,workshop:2.2,medical:1.2,shipyard:3.5};
const plans=[core],ledger=[{generation:4,load:1,buffer:6,fuel:10,capacity:12,depots:0,solar:0,cargoDelivered:0}],occupied=new Map([['0,0,0',0]]);
let pending=initial.map((a,j)=>({a,rank:j})),blockNo=0;
const rawBounds={};
function orientation(m){return m.axis&&m.direction<0?'-'+m.axis:m.axis||'x';}
function orientedRaw(m,v=0,level=1){return OrbitModels.makeOriented(m.type,v,level,orientation(m));}
function boundsFor(m){const key=m.type+':'+(m.id%2)+':'+orientation(m);let b=rawBounds[key];if(!b){const d=orientedRaw(m,m.id,3),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<d.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],d[i+j]);hi[j]=Math.max(hi[j],d[i+j]);}b=rawBounds[key]={lo,hi};}const p=[m.x,m.y,m.z];return {lo:b.lo.map((v,i)=>v+p[i]),hi:b.hi.map((v,i)=>v+p[i])};}
core.worldBounds=boundsFor(core);
function deliveredService(stage){const st=OrbitService.state(stage,1);if(st.cycle<0)return {fuel:0,cargo:0};const f=Math.floor((st.cycle+1)/2),c=Math.floor(st.cycle/2),used=1-st.remaining;return {fuel:(f+(st.type==='fuel'?used:0))*12,cargo:(c+(st.type==='storage'?used:0))*16};}
function plan(i){
 i=Math.min(MAX_MODULE_ID,Math.max(0,i));
 while(plans.length<=i){
  if(!pending.length){if(blockNo>=rays.length)throw Error('Construction cap reached');pending=district(blockNo++);}
  const prev=ledger[ledger.length-1],ready=pending.filter(p=>occupied.has(parentAddress(p.a)));
  if(!ready.length)throw Error('No connected construction port available');
  const delivered=deliveredService(plans.length),before=deliveredService(plans.length-1),refuel=prev.depots*.45+Math.max(0,delivered.fuel-before.fuel),upkeep=.005*plans.length+1.25,available=Math.min(prev.capacity,prev.fuel+refuel);
  const lowFuel=available-upkeep<Math.max(5,prev.capacity*.16),lowEnergy=prev.generation<prev.load*1.20+2;
  const candidates=ready.map(p=>{const type=p.a[0],newGen=prev.generation+(type==='solar'?22:0),newLoad=prev.load+(loadBy[type]||1);
   const affordable=newGen>=newLoad&&((available-upkeep>=0)||type==='fuel');
   const priority=(lowFuel&&type==='fuel'?-1000:0)+(lowEnergy&&type==='solar'?-900:0)+(lowEnergy&&type==='power'?-40:0)+p.rank;
   return {p,affordable,priority};}).filter(x=>x.affordable).sort((a,b)=>a.priority-b.priority);
  if(!candidates.length)throw Error('Construction awaits power or fuel resupply at stage '+plans.length);
  const chosen=candidates[0].p,a=chosen.a,j=plans.length,type=a[0],{axis,dir,p}=alignment(a),parent=occupied.get(parentAddress(a)),m={type,x:p[0]*S,y:p[1]*S,z:p[2]*S,rot:a[3],axis,direction:dir,parent,id:j};m.worldBounds=boundsFor(m);
  const capacity=prev.capacity+(type==='fuel'?30:0),fuel=Math.min(capacity,Math.max(0,available-upkeep)+(type==='fuel'?28:0));
  ledger.push({generation:prev.generation+(type==='solar'?22:0),load:prev.load+(loadBy[type]||1),buffer:prev.buffer+(type==='power'?12:0),fuel,capacity,depots:prev.depots+(type==='fuel'?1:0),solar:prev.solar+(type==='solar'?1:0),cargoDelivered:delivered.cargo});
  plans.push(m);occupied.set(addr(p),j);pending=pending.filter(p=>p!==chosen);
 }return plans[i];
}
const batch=OrbitBatch.make(plan,{startAfter:13,maxGroup:3,maxModuleId:MAX_MODULE_ID});
const events=OrbitEvents.make();
let renderer='WebGL', engine; const bg=new OrbitBackground($('#space'));
try{engine=new OrbitEngine($('#station'));}catch(e){let old=$('#station'), fresh=old.cloneNode(false);old.replaceWith(fresh);engine=new OrbitCpuEngine(fresh);renderer='CPU';}
let renderRate=renderer==='CPU'?30:60;let bgLast=-Infinity;let requestedFps=demo?60:30;window.wallpaperPropertyListener=window.wallpaperPropertyListener||{};window.wallpaperPropertyListener.applyGeneralProperties=p=>{if(p.fps)requestedFps=Math.max(1,Math.min(144,Number(p.fps)||30));};
const cache={};
function meshRaw(key,raw){if(cache[key])return cache[key];const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let j=0;j<raw.length;j+=9)for(let d=0;d<3;d++){lo[d]=Math.min(lo[d],raw[j+d]);hi[d]=Math.max(hi[d],raw[j+d]);}const m=engine.mesh(raw);m.bounds=[lo,hi];return cache[key]=m;}
function mesh(type,v=0,level=1,axis='x'){const k=type+':'+(v%2)+':'+level+':'+axis;return cache[k]||meshRaw(k,OrbitModels.makeOriented(type,v,level,axis));}
function lodMesh(type,v,level){
 const key=type+':'+(v%2)+':lod:'+level;if(cache[key])return cache[key];
 const full=mesh(type,v,level),[lo,hi]=full.bounds,buf=[];
 const col=type==='solar'?[.25,.39,.64]:type==='power'?[.77,.78,.80]:type==='fuel'?[.82,.84,.88]:[.86,.87,.89];
 function cube(a,b,color){const x=[a[0],b[0]],y=[a[1],b[1]],z=[a[2],b[2]],v=[[x[0],y[0],z[0]],[x[1],y[0],z[0]],[x[1],y[1],z[0]],[x[0],y[1],z[0]],[x[0],y[0],z[1]],[x[1],y[0],z[1]],[x[1],y[1],z[1]],[x[0],y[1],z[1]]];for(const [ids,n] of [[[0,3,2,1],[0,0,-1]],[[4,5,6,7],[0,0,1]],[[0,4,7,3],[-1,0,0]],[[1,2,6,5],[1,0,0]],[[0,1,5,4],[0,-1,0]],[[3,7,6,2],[0,1,0]]])for(const t of [ids[0],ids[1],ids[2],ids[0],ids[2],ids[3]])buf.push(...v[t],...n,...color);}
 if(type==='solar'){cube([-1.6,-.46,-.46],[1.6,.55,.46],[.82,.83,.85]);for(const sign of [-1,1])cube([-Math.min(1.55,.89+.32*(level-1)),-.11,sign<0?lo[2]:.65],[Math.min(1.55,.89+.32*(level-1)),.15,sign<0?-.65:hi[2]],col);}
 else{cube(lo,hi,col);cube([lo[0],lo[1],lo[2]],[Math.min(lo[0]+.18,hi[0]),hi[1],hi[2]],[.23,.25,.28]);}
 return meshRaw(key,new Float32Array(buf));
}
function addOn(type,v,from,to,axis='x'){const k=type+':'+(v%2)+':addon:'+from+':'+to+':'+axis;if(k in cache)return cache[k];const a=OrbitModels.makeOriented(type,v,from,axis),b=OrbitModels.makeOriented(type,v,to,axis);if(b.length<=a.length||!a.every((x,i)=>x===b[i]))return cache[k]=null;return meshRaw(k,b.slice(a.length));}
function item(m,pos,scale,rot,level=1,lod=false){const a=m.axis?orientation(m):'x';return {mesh:mesh(m.type,m.id,level,a),pos:pos||[m.x,m.y||0,m.z],scale:scale||[1,1,1],rotationY:rot===undefined?(m.axis?0:m.rot||0):rot};}
let front2=0,front3=0,upgradeTimelineEnd=Infinity;const level2=[],level3=[],upgradeEvents=[null],bonuses=[{generation:0,load:0,buffer:0,fuelCapacity:0,output:0,kits:0}];
function ensureUpgrades(tick){
 if(tick>=upgradeTimelineEnd)return;
 while(upgradeEvents.length<=tick){
  const k=upgradeEvents.length,installed=batch.completedAt(events.at(k/2).buildCycle),base=ledger[installed]||(plan(installed),ledger[installed]),prev=bonuses[k-1],availableKits=Math.floor(deliveredService(k/2).cargo+1e-6)-prev.kits;
  const preferred=k%2?2:3,margin=base.generation+prev.generation-base.load-prev.load;while(level2[front2]!==undefined)front2++;while(level3[front3]!==undefined)front3++;
  let best=null;
  for(const wanted of (availableKits>0?[preferred,preferred===2?3:2]:[])){
   const maxId=installed-(wanted===2?2:5);
   const front=wanted===2?front2:front3;
   for(let id=front;id<=Math.min(maxId,front+96);id++){
    if(wanted===2?level2[id]!==undefined:level2[id]===undefined||level3[id]!==undefined||k-level2[id]<4)continue;
    const type=plan(id).type,gen=type==='solar'?5.5:0,draw=(loadBy[type]||1)*.035;
    if(margin+gen-draw<.65||base.fuel<5.2)continue;
    const priority=(margin<5&&type==='solar'?-1000:0)+(base.fuel<9&&type==='fuel'?-1000:0)+id;
    if(!best||priority<best.priority)best={id,type,from:wanted-1,to:wanted,gen,draw,priority,tick:k};if(margin>=5&&base.fuel>=9)break;
   }
   if(best)break;
  }
  if(best){if(best.to===2)level2[best.id]=k;else level3[best.id]=k;}
  upgradeEvents.push(best);
  bonuses.push(best?{generation:prev.generation+best.gen,load:prev.load+best.draw,buffer:prev.buffer+(best.type==='power'?6:0),fuelCapacity:prev.fuelCapacity+(best.type==='fuel'?10:0),output:prev.output+.35,kits:prev.kits+1}:prev);
  while(level3[front3]!==undefined)front3++;if(installed>=MAX_MODULE_ID&&front3>MAX_MODULE_ID){upgradeTimelineEnd=k;break;}
 }
}
function levelAt(id,tick){return level3[id]!==undefined&&level3[id]<=tick?3:level2[id]!==undefined&&level2[id]<=tick?2:1;}
function upgradeAt(elapsed,step){const interval=step/2,tick=Math.floor(elapsed/interval),duration=demo?2.6:5.2;ensureUpgrades(tick);const p=clamp((elapsed-tick*interval)/duration),active=upgradeEvents[tick],done=p>=1?tick:Math.max(0,tick-1);return {tick,completed:Math.min(done,upgradeEvents.length-1),progress:p,event:active&&p<1?active:null};}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
// Dimensionless trapezoid profile: thrust, coast, reverse thrust, slow capture.
const FLIGHT={start:.03,accel:.22,coast:.20,brake:.28,capture:.12,finalSpeed:.06};
function flightState(phase){
 const f=FLIGHT,t=Math.max(0,phase-f.start),a=f.accel,c=f.coast,b=f.brake,k=f.capture,v=f.finalSpeed;
 const total=.5*a+c+.5*(1+v)*b+v*k;
 let travel=0,speed=0,thrust=0,stage='wait';
 if(phase<f.start){}else if(t<a){travel=.5*t*t/a;speed=t/a;thrust=1;stage='accelerate';}
 else if(t<a+c){travel=.5*a+t-a;speed=1;stage='coast';}
 else if(t<a+c+b){let u=t-a-c;travel=.5*a+c+u-.5*(1-v)*u*u/b;speed=1-(1-v)*u/b;thrust=-1;stage='brake';}
 else if(t<a+c+b+k){travel=.5*a+c+.5*(1+v)*b+v*(t-a-c-b);speed=v;stage='capture';}
 else {travel=total;speed=0;stage='locked';}
 return {progress:clamp(travel/total),speed:speed/total,thrust,stage};
}
function directionOf(m){let v=[0,0,0];v[axisNumber(m.axis||'x')]=m.direction||1;return v;}
function approach(i,phase,distance){const m=plan(i),dir=directionOf(m);if(distance===undefined)distance=entryFor(m,forecastScale(i,typeof window.innerWidth==='number'&&window.innerHeight>0?window.innerWidth/window.innerHeight:16/9),typeof window.innerWidth==='number'&&window.innerHeight>0?window.innerWidth/window.innerHeight:16/9);const gap=distance*(1-flightState(phase).progress);return [m.x+dir[0]*gap,m.y+dir[1]*gap,m.z+dir[2]*gap];}
const elevation=38*Math.PI/180,az=.14,azNorm=Math.hypot(az,1),eyeHeight=azNorm*Math.tan(elevation);
let camera={target:[0,0,0],eye:[az,eyeHeight,1],halfHeight:23.2,xOffset:0}, nowStats={};
function calcTime(t){const dt=Math.max(0,(t-lastFrame)/1000);lastFrame=t;if(demo){if(!paused)demoElapsed+=dt*speed;return demoElapsed;}return save.elapsed();}
const fixedRight=[1/azNorm,0,-az/azNorm],fixedUp=[-az/azNorm*Math.sin(elevation),Math.cos(elevation),-1/azNorm*Math.sin(elevation)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function projectBounds(a){const [lo,hi]=a.mesh.bounds,sc=typeof a.scale==='number'?[a.scale,a.scale,a.scale]:(a.scale||[1,1,1]),c=Math.cos(a.rotationY||0),s=Math.sin(a.rotationY||0);let r=0,u=0;
 for(let ix=0;ix<2;ix++)for(let iy=0;iy<2;iy++)for(let iz=0;iz<2;iz++){let x=(ix?hi:lo)[0]*sc[0],y=(iy?hi:lo)[1]*sc[1],z=(iz?hi:lo)[2]*sc[2];let p=[a.pos[0]+x*c+z*s,a.pos[1]+y,a.pos[2]-x*s+z*c];r=Math.max(r,Math.abs(dot(p,fixedRight)));u=Math.max(u,Math.abs(dot(p,fixedUp)));}return[r,u];}
const forecast=[[0,0]];
function forecastScale(stage,aspect){const end=Math.min(MAX_MODULE_ID,stage+6);while(forecast.length<=end+1){const index=forecast.length-1,m=plan(index),b0=projectBounds(item(m,undefined,undefined,undefined,3));const prev=forecast[forecast.length-1];forecast.push([Math.max(prev[0],b0[0]+.3),Math.max(prev[1],b0[1]+.3)]);}
 const b=forecast[end+1];return Math.max(23.2,b[0]/(aspect*.42),b[1]/.42);}
function entryDistance(i,aspect){return entryFor(plan(i),forecastScale(i,aspect),aspect);}
function entryFor(m,hh,aspect,vector){const hw=hh*aspect,dir=vector||directionOf(m),center=[m.x,m.y||0,m.z],ext=projectBounds(item(m,[0,0,0]));
 const dr=dot(dir,fixedRight),du=dot(dir,fixedUp),cr=dot(center,fixedRight),cu=dot(center,fixedUp);
 const dR=Math.abs(dr)<1e-8?Infinity:(hw+ext[0]+1.2-Math.sign(dr)*cr)/Math.abs(dr),dU=Math.abs(du)<1e-8?Infinity:(hh+ext[1]+1.2-Math.sign(du)*cu)/Math.abs(du);
 return Math.max(4.6,Math.min(dR,dU));
}
function appendJets(arr,position,dir,thrust,elapsed,gap){
 if(!thrust)return;
 const v=dir.map(x=>x*thrust),ax=v.findIndex(x=>Math.abs(x)>.5),axis=(v[ax]<0?'-':'')+axes[ax],other=[0,1,2].filter(i=>i!==ax);
 const pulse=.75+.25*Math.pow(Math.max(0,Math.sin(elapsed*(demo?19:9.5))),2),length=thrust>0?1.4*pulse:Math.min(1.55*pulse,Math.max(0,(gap+.05)/.58*.85));
 if(length<=.08)return;
 for(const u of [-1,1])for(const w of [-1,1]){let p=position.map((x,i)=>x+v[i]*1.515);p[other[0]]+=u*.35;p[other[1]]+=w*.35;const sc=[.85,.85,.85];sc[ax]=length;arr.push({mesh:mesh('jet',thrust<0?1:0,1,axis),pos:p,rotationY:0,scale:sc});}
}
function orientedEffect(raw,axis){
 const out=new Float32Array(raw.length),map=(x,y,z)=>axis==='x'?[x,y,z]:axis==='-x'?[-x,y,-z]:axis==='z'?[-z,y,x]:axis==='-z'?[z,y,-x]:axis==='y'?[-y,x,z]:[y,-x,z];
 for(let i=0;i<raw.length;i+=9){out.set(map(raw[i],raw[i+1],raw[i+2]),i);out.set(map(raw[i+3],raw[i+4],raw[i+5]),i+3);out.set(raw.subarray(i+6,i+9),i+6);}
 return out;
}
function vectorItem(angle,axis,plume){const q=Math.round(angle*180/Math.PI),key='vector:'+axis+':'+q+':'+plume;if(cache[key])return cache[key];const raw=plume?OrbitVector.plume(q*Math.PI/180):OrbitVector.make(q*Math.PI/180);return meshRaw(key,orientedEffect(raw,axis));}
function appendVector(arr,pos,dir,phase){
 const ax=dir.findIndex(x=>Math.abs(x)>.5),axis=(dir[ax]<0?'-':'')+axes[ax],other=[0,1,2].filter(i=>i!==ax),angle=.42*Math.sin(phase*15)*Math.max(0,1-phase/.75);
 for(let side of [-1,1]){const p=pos.map((x,i)=>x+dir[i]*1.28);p[other[0]]+=side*.53;p[other[1]]+=.2;
  arr.push({mesh:vectorItem(angle*side,axis,false),pos:p,rotationY:0,scale:[1.45,1.45,1.45]});
  if(phase>.04&&phase<.55)arr.push({mesh:vectorItem(angle*side,axis,true),pos:p,rotationY:0,scale:[1.45,1.45,1.45]});
 }
}
function blanketItems(done,removedId,upgradeTick){
 const eligible=new Set(['hab','storage','lab','medical','greenhouse','workshop']),all=[],lookup=new Map(),used=new Set();
 for(let i=0;i<=done;i++){const m=plan(i);if(i!==removedId)lookup.set([m.x,m.y,m.z].join(','),m);all.push(m);}
 const out=[];for(const m of all){if(m.id===removedId||used.has(m.id)||!eligible.has(m.type)||levelAt(m.id,upgradeTick)<2)continue;
  if(lookup.has([m.x,m.y+S,m.z].join(',')))continue;
  for(const d of [[1,0,0],[0,0,1]]){const n=lookup.get([m.x+d[0]*S,m.y,m.z+d[2]*S].join(','));if(!n||used.has(n.id)||!eligible.has(n.type)||levelAt(n.id,upgradeTick)<2||lookup.has([n.x,n.y+S,n.z].join(',')))continue;
   const a=mesh(m.type,m.id,levelAt(m.id,upgradeTick),orientation(m)).bounds,b=mesh(n.type,n.id,levelAt(n.id,upgradeTick),orientation(n)).bounds;
   const y1=m.y+a[1][1],y2=n.y+b[1][1];if(Math.abs(y1-y2)>.38)continue;
   const width=Math.min(d[0]?a[1][2]-a[0][2]:a[1][0]-a[0][0],d[0]?b[1][2]-b[0][2]:b[1][0]-b[0][0],1.8)*.82, key='blanket:'+width.toFixed(2);
   const cm=cache[key]||meshRaw(key,OrbitBlanket.make(5.5,width,0));out.push({mesh:cm,pos:[(m.x+n.x)*.5,Math.max(y1,y2)+.015,(m.z+n.z)*.5],rotationY:d[0]?0:Math.PI/2,scale:[1,1,1]});used.add(m.id);used.add(n.id);break;
  }
 }return out;
}
function modulePos(m){return[m.x,m.y||0,m.z];}
function translated(p,v,g){return p.map((x,i)=>x+v[i]*g);}
function robotItem(m,p,scale=.55,mountY,rot=0){const pose=Math.round(clamp(p)*48)/48,key='robot:'+pose,rm=cache[key]||meshRaw(key,OrbitRobot.pose(pose));const y=mountY??(m.worldBounds?m.worldBounds.hi[1]:(m.y||0)+.6);return {mesh:rm,pos:[m.x+.25,y,m.z+.1],rotationY:rot,scale:[scale,scale,scale]};}
function safeLeaf(done,seed){const parents=new Set();for(let i=1;i<=done;i++)parents.add(plan(i).parent);const candidates=[];
 for(let i=1;i<=done;i++){const m=plan(i);if(parents.has(i)||m.type==='verticalHub')continue;const b=m.worldBounds,v=directionOf(m),axis=axisNumber(m.axis),corr={lo:[...b.lo],hi:[...b.hi]};if(v[axis]>0)corr.hi[axis]=Infinity;else corr.lo[axis]=-Infinity;
  let hit=false;for(let j=0;j<=done;j++){if(j===i)continue;const q=plan(j).worldBounds;if(corr.lo.every((x,k)=>Math.min(corr.hi[k],q.hi[k])-Math.max(x,q.lo[k])>1e-5)){hit=true;break;}}
  if(!hit)candidates.push(m);
 }return candidates.length?candidates[seed%candidates.length]:null;}
function cargoMesh(type,remaining){const n=Math.max(0,Math.min(6,Math.ceil(remaining*6-1e-6))),k='cargo:'+type+':'+n;return cache[k]||meshRaw(k,OrbitCargo.make(type,n/6));}
function debrisMesh(){if(cache.debris)return cache.debris;const v=[[0,.19,0],[.20,0,0],[0,0,.18],[-.17,0,0],[0,0,-.14],[0,-.12,0]],a=[];for(const f of [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]]){const p=v[f[0]],q=v[f[1]],r=v[f[2]],u=q.map((t,j)=>t-p[j]),w=r.map((t,j)=>t-p[j]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1;for(const i of f)a.push(...v[i],...n.map(x=>x/l),.56,.52,.49);}return meshRaw('debris',new Float32Array(a));}
function sim(t,force=false){
 const elapsed=calcTime(t),step=demo?stepDemo:stepReal,timeCycle=elapsed/step,event=events.at(timeCycle),buildCycle=event.buildCycle,done=batch.completedAt(buildCycle),groups=event.active?[]:batch.groupsAt(buildCycle),phase=event.active?0:event.buildProgress,active=groups.length>0,flight=flightState(phase),docked=active&&flight.stage==='locked',nextDone=groups.length?groups.at(-1).endId:done,next=active?plan(done+1):plan(done);
 const aspect=typeof window.innerWidth==='number'&&window.innerHeight>0?window.innerWidth/window.innerHeight:16/9;
 const z0=forecastScale(done,aspect),z1=forecastScale(nextDone,aspect),halfH=z0+(z1-z0)*smooth(phase),halfW=halfH*aspect;
 camera.target=[0,0,0];camera.eye=[az,eyeHeight,1];camera.xOffset=0;camera.halfHeight=halfH;
 const arr=[],upgrade=upgradeAt(elapsed,step),incident=event.active?safeLeaf(done,event.targetSeed):null,removed=incident&&event.kind==='impact'&&(event.phase==='depart'||event.phase==='replace');
 for(let i=0;i<=done;i++){if(removed&&i===incident.id)continue;const m=plan(i),placed=item(m,undefined,undefined,undefined,levelAt(i,upgrade.completed));placed.static=true;arr.push(placed);}
 const installedItems=arr.slice();arr.push(...blanketItems(done,removed?incident.id:-1,upgrade.completed));
 const service=OrbitService.state(elapsed,step);
 if(service.active){
   const sm={type:service.type,id:700000+service.cycle,x:service.x,y:0,z:service.z,rot:service.rot,axis:'z',direction:-1},dir=[0,0,-1],distance=entryFor(sm,Math.max(z0,z1),aspect,dir);
   const progress=service.stage==='arrival'?1-flightState(service.progress).progress:service.stage==='departure'?smooth(service.progress):0,sp=translated(modulePos(sm),dir,distance*progress);
   const k=service.type==='fuel'?service.remaining:service.remaining,cm=cargoMesh(service.type,k);
   arr.push({mesh:cm,pos:sp,rotationY:Math.PI/2,scale:[1,1,1]});
   const gap=distance*progress;
   if(service.stage==='arrival'){const fs=flightState(service.progress);appendJets(arr,sp,dir,fs.thrust,elapsed,gap);}
   if(service.stage==='departure'&&gap>1&&service.progress<.7)appendJets(arr,sp,dir,1,elapsed,gap);
   if(service.stage==='attached')arr.push(robotItem(sm,service.progress,.58,.58,-Math.PI/2));
 }
 if(upgrade.event&&!event.active){
   const u=upgrade.event,m=plan(u.id),delta=addOn(m.type,m.id,u.from,u.to,orientation(m));
   const growth=smooth((upgrade.progress-.28)/.54);
   if(delta&&growth>.02)arr.push({mesh:delta,pos:modulePos(m),rotationY:0,scale:[growth,growth,growth]});
   const above=Array.from({length:done+1},(_,i)=>plan(i)).some(q=>q.x===m.x&&q.z===m.z&&Math.abs(q.y-m.y-S)<1e-6);
   if(!above)arr.push(robotItem(m,upgrade.progress,.55));
 }
 for(const g of groups){
   if(!g.safe)continue;const members=g.modules,dir=g.vector,distance=Math.max(...members.map(m=>entryFor(m,Math.max(z0,z1),aspect,dir)))+S*members.length*.45,gap=distance*(1-flight.progress);
   const correction=groups.length===1&&gap>8*S&&phase<.43?.095*(1-smooth((phase-.10)/.33)):0;
   const centre=members.reduce((a,m)=>a.map((v,i)=>v+modulePos(m)[i]/members.length),[0,0,0]);
   for(const m of members){let sc=[1,1,1];if(m.type==='solar'&&phase<.85){const wing=m.axis==='z'?0:2;sc[wing]=.30+.70*smooth((phase-.76)/.09);}let p=modulePos(m);if(correction){const dx=p[0]-centre[0],dz=p[2]-centre[2],c=Math.cos(correction),s=Math.sin(correction);p=[centre[0]+dx*c+dz*s,p[1],centre[2]-dx*s+dz*c];}arr.push(item(m,translated(p,dir,gap),sc,correction));}
   if(!docked&&phase<.76){const outer=members.slice().sort((a,b)=>dot(modulePos(a),dir)-dot(modulePos(b),dir)).at(-1);appendVector(arr,translated(modulePos(outer),dir,gap),dir,phase);}
   if(!docked&&flight.thrust!==0){let ordered=members.slice().sort((a,b)=>dot(modulePos(a),dir)-dot(modulePos(b),dir));let nozzle=flight.thrust>0?ordered.at(-1):ordered[0];appendJets(arr,translated(modulePos(nozzle),dir,gap),dir,flight.thrust,elapsed,gap);}
 }
 if(incident){
  const m=incident,dir=directionOf(m),p=event.phaseProgress,base=modulePos(m),dist=entryFor(m,z0,aspect,dir);
  if(event.kind==='fault'||event.phase==='damage'){arr.push(robotItem(m,p,.62));
    if(event.kind==='impact'&&p<.55){const rock=translated(base,dir,(1-smooth(p/.55))*dist*.28);rock[1]+=1.1;arr.push({mesh:debrisMesh(),pos:rock,rotationY:elapsed*.5,scale:[1.1,1.1,1.1]});}}
  else if(event.phase==='depart'){const g=dist*smooth(p),pos=translated(base,dir,g);arr.push(item(m,pos,undefined,undefined,levelAt(m.id,upgrade.completed)));if(g>1.2&&p<.7)appendJets(arr,pos,dir,1,elapsed,g);}
  else if(event.phase==='replace'){const f=flightState(p),g=dist*(1-f.progress),pos=translated(base,dir,g);arr.push(item(m,pos,undefined,undefined,levelAt(m.id,upgrade.completed)));appendJets(arr,pos,dir,f.thrust,elapsed,g);}
 }
 let maxR=0,maxU=0;for(const a of installedItems){const b=projectBounds(a);maxR=Math.max(maxR,b[0]);maxU=Math.max(maxU,b[1]);}const frameBounds={x:maxR/halfW,y:maxU/halfH};
 const visualTime=elapsed*(demo?1:.5);camera.eclipse=typeof OrbitBackground.eclipseAt==='function'?OrbitBackground.eclipseAt(visualTime):0;
 if(elapsed<bgLast||elapsed-bgLast>1/18||force){bg.render(visualTime);bgLast=elapsed;}
 engine.render(arr,camera);
 const current=next.type,resource={...ledger[done],upgrades:{...bonuses[upgrade.completed]}};
 nowStats={layoutProfile,cap:MAX_MODULE_ID+1,buildCycle,groups:groups.map(g=>({ids:g.ids,axis:g.axis,direction:g.direction,safe:g.safe})),event,incident:incident?.id??null,frameBounds,resource,upgrade,service,flight,done,installed:done+1+(docked?groups.reduce((n,g)=>n+g.size,0):0),current,phase,elapsed,next,visible:arr.length,active};
 if(save&&(Math.floor(elapsed/5)!==savedTick||force)){savedTick=Math.floor(elapsed/5);save.checkpoint(elapsed,{layoutProfile,buildStage:done,buildCycle,upgradeTick:upgrade.tick,serviceCycle:service.cycle,eventStart:event.start});}
 if(t-uiLast>150||stageLast!==done||force){uiLast=t;stageLast=done;
  $('#moduleCount').textContent=String(nowStats.installed).padStart(2,'0');$('#moduleName').textContent=TYPES[current]||current;$('#moduleDot').style.background=cols[current]||'#7ae';$('#progress').style.width=(phase*100).toFixed(1)+'%';
  $('#status').textContent=event.active?'异常事件 · 检修':done>=MAX_MODULE_ID?'规模上限 · 持续维护':flight.stage==='brake'?'反推制动':'自主建造';
  $('#clock').textContent=demo?'加速演示':'长期运行';$('#mode').textContent=(demo?'DEMO / ':'ORBITAL / ')+renderer+' 3D';$('#typeList').textContent='';
 }
}
function frame(t){const interval=1000/Math.min(renderRate,requestedFps),lag=t-lastRender;if(lag>=interval-1.5){lastRender=t-(Math.max(0,lag)%interval);try{sim(t)}catch(e){$('#error').hidden=false;$('#error').textContent='渲染异常：'+e.message;window.orbitError=String(e);return;}}requestAnimationFrame(frame);}
function seek(n){if(!demo)return;demoElapsed=Math.max(0,n*stepDemo);stageLast=-1;sim(performance.now(),true);}
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'继续':'暂停';};
$('#next').onclick=()=>seek(Math.floor(demoElapsed/stepDemo)+1);$('#prev').onclick=()=>seek(Math.floor(demoElapsed/stepDemo)-1);
$('#restart').onclick=()=>seek(0);$('#speed').onclick=()=>{speed=speed===1?2:speed===2?4:1;$('#speed').textContent=speed+'×';};
$('#fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{});
addEventListener('keydown',e=>{if(e.code==='Space'&&demo){e.preventDefault();$('#pause').click()}if(e.key==='ArrowRight'&&demo)$('#next').click();if(e.key==='ArrowLeft'&&demo)$('#prev').click();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)lastFrame=performance.now();});
window.orbitDebug={get stats(){return nowStats},plan,approach,seek,mode:demo?'demo':'real',get camera(){return camera}, get storageOK(){return save?save.storageOK:true},save,renderer,forecastScale,entryDistance,flightState,batch,events,MAX_MODULE_ID,layoutProfile,resourceAt:i=>{plan(i);return {...ledger[i]}},upgradeAt,levelAt,upgradeEventAt:k=>{ensureUpgrades(k);return upgradeEvents[k]},upgradeBalanceAt:k=>{ensureUpgrades(k);return {...bonuses[Math.min(k,bonuses.length-1)]}}};
sim(performance.now(),true);requestAnimationFrame(frame);
})();
