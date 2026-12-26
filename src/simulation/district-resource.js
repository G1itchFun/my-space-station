(function(g){
'use strict';
const D=g.OrbitDistrictStream,N=24,S=4,PER=N*S,A=['x','y','z'];
const load={verticalHub:100,core:100,storage:40,power:60,solar:25,hab:130,lab:200,observation:60,comms:80,dock:50,truss:8,thermal:40,greenhouse:170,fuel:35,workshop:220,medical:120,shipyard:350};
const copy=x=>({...x}),clamp=x=>Math.max(0,Math.min(1,Number(x)||0)),ease=x=>x*x*x*(10+x*(-15+6*x)),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),hit=(a,b)=>a.lo.every((x,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])>1e-5);
function big(n){if(typeof n==='bigint'&&n>=0n)return n;if(typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)return BigInt(n);if(typeof n==='string'&&/^[0-9]+$/.test(n))return BigInt(n);throw Error('Nonnegative exact district index required')}
const seed={fuel:1000,capacity:1200,energy:600,buffer:600,generation:400,load:100,kits:3,kitCapacity:4,installed:1,fuelImported:1000,kitsImported:4,energyImported:600,fuelUsed:0,kitsUsed:1,energyUsed:0,energyGenerated:0,energySpilled:0};
const empty=()=>Object.fromEntries(Object.keys(seed).map(k=>[k,0]));
const publicLedger=l=>Object.fromEntries(Object.entries(l).map(([k,v])=>[k,k==='installed'||k.includes('kits')||k==='kitCapacity'?v:typeof v==='bigint'?v.toString():v/100]));
function orient(raw,axis){const out=new Float32Array(raw);function t(x,y,z){switch(axis){case '-x':return[-x,y,-z];case 'y':return[-y,x,z];case '-y':return[y,-x,z];case 'z':return[-z,y,x];case '-z':return[z,y,-x];default:return[x,y,z]}}
for(let i=0;i<out.length;i+=9){out.set(t(raw[i],raw[i+1],raw[i+2]),i);out.set(t(raw[i+3],raw[i+4],raw[i+5]),i+3)}return out}
function bounds(raw){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let k=0;k<raw.length;k+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],raw[k+j]);hi[j]=Math.max(hi[j],raw[k+j])}return {lo,hi}}
function sweep(b,a,c){return {lo:b.lo.map((x,i)=>x+Math.min(a[i],c[i])),hi:b.hi.map((x,i)=>x+Math.max(a[i],c[i]))}}
const cargoMesh=new Map(),cargoBounds=new Map();
function cargoBox(axis){if(cargoBounds.has(axis))return cargoBounds.get(axis);const b=bounds(cargo('storage',axis,6)),f=bounds(cargo('fuel',axis,6));for(let j=0;j<3;j++){b.lo[j]=Math.min(b.lo[j],f.lo[j]);b.hi[j]=Math.max(b.hi[j],f.hi[j]);}cargoBounds.set(axis,b);return b;}
function cargo(type,axis,count){const k=[type,axis,count].join(':');if(!cargoMesh.has(k))cargoMesh.set(k,orient(g.OrbitCargo.make(type,count/6),axis));return cargoMesh.get(k)}
function dock(installed){
 if(!installed.length)throw Error('Cannot unload before core arrival');
 const candidates=[];
 for(const m of installed){for(let a=0;a<3;a++)for(const sign of [-1,1]){
  if(m.type!=='verticalHub'&&m.type!=='core'&&A[a]!==m.axis)continue;
  const axis=(sign>0?'':'-')+A[a],b=cargoBox(axis);
  const p=[m.x,m.y,m.z],surface=sign>0?m.worldBounds.hi[a]:m.worldBounds.lo[a],arrival=p.slice();arrival[a]=surface-(sign>0?b.lo[a]:b.hi[a])+sign*.025;
  const gate=arrival.slice();gate[a]=sign*52;const swept=sweep(b,gate,arrival);
  if(installed.some(o=>hit(swept,o.worldBounds)))continue;
  candidates.push({moduleId:m.id,axis,gate,dock:arrival,sweep:swept,score:Math.abs(arrival[a])-Math.abs(arrival[1])*.15-Math.abs(arrival[2])*.03});
 }}
 candidates.sort((a,b)=>b.score-a.score||a.moduleId-b.moduleId||a.axis.localeCompare(b.axis));
 if(!candidates.length)throw Error('No verified external supply port');
 return candidates[0];
}
function install(l,m){l.installed++;l.kits--;l.kitsUsed++;l.load+=load[m.type]||100;if(m.type==='solar')l.generation+=2200;if(m.type==='power')l.buffer+=1200;if(m.type==='fuel')l.capacity+=3000;if(m.type==='storage')l.kitCapacity+=32;}
function upkeep(l,kind){return {fuel:Math.ceil(l.installed*.5)+(kind==='build'?125:0),energy:l.load+(kind==='build'?100:kind==='fuel'||kind==='cargo'||kind==='battery'?25:0)}}
function settle(l,kind,manifest,m,check=true){
 const x=copy(l),cost=upkeep(l,kind),supply=manifest||{};
 if(kind==='bootstrap')return copy(seed);
 if(check&&(x.energy+Math.floor((x.generation-cost.energy)*.65)<0||x.fuel-cost.fuel<0))throw Error('Supply cannot arrive before existing reserves run out');
 x.fuel+=supply.fuel||0;x.fuelImported+=supply.fuel||0;
 x.kits+=supply.kits||0;x.kitsImported+=supply.kits||0;
 x.energy+=supply.energy||0;x.energyImported+=supply.energy||0;
 x.fuel-=cost.fuel;x.fuelUsed+=cost.fuel;x.energy+=x.generation-cost.energy;x.energyGenerated+=x.generation;x.energyUsed+=cost.energy;
 if(x.energy>x.buffer){x.energySpilled+=x.energy-x.buffer;x.energy=x.buffer;}
 if(kind==='build')install(x,m);
 if(x.fuel<0||x.fuel>x.capacity||x.kits<0||x.kits>x.kitCapacity||x.energy<0||x.energy>x.buffer)throw Error('District balance out of range');
 return x;
}
function create(opts={}){
 const stream=opts.stream||D.create(opts),cacheSize=Math.max(2,Math.min(8,opts.cacheSize||4)),cache=new Map();let maxCache=0;
 function schedule(zoneId){
  const key=big(zoneId).toString();if(key==='0')throw Error('Primary resources are managed by the primary station');if(cache.has(key)){const a=cache.get(key);cache.delete(key);cache.set(key,a);return a}
  const z=stream.zone(key);let l=empty(),events=[],modules=z.modules;
  function step(kind,m,manifest){
   const e={slot:events.length,kind,moduleId:m?.id??null,manifest:manifest||{},before:copy(l),route:null};
   if(['fuel','cargo','battery'].includes(kind))e.route=dock(modules.slice(0,l.installed));
   l=kind==='wait'&&l.installed===0?copy(l):settle(l,kind,manifest,m);e.after=copy(l);events.push(e);
  }
  for(let n=0;n<N;n++){
   const m=modules[n];
   if(!n){step('wait');step('wait');step('wait');step('bootstrap',m,{fuel:seed.fuel,kits:seed.kitsImported,energy:seed.energy});continue;}
   if(l.fuel<550){let v=Math.min(1200,l.capacity-l.fuel);step('fuel',null,{fuel:v})}else step('wait');
   if(l.kits<=1){step('cargo',null,{kits:Math.min(16,l.kitCapacity-l.kits)})}else step('wait');
   const deficit=Math.max(0,l.load+100-l.generation);
   if(l.energy<Math.max(200,5*deficit+100)){const v=Math.min(1600,Math.max(0,l.buffer-l.energy));step('battery',null,{energy:v})}else step('wait');
   step('build',m);
  }
  const a={id:key,zone:z,events,final:copy(l),maintenanceRoute:dock(modules)};
  if(cache.size>=cacheSize)cache.delete(cache.keys().next().value);cache.set(key,a);maxCache=Math.max(maxCache,cache.size);return a;
 }
 function state(raw,phase=0){const t=big(raw),zone=t/BigInt(PER)+1n,slot=Number(t%BigInt(PER)),a=schedule(zone),e=a.events[slot],installed=e.before.installed,p=clamp(phase),commit=p>=.76;
  const moduleTick=(zone-1n)*BigInt(N)+BigInt(installed),modulePhase=e.kind==='build'||e.kind==='bootstrap'?p:0;
  return {schema:1,resourceTick:t.toString(),activeZone:zone.toString(),slot,phase:p,kind:e.kind,moduleId:e.moduleId,installed,streamState:stream.progress(moduleTick,modulePhase),ledger:publicLedger(commit?e.after:e.before),event:e,committed:commit};
 }
 function save(s){return {schema:1,seed:stream.seed,resourceTick:big(s.resourceTick).toString(),phase:clamp(s.phase)}}
 function restore(s){if(!s||s.schema!==1||s.seed!==stream.seed)throw Error('Incompatible district resource save');return state(s.resourceTick,s.phase)}
 function ledger(id,s){const i=big(id),a=big(s.activeZone);if(i===0n)return null;if(i>a)return publicLedger(empty());if(i===a)return s.ledger;
  const plan=schedule(i),m=maintenance(i,s,plan);return {...m.ledger,constructionComplete:true,autonomousMaintenance:m};
 }
 function maintenance(id,s,plan=schedule(id)){
  const age=big(s.resourceTick)-big(id)*BigInt(PER);if(age<0n)return null;
  const cycles=age/3n,slot=Number(age%3n),l=plan.final,base=upkeep(l,'wait'),fuel=base.fuel*3,deficit=l.load-l.generation,energy=Math.max(0,3*deficit+50),kinds=['fuel',energy>0?'battery':'wait','wait'];
  const imports=[{fuel},energy>0?{energy}:{},{}];
  const stock=copy(l),capacity=l.buffer;
  function energyTick(x,k){return Math.min(capacity,x+(imports[k].energy||0)+l.generation-upkeep(l,kinds[k]).energy)}
  let x=l.energy,left=cycles;const seen=new Map();
  while(left>0n){const known=seen.get(x);if(known!==undefined){const period=known-left;if(period>0n){left%=period;if(!left)break;}}seen.set(x,left);for(let k=0;k<3;k++){x=energyTick(x,k);if(x<0)throw Error('Maintenance energy exhausted')}left--;}
  stock.energy=x;
  for(let k=0;k<slot;k++){const c=upkeep(stock,kinds[k]),v=imports[k];stock.fuel+=v.fuel||0;stock.fuel-=c.fuel;stock.energy=energyTick(stock.energy,k);}
  if(stock.fuel<0||stock.fuel>stock.capacity||stock.energy<0)throw Error('Maintenance reserves out of range');
  const consumed=BigInt(fuel)*cycles+BigInt(base.fuel*slot),imported=BigInt(fuel)*(cycles+(slot>0?1n:0n)),energyConsumed=cycles*BigInt(3*l.load+25+(energy>0?25:0))+BigInt(slot*l.load+(slot>0?25:0)+(slot>1&&energy>0?25:0)),energyImported=BigInt(energy)*(cycles+(slot>1?1n:0n)),generated=BigInt(l.generation)*age;
  const out=publicLedger(stock),cumulative={fuelUsedHundredths:(BigInt(l.fuelUsed)+consumed).toString(),fuelImportedHundredths:(BigInt(l.fuelImported)+imported).toString(),energyUsedHundredths:(BigInt(l.energyUsed)+energyConsumed).toString(),energyImportedHundredths:(BigInt(l.energyImported)+energyImported).toString(),generatedHundredths:(BigInt(l.energyGenerated)+generated).toString()};
  return {cycle:cycles.toString(),slot,kind:kinds[slot],route:plan.maintenanceRoute,manifest:{fuel:(imports[slot].fuel||0)/100,energy:(imports[slot].energy||0)/100},ledger:out,cumulative,physicalStock:'external freight pays its own propulsion'};
 }
 function frame(raw,phase=0,opts={}){
  const s=typeof raw==='object'?raw:state(raw,phase),a=schedule(s.activeZone),e=s.event,p=s.phase,items=[];
  for(const m of a.zone.modules.slice(0,e.before.installed)){
   const axis=(m.direction<0?'-':'')+m.axis;items.push({key:'district:'+m.type+':'+m.variant+':'+axis+':1',data:g.OrbitModels.makeOriented(m.type,m.variant,1,axis),pos:[m.x,m.y,m.z],rotationY:0,scale:[1,1,1],kind:'installed',globalId:m.globalId});
  }
  if(e.kind==='bootstrap'||e.kind==='build'){
   const m=a.zone.modules[e.moduleId],axis=(m.direction<0?'-':'')+m.axis,rawMesh=g.OrbitModels.makeOriented(m.type,m.variant,1,axis),f=D.sampleApproach(m,Math.min(1,p/.76)),q=f.pos;
   items.push({key:'district:'+m.type+':'+m.variant+':'+axis+':1',data:rawMesh,pos:q,rotationY:0,scale:[1,1,1],kind:'construction',globalId:m.globalId});
  }else if(e.route){
   const r=e.route,travel=p<.36?ease(clamp(p/.36)):p>.76?ease(clamp((1-p)/.24)):1,pos=r.gate.map((v,j)=>v+(r.dock[j]-v)*travel),remain=p<.36?6:p>.76?0:Math.ceil(6*(.76-p)/.40),type=e.kind==='fuel'?'fuel':'storage';
   items.push({key:'district-freight:'+type+':'+r.axis+':'+remain,data:cargo(type,r.axis,remain),pos,rotationY:0,scale:[1,1,1],kind:'supply',manifest:e.manifest,dockId:r.moduleId,externalGate:r.gate});
  }
  return {state:s,items,view:stream.views(s.streamState,{aspect:opts.aspect||16/9}).construction,resourceScope:s.activeZone,background:false};
 }
 let lampLayer=null;
 function renderFrame(raw,phase=0,opts={}){
  const f=frame(raw,phase,opts);if(!g.OrbitModuleLights)return f;
  if(!lampLayer)lampLayer=g.OrbitModuleLights.create();
  const elapsed=Number.isFinite(opts.elapsed)?opts.elapsed:Number(BigInt(f.state.resourceTick)%1000000n)*20+f.state.phase*20,
  lamps=lampLayer.districtFrame(f.state,{schedule},{elapsed,coverVolumes:opts.coverVolumes,coveredIds:opts.coveredIds});
  if(!lamps.length)return f;
  const installed=f.items.filter(it=>it.kind==='installed'),moving=f.items.filter(it=>it.kind!=='installed');
  return {...f,items:[...installed,...lamps,...moving],moduleLampCount:lamps.length};
 }
 function rendererAdapter(renderer){const meshes=new Map();return {render(s,phase,camera){const f=renderFrame(s,phase,{aspect:camera?.aspect,elapsed:camera?.visualTime});const items=f.items.map(it=>{let mesh=meshes.get(it.key);if(mesh)meshes.delete(it.key);else mesh=renderer.mesh(it.data);meshes.set(it.key,mesh);while(meshes.size>256){const k=meshes.keys().next().value,m=meshes.get(k);meshes.delete(k);renderer.disposeMesh?.(m)}return {mesh,pos:it.pos,rotationY:it.rotationY,scale:it.scale,static:it.kind==='installed'||it.static===true,localLight:it.localLight,importantLamp:it.importantLamp};});renderer.render(items,{eye:[.14,.79,1],halfHeight:f.view.halfHeight,target:f.view.target,...camera});return f},dispose(){for(const m of meshes.values())renderer.disposeMesh?.(m);meshes.clear()},get meshCount(){return meshes.size}}}
 return {stream,schedule,state,save,restore,ledger,maintenance,frame,renderFrame,rendererAdapter,stats:()=>({cached:cache.size,maxCached:maxCache,cycleSlots:PER,cargoMeshes:cargoMesh.size})};
}
g.OrbitDistrictResource={create,cycleSlots:PER,moduleSlots:S,units:'legacy simulation units; no real engineering ratings',dock,bounds,sweep};
})(typeof window!=='undefined'?window:globalThis);