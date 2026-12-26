(async() => {
'use strict';
const TYPES = {core:'核心舱',verticalHub:'六向核心舱',storage:'储存舱',power:'动力部',solar:'太阳能翼',hab:'居住舱',lab:'实验舱',observation:'观测舱',comms:'通信阵列',dock:'对接港',truss:'连接桁架',thermal:'热控散热',greenhouse:'生命保障温室',fuel:'燃料补给',workshop:'维修制造',medical:'医疗舱',shipyard:'在轨建造港'};
const cols={core:'#91e5e2',storage:'#eec19a',power:'#f7a86d',solar:'#81b9f9',hab:'#cae5e0',lab:'#b9c8f5',observation:'#6ac7e7',comms:'#d8b6ec',dock:'#e4dccc',truss:'#b4c3d6'};
const $=s=>document.querySelector(s);
const cfg=new URLSearchParams(location.search), demoDefault=window.ORBIT_DEMO_DEFAULT!==false, demo=cfg.has('demo')?cfg.get('demo')!=='0':demoDefault;
document.body.classList.toggle('demo',demo);
let queuedGeneral=null,queuedProperties={},queuedLively=[],hostPaused=false,renderSuspended=false,rafId=0;
window.wallpaperPropertyListener=window.wallpaperPropertyListener||{};window.wallpaperPropertyListener.applyGeneralProperties=p=>{queuedGeneral=p;};window.wallpaperPropertyListener.applyUserProperties=p=>{Object.assign(queuedProperties,p);};window.wallpaperPropertyListener.setPaused=p=>{hostPaused=p===true;};window.livelyPropertyListener=(n,v)=>{queuedLively.push([n,v]);};
const stepReal=20,stepDemo=10,save=demo?null:OrbitSave.open({legacyKey:'orbital-workshop-epoch-pixel-v2',speedLegacy:1800,step:stepReal,controlled:cfg.get('bridge')==='1'});
if(save?.ready)await save.ready;
let savedTick=-1;
let paused=false, speed=1, demoElapsed=0, lastFrame=performance.now(), stageLast=-1, uiLast=0, lastRender=0;
const S=3.2, core={type:'verticalHub',x:0,y:0,z:0,rot:0,axis:'x',direction:1,parent:null,id:0};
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
const bridgeEnabled=cfg.get('bridge')==='1';
const bridge=typeof OrbitBridge!=='undefined'?OrbitBridge.open({enabled:bridgeEnabled,save,step:demo?stepDemo:stepReal,elapsed:()=>demo?demoElapsed:save.elapsed(),onCommand:c=>{if(demo){paused=c.paused;speed=c.speed;}}}):null;
const events=bridge?bridge.events:OrbitEvents.make();
let renderer='WebGL', engine; const bg=new OrbitBackground($('#space'));
try{engine=new OrbitEngine($('#station'));}catch(e){let old=$('#station'), fresh=old.cloneNode(false);old.replaceWith(fresh);engine=new OrbitCpuEngine(fresh);renderer='CPU';}
let renderRate=renderer==='CPU'?30:60;let bridgeNotice={done:-1,event:null,upgrade:-1};let bgLast=-Infinity;let requestedFps=demo?60:30;window.wallpaperPropertyListener=window.wallpaperPropertyListener||{};window.wallpaperPropertyListener.applyGeneralProperties=p=>{OrbitPixel.setHosted(true);bgLast=-Infinity;if(p.fps)requestedFps=Math.max(1,Math.min(144,Number(p.fps)||30));};window.wallpaperPropertyListener.applyUserProperties=p=>{OrbitPixel.setHosted(true);bgLast=-Infinity;if(p.orbitpetbridge&&bridge)bridge.setEnabled(p.orbitpetbridge.value===true);};window.livelyPropertyListener=(name,value)=>{if(name==='orbitpetbridge'&&bridge)bridge.setEnabled(value===true);};window.wallpaperPropertyListener.setPaused=p=>{hostPaused=p===true;reconcileRendering();};if(queuedGeneral)window.wallpaperPropertyListener.applyGeneralProperties(queuedGeneral);if(Object.keys(queuedProperties).length)window.wallpaperPropertyListener.applyUserProperties(queuedProperties);for(const [n,v] of queuedLively)window.livelyPropertyListener(n,v);
const cache={},coverInstaller=OrbitCoverInstall.create();
if(renderer==='WebGL'&&typeof $('#station').addEventListener==='function')$('#station').addEventListener('webglcontextlost',e=>{e.preventDefault();const old=$('#station'),fresh=old.cloneNode(false);old.replaceWith(fresh);engine=new OrbitCpuEngine(fresh);renderer='CPU';renderRate=30;for(const k of Object.keys(cache))delete cache[k];lastRender=0;});
function meshRaw(key,raw){if(cache[key])return cache[key];const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let j=0;j<raw.length;j+=9)for(let d=0;d<3;d++){lo[d]=Math.min(lo[d],raw[j+d]);hi[d]=Math.max(hi[d],raw[j+d]);}const m=engine.mesh(raw);m.bounds=[lo,hi];return cache[key]=m;}
function joinRaw(parts){const a=new Float32Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){a.set(p,at);at+=p.length;}return a;}
function idleEight(axis){return Array.from({length:8},(_,i)=>OrbitVectorEight.make(i,0,0,axis));}
function mesh(type,v=0,level=1,axis='x'){const k=type+':'+(v%2)+':'+level+':'+axis;return cache[k]||meshRaw(k,OrbitModels.makeOriented(type,v,level,axis));}
function flightBody(m,level=1){const axis=orientation(m),k='eight:body:'+m.type+':'+(m.id%2)+':'+level+':'+axis;if(cache[k])return cache[k];return meshRaw(k,OrbitVectorEight.stripFixedRCS(OrbitModels.makeOriented(m.type,m.id,level,axis),m.type,m.id));}
function appendEight(arr,pos,axis,mode,direction,throttle,obstacles,rotation=null){const moving=rotation&&Math.abs(rotation.angle)>1e-9,command={mode,direction:moving?OrbitApproachTurn.inverseVector(rotation,direction):direction,throttle,origin:pos,torque:rotation?.turning?(moving?OrbitApproachTurn.inverseVector(rotation,rotation.turnTorque):rotation.turnTorque):[0,1,0]};for(const n of OrbitVectorEight.pose(command,axis)){const deg=180/Math.PI,qy=Math.round(n.yaw*deg/2)*2,qp=Math.round(n.pitch*deg/2)*2,yaw=qy/deg,pitch=qp/deg,key='eight:nozzle:'+axis+':'+n.index+':'+qy+':'+qp,body=OrbitVectorEight.make(n.index,yaw,pitch,axis),meshData=moving?OrbitApproachTurn.transformRaw(body,rotation,key):{key,data:body};arr.push({mesh:meshRaw(meshData.key,meshData.data),pos,rotationY:0,scale:[1,1,1]});if(n.active){const v=Math.max(.1,Math.min(1,Math.round(n.throttle*10)/10)),e=OrbitVectorEight.exit(n.index,yaw,pitch,axis),d=OrbitVectorEight.exhaust(n.index,yaw,pitch,axis),point=pos.map((x,i)=>x+(moving?OrbitApproachTurn.vector(rotation,e)[i]:e[i])),exhaust=moving?OrbitApproachTurn.vector(rotation,d):d,clearance=OrbitVectorEight.rayClearance(point,exhaust,obstacles),cl=Number.isFinite(clearance)?Math.floor(clearance*50)/50:Infinity,p=OrbitVectorEight.plume(n.index,yaw,pitch,v,axis,cl);if(p.length){const pk='eight:plume:'+axis+':'+n.index+':'+qy+':'+qp+':'+v+':'+Math.min(1,cl),raw=moving?OrbitApproachTurn.transformRaw(p,rotation,pk):{key:pk,data:p};arr.push({mesh:meshRaw(raw.key,raw.data),pos,rotationY:0,scale:[1,1,1],localLight:.85});}}}}
function movingBounds(m,fs){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const x of [m.worldBounds.lo[0],m.worldBounds.hi[0]])for(const y of [m.worldBounds.lo[1],m.worldBounds.hi[1]])for(const z of [m.worldBounds.lo[2],m.worldBounds.hi[2]]){const p=OrbitApproachTurn.position(fs,[x,y,z]);for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j]);}}return {worldBounds:{lo,hi}};}
function movingItem(m,pos,level=1,rotation=null){const mesh=flightBody(m,level);if(!rotation||Math.abs(rotation.angle)<1e-9)return {mesh,pos,rotationY:0,scale:[1,1,1]};const d=OrbitApproachTurn.transformRaw(mesh.data,rotation,'eight:body:'+m.type+':'+(m.id%2)+':'+level+':'+orientation(m));return {mesh:meshRaw(d.key,d.data),pos,rotationY:0,scale:[1,1,1]};}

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
const bayRecord={type:'robotBay',id:900000,x:0,y:3.2,z:6.4,axis:'z',direction:1,worldBounds:{lo:[-1.405,2.34,4.8],hi:[1.405,4.215,8]}};
let bayAt;
function bayCycle(){if(bayAt!==undefined)return bayAt;for(let k=0;k<200;k++){const n=batch.completedAt(k);if(n<17)continue;const gs=batch.groupsAt(k),corr={lo:bayRecord.worldBounds.lo,hi:[bayRecord.worldBounds.hi[0],bayRecord.worldBounds.hi[1],Infinity]};if(gs.every(g=>g.modules.every(m=>!OrbitApproach.overlap(corr,m.worldBounds))&&g.axis!=='z'&&g.axis!=='y'))return bayAt=k;}return bayAt=30;}
function courierItem(pos,yaw,scale=.82){return {mesh:meshRaw('courier-v71',OrbitCourier.make()),pos,rotationY:yaw,scale:[scale,scale,scale],robot:true,yaw,robotScale:scale};}
function courierJet(arr,pos,yaw,pulse){if(pulse<.05)return;const c=Math.cos(yaw),s=Math.sin(yaw);for(const off of [-.09,.09])arr.push({mesh:vectorItem(0,'x',true),pos:[pos[0]-.34*c+off*s,pos[1]-.035,pos[2]+.34*s+off*c],rotationY:yaw+Math.PI,scale:[.15*pulse,.12,.12]});}
function bayItems(arr,elapsed,step,buildCycle,phase,z0,aspect){const bc=bayCycle(),base=modulePos(bayRecord);if(buildCycle<bc)return false;const installed=buildCycle>bc;let pos=base,state='empty';if(!installed){const d=entryFor({...bayRecord,type:'dock'},z0,aspect,[0,0,1])+4;pos=translated(base,[0,0,1],d*(1-flightState(phase).progress));}else{const p=((elapsed/step-bc-1)%3+3)%3/3,rest=base.map((x,i)=>x+OrbitRobotBay.restPoint[i]),out=[0,3.2,8.8];let rp,yaw=-Math.PI/2,pulse=0;
 if(p<.22){state='charging';rp=rest;}else if(p<.34){state='ready';rp=rest;}else if(p<.51){state='empty';rp=rest.map((x,i)=>x+(out[i]-x)*smooth((p-.34)/.17));pulse=.7;}else if(p<.76){const t=(p-.51)/.25;rp=[Math.sin(t*Math.PI*2)*.9,3.2+.35*Math.sin(t*Math.PI),8.8+.4*Math.sin(t*Math.PI)];yaw=-Math.PI/2+Math.sin(t*Math.PI*2)*.7;pulse=.55;}else{rp=out.map((x,i)=>x+(rest[i]-x)*smooth((p-.76)/.24));yaw=Math.PI/2;pulse=.7;}
 arr.push(courierItem(rp,yaw));if(pulse)courierJet(arr,rp,yaw,pulse);
 }arr.push({mesh:meshRaw('robot-bay:'+state,OrbitRobotBay.make(state)),pos,rotationY:0,scale:[1,1,1],static:installed,localLight:installed?.42:0});if(installed&&OrbitRobotBay.lights)arr.push({mesh:meshRaw('robot-bay-light-strips',OrbitRobotBay.lights()),pos,rotationY:0,scale:[1,1,1],static:true,localLight:.90,importantLamp:true});return installed;}
const courierRoutes=new Map(),returnRoutes=new Map();
function cargoRoute(service,pos,slot){const key=service.cycle+':'+slot;if(courierRoutes.has(key))return courierRoutes.get(key);const t0=17+6*service.cycle,t1=t0+3,d0=batch.completedAt(events.at(t0).buildCycle),d1=batch.completedAt(events.at(t1).buildCycle),start=Array.from({length:d0+1},(_,i)=>plan(i)),future=Array.from({length:d1+1},(_,i)=>plan(i));if(events.at(t1).buildCycle>bayCycle())future.push(bayRecord);
 const near=start.filter(m=>m.type==='verticalHub'&&Math.abs(m.x-service.x)<7&&Math.abs(m.z-service.z)<8).flatMap(m=>[[1,0,0],[-1,0,0],[0,0,-1],[0,0,1]].map(d=>({m,d,p:translated(modulePos(m),d,1.6)}))).filter(c=>!future.some(m=>m!==c.m&&Math.hypot(m.x-c.m.x-c.d[0]*S,m.y-c.m.y,m.z-c.m.z-c.d[2]*S)<.001)).sort((a,b)=>Math.hypot(...a.p.map((x,i)=>x-pos[i]))-Math.hypot(...b.p.map((x,i)=>x-pos[i])));let route=null;
 for(const c of near.slice(0,12)){const r=OrbitCourierRoute.plan({cargoPos:pos,cargoRot:Math.PI/2,slot,cargoType:service.type,targetDock:c.p,targetOutward:c.d,obstacles:future,robotScale:.82});if(r.safe){route=r;break;}}if(courierRoutes.size>120){courierRoutes.clear();returnRoutes.clear();}courierRoutes.set(key,route);return route;}
function emptyReturn(service,slot,current,next){const k=service.cycle+':'+slot;if(!returnRoutes.has(k))returnRoutes.set(k,OrbitCourierRoute.returnPlan(current,next));return returnRoutes.get(k);}
let routeKey='',routeSet=[],turnKey='',turnSet=[];
function groupRoutes(groups,installed,buildCycle,z0,z1,aspect){const k=[buildCycle,aspect,installed.length,groups.map(g=>g.ids.join('-')).join('|')].join(':');if(k!==routeKey){routeSet=groups.length?OrbitApproach.make(groups,installed,{entryDistance:(m,dir)=>entryFor(m,Math.max(z0,z1),aspect,dir),halfHeight:Math.max(z0,z1),aspect}):[];routeKey=k;}return routeSet;}

function safeLeaf(done,seed){const parents=new Set();for(let i=1;i<=done;i++)parents.add(plan(i).parent);const candidates=[];
 for(let i=1;i<=done;i++){const m=plan(i);if(parents.has(i)||m.type==='verticalHub')continue;const b=m.worldBounds,v=directionOf(m),axis=axisNumber(m.axis),corr={lo:[...b.lo],hi:[...b.hi]};if(v[axis]>0)corr.hi[axis]=Infinity;else corr.lo[axis]=-Infinity;
  let hit=false;for(let j=0;j<=done;j++){if(j===i)continue;const q=plan(j).worldBounds;if(corr.lo.every((x,k)=>Math.min(corr.hi[k],q.hi[k])-Math.max(x,q.lo[k])>1e-5)){hit=true;break;}}
  if(!hit)candidates.push(m);
 }return candidates.length?candidates[seed%candidates.length]:null;}
function cargoMesh(type,remaining){const n=Math.max(0,Math.min(6,Math.ceil(remaining*6-1e-6))),k='cargo:'+type+':'+n;return cache[k]||meshRaw(k,OrbitVectorEight.stripCargoRCS(OrbitCargo.make(type,n/6)));}
function faultLamp(){const k='fault-lamp';if(cache[k])return cache[k];const a=[],v=[[-.12,-.12,-.12],[.12,-.12,-.12],[.12,.12,-.12],[-.12,.12,-.12],[-.12,-.12,.12],[.12,-.12,.12],[.12,.12,.12],[-.12,.12,.12]];for(const [f,n] of [[[0,3,2,1],[0,0,-1]],[[4,5,6,7],[0,0,1]],[[0,4,7,3],[-1,0,0]],[[1,2,6,5],[1,0,0]],[[0,1,5,4],[0,-1,0]],[[3,7,6,2],[0,1,0]]])for(const j of [f[0],f[1],f[2],f[0],f[2],f[3]])a.push(...v[j],...n,1,.15,.085);return meshRaw(k,new Float32Array(a));}
function maintenanceCourier(arr,m,p,dir,dist,elapsed){const surface=translated(modulePos(m),dir,S/2+.10),near=1.08,far=Math.max(near+2,dist);const offset=near+(far-near)*(p<.24?1-smooth(p/.24):p>.8?smooth((p-.8)/.2):0);const pos=translated(surface,dir,offset),yaw=Math.hypot(dir[0],dir[2])>.1?Math.atan2(dir[2],-dir[0]):-Math.PI/2;arr.push(courierItem(pos,yaw,.96));if(p<.24||p>.8)courierJet(arr,pos,yaw,.8);if(Math.sin(elapsed*7)>.0)arr.push({mesh:faultLamp(),pos:surface,rotationY:0,scale:[1,1,1],localLight:.86});}
function debrisMesh(){if(cache.debris)return cache.debris;const v=[[0,.19,0],[.20,0,0],[0,0,.18],[-.17,0,0],[0,0,-.14],[0,-.12,0]],a=[];for(const f of [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]]){const p=v[f[0]],q=v[f[1]],r=v[f[2]],u=q.map((t,j)=>t-p[j]),w=r.map((t,j)=>t-p[j]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1;for(const i of f)a.push(...v[i],...n.map(x=>x/l),.56,.52,.49);}return meshRaw('debris',new Float32Array(a));}
function sim(t,force=false){
 const elapsed=calcTime(t),step=demo?stepDemo:stepReal,timeCycle=elapsed/step,event=events.at(timeCycle),buildCycle=event.buildCycle,done=batch.completedAt(buildCycle),groups=event.active?[]:batch.groupsAt(buildCycle),phase=event.active?0:event.buildProgress,active=groups.length>0,flight=flightState(phase),docked=active&&flight.stage==='locked',nextDone=groups.length?groups.at(-1).endId:done,next=active?plan(done+1):plan(done);
 const aspect=typeof window.innerWidth==='number'&&window.innerHeight>0?window.innerWidth/window.innerHeight:16/9;
 const z0=forecastScale(done,aspect),z1=forecastScale(nextDone,aspect),halfH=z0+(z1-z0)*smooth(phase),halfW=halfH*aspect;
 camera.target=[0,0,0];camera.eye=[az,eyeHeight,1];camera.xOffset=0;camera.halfHeight=halfH;
 const arr=[],upgrade=upgradeAt(elapsed,step),incident=event.active?safeLeaf(done,event.targetSeed):null,removed=incident&&event.kind==='impact'&&(event.phase==='depart'||event.phase==='replace'),visualTime=elapsed*(demo?1:.5),records=Array.from({length:done+1},(_,i)=>plan(i)).filter(m=>!removed||m.id!==incident.id);
 const trackingSafe=done>=MAX_MODULE_ID?[...records,bayRecord]:records;
 for(const m of records){const level=levelAt(m.id,upgrade.completed),rotated=done>=MAX_MODULE_ID&&m.type==='solar'&&level>=3?OrbitSolarTracking.frame(m,level,visualTime,trackingSafe,camera):null;if(rotated){for(const d of rotated)arr.push({mesh:meshRaw(d.key,d.data),pos:d.pos,rotationY:d.rotationY,scale:d.scale,static:d.part==='fixed'});}else{const placed=item(m,undefined,undefined,undefined,level);placed.static=true;if(Math.max(Math.abs(m.x),Math.abs(m.y),Math.abs(m.z))<=3.21)placed.localLight=.38;arr.push(placed);}}
 const installedItems=arr.slice(),bayInstalled=bayItems(arr,elapsed,step,buildCycle,phase,z0,aspect);
 if(bayInstalled)records.push(bayRecord);
 const rawRoutes=groupRoutes(groups,records,Math.floor(buildCycle),z0,z1,aspect);if(routeKey!==turnKey){turnSet=OrbitApproachTurn.make(rawRoutes,records,{halfHeight:Math.max(z0,z1),aspect});turnKey=routeKey;}const routes=turnSet.map(q=>q.route),service=OrbitService.state(elapsed,step),openings=[...groups,...(removed?[incident]:[]),...(!bayInstalled&&buildCycle===bayCycle()?[bayRecord]:[])];for(const p of turnSet)for(const r of OrbitApproachTurn.reservations(p))openings.push({...r,id:910000+openings.length});
 if(service.active){const loc=[service.x,0,service.z],slot=service.stage==='arrival'?5:service.stage==='departure'?0:Math.max(0,5-Math.floor(service.progress*6));openings.push({id:900001,x:loc[0],y:loc[1],z:loc[2],type:service.type,worldBounds:{lo:[loc[0]-.6,-.5,loc[2]-1.6],hi:[loc[0]+.6,.58,loc[2]+1.6]}});for(const n of new Set([slot,Math.max(0,slot-1)])){const r=cargoRoute(service,loc,n);if(r?.safe){const v=translated(r.dock,r.outward,1.6);openings.push({id:900010+n,x:v[0],y:v[1],z:v[2],type:'cargoPort'});}}}
 const covers=OrbitCoreCover.make(records,removed?incident.id:null,openings),coverProcess=coverInstaller.frame(covers,elapsed,{duration:step*.75,obstacles:records,incoming:openings,routes});
 for(const c of OrbitCoreLightZones.make(coverProcess.meshes,OrbitBackground.eclipseAt(visualTime)))arr.push({mesh:meshRaw(c.key,c.data),pos:c.pos,rotationY:c.rotationY||0,scale:c.scale||[1,1,1],static:c.static!==false&&!c.temporary,localLight:c.localLight,importantLamp:!!c.lamp});
 for(const d of coverProcess.robots){arr.push({mesh:meshRaw(d.key,d.data),pos:d.pos,rotationY:d.rotationY||0,scale:d.scale||[1,1,1],robot:true,yaw:d.yaw||0,robotScale:typeof d.scale==='number'?d.scale:(d.scale?.[0]||.82)});if(d.pulse)courierJet(arr,d.pos,d.yaw||0,d.pulse);}
 arr.push(...blanketItems(done,removed?incident.id:-1,upgrade.completed).map(x=>({...x,static:true})));
 if(service.active){
   const sm={type:service.type,id:700000+service.cycle,x:service.x,y:0,z:service.z,rot:service.rot,axis:'z',direction:-1},dir=[0,0,-1],distance=entryFor(sm,Math.max(z0,z1),aspect,dir);
   const progress=service.stage==='arrival'?1-flightState(service.progress).progress:service.stage==='departure'?smooth(service.progress):0,sp=translated(modulePos(sm),dir,distance*progress);
   let k=service.remaining;
   if(service.stage==='attached'&&service.progress<1){const f=service.progress*6,slot=Math.max(0,5-Math.floor(f)),u=f-Math.floor(f),r=cargoRoute(service,sp,slot);if(r){k=slot/6;let q;if(u<.68){q=OrbitCourierRoute.sample(r,u/.68);arr.push({mesh:meshRaw('payload:'+service.type+':'+slot,OrbitCourierRoute.payload(service.type,slot)),pos:q.cratePos,rotationY:q.crateYaw,scale:[1,1,1]});}else{const n=cargoRoute(service,sp,Math.max(0,slot-1)),ret=emptyReturn(service,slot,r,n);if(ret.safe)q=OrbitCourierRoute.returnSample(ret,(u-.68)/.32);else q=OrbitCourierRoute.sample(r,1);}
    if(q){arr.push(courierItem(q.robotPos,q.yaw,q.robotScale));courierJet(arr,q.robotPos,q.yaw,q.pulse);}}}
   else if(service.stage==='arrival'||service.stage==='departure'){const slot=service.stage==='arrival'?5:0,base=[service.x,0,service.z],r=cargoRoute(service,base,slot);if(r){const q=OrbitCourierRoute.sample(r,0);arr.push(courierItem(q.robotPos.map((x,j)=>x+sp[j]-base[j]),q.yaw,q.robotScale));}}
   arr.push({mesh:cargoMesh(service.type,k),pos:sp,rotationY:Math.PI/2,scale:[1,1,1]});
   const gap=distance*progress,thrust=service.stage==='arrival'?flightState(service.progress).thrust:service.stage==='departure'&&gap>1&&service.progress<.7?1:0,moveDir=dir.map(x=>x*(service.stage==='departure'?1:-1));appendEight(arr,sp,'-z',thrust>0?'translate':thrust<0?'brake':'idle',moveDir,Math.abs(thrust),records);

 }
 if(upgrade.event&&!event.active){
   const u=upgrade.event,m=plan(u.id);for(const d of OrbitUpgradeAnimation.frame(m,u.from,u.to,upgrade.progress,records))arr.push({mesh:meshRaw(d.key,d.data),pos:d.pos,rotationY:d.rotationY,scale:d.scale});

 }
 for(let gi=0;gi<groups.length;gi++){const g=groups[gi],members=g.modules,fs=OrbitApproachTurn.sample(turnSet[gi],phase),dir=fs.dir;
   for(const m of members){const pos=OrbitApproachTurn.position(fs,modulePos(m));arr.push(movingItem(m,pos,1,fs));const neighbors=[...records,...members.filter(x=>x!==m).map(x=>movingBounds(x,fs))],thrust=fs.thrust,mode=fs.turning?'attitude':thrust>0?'translate':thrust<0?'brake':'idle';appendEight(arr,pos,orientation(m),mode,dir.map(x=>-x),mode==='attitude'?.67:Math.abs(thrust),neighbors,fs);}
 }

 if(incident){
  const m=incident,dir=directionOf(m),p=event.phaseProgress,base=modulePos(m),dist=entryFor(m,z0,aspect,dir);
  if(event.kind==='fault'||event.phase==='damage'){maintenanceCourier(arr,m,p,dir,dist,elapsed);
    if(event.kind==='impact'&&p<.55){const rock=translated(base,dir,(1-smooth(p/.55))*dist*.28);rock[1]+=1.1;arr.push({mesh:debrisMesh(),pos:rock,rotationY:elapsed*.5,scale:[1.1,1.1,1.1]});}}
  else if(event.phase==='depart'){const g=dist*smooth(p),pos=translated(base,dir,g);arr.push(movingItem(m,pos,levelAt(m.id,upgrade.completed)));appendEight(arr,pos,orientation(m),g>1.2&&p<.7?'translate':'idle',dir,g>1.2&&p<.7?1:0,records);}
  else if(event.phase==='replace'){const f=flightState(p),g=dist*(1-f.progress),pos=translated(base,dir,g);arr.push(movingItem(m,pos,levelAt(m.id,upgrade.completed)));appendEight(arr,pos,orientation(m),f.thrust>0?'translate':f.thrust<0?'brake':'idle',dir.map(x=>-x),Math.abs(f.thrust),records);}
 }
 let maxR=0,maxU=0;for(const a of installedItems){const b=projectBounds(a);maxR=Math.max(maxR,b[0]);maxU=Math.max(maxU,b[1]);}const frameBounds={x:maxR/halfW,y:maxU/halfH};
 camera.lampPulse=.75+.25*Math.sin(visualTime*Math.PI*2/5.0);camera.eclipse=typeof OrbitBackground.eclipseAt==='function'?OrbitBackground.eclipseAt(visualTime):0;
 if(elapsed<bgLast||elapsed-bgLast>1/18||force){bg.render(visualTime);bgLast=elapsed;}
 for(const r of arr.filter(a=>a.robot))for(const d of OrbitCourierLight.frame(r.pos,r.yaw||0,r.robotScale||.82,camera.eclipse,records))arr.push({mesh:meshRaw(d.key,d.data),pos:d.pos,rotationY:d.rotationY,scale:d.scale,localLight:d.localLight,importantLamp:!!d.importantLamp});
 if(incident&&event.active){const loc=modulePos(incident),on=Math.sin(elapsed*6.5)>0;for(const a of arr){const [lo,hi]=a.mesh.bounds,centre=lo.map((x,j)=>(x+hi[j])*.5+a.pos[j]);if(Math.hypot(...centre.map((x,j)=>x-loc[j]))>S*2.1)continue;a.lampPulse=on?1:.12;if(a.importantLamp&&!on&&a.mesh.data){const source=a.mesh.data,key='alarm-dark:'+a.mesh.data.length+':'+lo.join(',')+':'+hi.join(',');let dim=cache[key];if(!dim){const raw=new Float32Array(source);for(let j=0;j<raw.length;j+=9)for(let k=6;k<9;k++)raw[j+k]*=.20;dim=meshRaw(key,raw);}a.mesh=dim;a.localLight=.12;}}}
 arr.sort((a,b)=>Number(!!b.static)-Number(!!a.static));engine.render(arr,camera);const liveMeshes=new Set(arr.map(x=>x.mesh));for(const [prefix,limit] of [['solar-track:',64],['core-cover-v111:',128],['cover-install-',96],['eight:',256],['approach-turn:',128]]){const keys=Object.keys(cache).filter(k=>k.startsWith(prefix));for(let i=0,excess=keys.length-limit;excess>0&&i<keys.length;i++){const k=keys[i];if(liveMeshes.has(cache[k]))continue;engine.disposeMesh?.(cache[k]);delete cache[k];excess--;}}
 if(bridge?.enabled&&bridge.connected){if(bridgeNotice.done>=0&&done>bridgeNotice.done)void bridge.notify('dock');if(event.active&&bridgeNotice.event!==event.start)void bridge.notify(event.kind==='fault'?'fault':'repair');if(upgrade.completed>bridgeNotice.upgrade&&bridgeNotice.upgrade>=0)void bridge.notify('upgrade');}bridgeNotice={done,event:event.active?event.start:null,upgrade:upgrade.completed};
 const current=next.type,resource={...ledger[done],upgrades:{...bonuses[upgrade.completed]}};
 nowStats={layoutProfile,cap:MAX_MODULE_ID+2,bayInstalled,coreCovers:covers.length,coverConstruction:coverProcess.active,coverRobots:coverProcess.robots.length,courierRoutes:[...courierRoutes.values()].filter(Boolean).length,buildCycle,groups:groups.map(g=>({ids:g.ids,axis:g.axis,direction:g.direction,safe:g.safe})),event,incident:incident?.id??null,frameBounds,resource,upgrade,service,flight,done,installed:done+1+(bayInstalled?1:0)+(docked?groups.reduce((n,g)=>n+g.size,0):0),current,phase,elapsed,next,visible:arr.length,active};
 nowStats.telemetry={fuel:resource.fuel,fuelCapacity:resource.capacity+resource.upgrades.fuelCapacity,generation:resource.generation+resource.upgrades.generation,load:resource.load+resource.upgrades.load,bufferCapacity:resource.buffer+resource.upgrades.buffer,cargoDelivered:deliveredService(timeCycle).cargo,kitsUsed:resource.upgrades.kits,installed:nowStats.installed,status:!event.active?'normal':event.kind==='fault'?'fault':event.phase==='depart'?'depart':event.phase==='replace'?'replace':'impact'};if(bridge?.telemetry){void bridge.telemetry(nowStats.telemetry);}
 if(save&&(Math.floor(elapsed/5)!==savedTick||force)){savedTick=Math.floor(elapsed/5);save.checkpoint(elapsed,{layoutProfile,buildStage:done,buildCycle,upgradeTick:upgrade.tick,serviceCycle:service.cycle,eventStart:event.start});}
 if(t-uiLast>150||stageLast!==done||force){uiLast=t;stageLast=done;
  $('#moduleCount').textContent=String(nowStats.installed).padStart(2,'0');$('#moduleName').textContent=TYPES[current]||current;$('#moduleDot').style.background=cols[current]||'#7ae';$('#progress').style.width=(phase*100).toFixed(1)+'%';
  $('#status').textContent=event.active?'异常事件 · 检修':done>=MAX_MODULE_ID?'规模上限 · 持续维护':flight.stage==='brake'?'反推制动':'自主建造';
  $('#clock').textContent=demo?'加速演示':'长期运行';$('#mode').textContent=(demo?'DEMO / ':'ORBITAL / ')+renderer+' 3D';$('#typeList').textContent='';
 }
}
function scheduleFrame(){if(renderSuspended||rafId)return;rafId=requestAnimationFrame(frame)||0;}
function reconcileRendering(){const blocked=hostPaused||document.hidden===true;if(blocked===renderSuspended)return;renderSuspended=blocked;if(blocked){if(rafId&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(rafId);rafId=0;save?.checkpoint();bridge?.suspend?.(true);}else{lastFrame=performance.now();lastRender=0;bgLast=-Infinity;save?.checkpoint();bridge?.suspend?.(false);scheduleFrame();}}
function frame(t){rafId=0;if(renderSuspended||hostPaused||document.hidden===true)return;if((demo&&paused||!demo&&bridge?.enabled&&bridge.command.paused)&&bgLast!==-Infinity&&lastRender!==0){lastFrame=t;scheduleFrame();return;}const interval=1000/Math.min(renderRate,requestedFps),lag=t-lastRender;if(lag>=interval-1.5){lastRender=t-(Math.max(0,lag)%interval);try{sim(t)}catch(e){$('#error').hidden=false;$('#error').textContent='渲染异常：'+e.message;window.orbitError=String(e);return;}}scheduleFrame();}
function seek(n){if(!demo)return;demoElapsed=Math.max(0,n*stepDemo);stageLast=-1;sim(performance.now(),true);}
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'继续':'暂停';};
$('#next').onclick=()=>seek(Math.floor(demoElapsed/stepDemo)+1);$('#prev').onclick=()=>seek(Math.floor(demoElapsed/stepDemo)-1);
$('#restart').onclick=()=>seek(0);$('#speed').onclick=()=>{speed=speed===1?2:speed===2?4:1;$('#speed').textContent=speed+'×';};
$('#fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{});
addEventListener('keydown',e=>{if(e.code==='Space'&&demo){e.preventDefault();$('#pause').click()}if(e.key==='ArrowRight'&&demo)$('#next').click();if(e.key==='ArrowLeft'&&demo)$('#prev').click();});
addEventListener('resize',()=>{bgLast=-Infinity;lastRender=0;});
document.addEventListener('visibilitychange',reconcileRendering);
window.orbitDebug={get stats(){return nowStats},plan,approach,seek,mode:demo?'demo':'real',get camera(){return camera}, get storageOK(){return save?save.storageOK:true},save,bridge,get renderer(){return renderer},bayCycle,cargoRoute,get courierCache(){return courierRoutes},get returnCache(){return returnRoutes},get routeSet(){return routeSet},forecastScale,entryDistance,flightState,batch,events,MAX_MODULE_ID,layoutProfile,resourceAt:i=>{plan(i);return {...ledger[i]}},upgradeAt,levelAt,upgradeEventAt:k=>{ensureUpgrades(k);return upgradeEvents[k]},upgradeBalanceAt:k=>{ensureUpgrades(k);return {...bonuses[Math.min(k,bonuses.length-1)]}}};
if(hostPaused||document.hidden===true){renderSuspended=true;save?.checkpoint();bridge?.suspend?.(true);}else sim(performance.now(),true);if(demo&&cfg.get('pet')!=='0'&&typeof OrbitWebPet!=='undefined')OrbitWebPet.open({enabled:true,getStats:()=>({...nowStats.telemetry,cap:nowStats.cap}),getControls:()=>({speed,paused,eventMode:events.modeAt?events.modeAt(Math.floor(demoElapsed/stepDemo)+1):'normal'}),onCommand:c=>{if(Number.isFinite(c.speed))speed=c.speed;if(typeof c.paused==='boolean')paused=c.paused;if(c.eventMode&&events.setMode)events.setMode(c.eventMode,demoElapsed/stepDemo);}});scheduleFrame();
})().catch(e=>{window.orbitError=String(e);const node=document.querySelector('#error');if(node){node.hidden=false;node.textContent='渲染异常：'+e.message;}});