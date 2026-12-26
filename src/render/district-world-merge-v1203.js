(function(g){
'use strict';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>a.map(x=>x/(Math.hypot(...a)||1)),valid=b=>b?.lo?.length===3&&b?.hi?.length===3&&b.lo.every((x,i)=>Number.isFinite(x)&&Number.isFinite(b.hi[i])&&x<=b.hi[i]),shift=(b,p)=>({lo:add(b.lo,p),hi:add(b.hi,p)}),overlap=(a,b)=>a.lo.every((v,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(v,b.lo[i])>1e-5);
function visible(b,camera,margin=0){if(!valid(b))return false;const e=norm(camera.eye||[.14,.79,1]),r=norm(cross(Math.abs(e[1])>.9999?[0,0,1]:[0,1,0],e)),u=norm(cross(e,r)),p=b.lo.map((v,i)=>(v+b.hi[i])*.5-(camera.target||[0,0,0])[i]),h=b.lo.map((v,i)=>(b.hi[i]-v)*.5),hh=camera.halfHeight,hw=hh*(camera.aspect||16/9);return Math.abs(dot(p,r)+(camera.xOffset||0)*hw)<=hw+dot(h,r.map(Math.abs))+margin&&Math.abs(dot(p,u))<=hh+dot(h,u.map(Math.abs))+margin;}
function mk(m,position=null){const axis=(m.direction<0?'-':'')+(m.axis||'x'),variant=m.variant??m.localId??m.id,level=m.level||1,data=g.OrbitModels.makeOriented(m.type,variant,level,axis),pos=position||m.pos||[m.x,m.y||0,m.z];return{key:'district-world:'+m.type+':'+(variant%2)+':'+level+':'+axis,data,pos,rotationY:0,scale:[1,1,1],globalId:m.globalId,kind:m.link?'bridge':'installed',static:m.status==='attached'||!m.status,worldBounds:m.worldBounds};}
function bounds(it){return it.worldBounds||shift(g.OrbitDistrictDocking.box(it.data),it.pos);}
function frame(runtime,resource,view,camera,opts={}){
 const all=runtime.graph.all().filter(m=>m.zoneId!=='0'),attached=all.filter(m=>visible(m.worldBounds,camera)).map(m=>mk(m)),world=[],preview=[],ids=new Set(attached.map(x=>x.globalId));let clusterGlobal=false,stage=view.stage;
 const append=it=>{const id=it.kind==='moduleLamp'?it.key+':'+it.pos.join(','):(it.globalId||it.key);if(!ids.has(id)){ids.add(id);world.push(it);}};
 if(view.docking){const f=view.docking;for(const m of f.bridges)if(visible(m.worldBounds,camera))append(mk(m));for(const m of f.moving)if(m.link&&visible(m.worldBounds,camera)){const q=mk(m);q.static=false;append(q);}
  clusterGlobal=f.cluster.some(m=>visible(m.worldBounds,camera));if(clusterGlobal){for(const m of f.cluster)if(visible(m.worldBounds,camera)){const q=mk(m);q.static=false;append(q);}}
  else if(view.workOffset){for(const m of f.cluster){const q=mk(m,sub(m.pos,view.workOffset));q.static=false;q.worldBounds=shift(m.worldBounds,view.workOffset.map(x=>-x));preview.push(q);}}
 }else if(view.workOffset&&view.zone&&['construction','supply','await-dock','blocked'].includes(stage)){
  const s=view.resourceState,f=resource.renderFrame?resource.renderFrame(s,s.phase,{elapsed:opts.visualTime,aspect:camera.aspect}):resource.frame(s,s.phase,{aspect:camera.aspect});const raw=f.items.map(it=>({...it,key:'district-work:'+it.key,pos:add(it.pos,view.workOffset),worldBounds:shift(g.OrbitDistrictDocking.box(it.data),add(it.pos,view.workOffset)),static:it.kind==='installed'||it.static===true}));clusterGlobal=raw.filter(it=>it.kind==='installed'||it.kind==='construction').some(it=>visible(it.worldBounds,camera));
  if(clusterGlobal){for(const it of raw)if(visible(it.worldBounds,camera))append(it);}else for(const it of f.items)preview.push({...it,worldBounds:shift(g.OrbitDistrictDocking.box(it.data),it.pos),static:it.kind==='installed'||it.static===true});
 }
 const previewVisible=preview.some(it=>it.kind!=='moduleLamp'&&visible(bounds(it),opts.previewCamera||{target:[0,0,0],eye:camera.eye,halfHeight:14,aspect:1.8},1));return{world:attached.concat(world),preview,previewVisible:!clusterGlobal&&previewVisible,clusterGlobal,legacy:stage==='legacy'||stage==='remote',attachedCount:all.length,activeCount:world.length,worldIds:[...ids]};
}
function liveClear(reservations,ctx){if(!Array.isArray(reservations)||!Array.isArray(ctx?.bounds))return false;if(ctx.blocked===true)return false;for(const r of reservations)for(const b of ctx.bounds)if(valid(r)&&valid(b)&&overlap(r,b))return false;return true;}
g.OrbitDistrictWorldMerge={frame,visible,liveClear,bounds};
})(typeof window!=='undefined'?window:globalThis);
