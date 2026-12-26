(function(g){
'use strict';
const LIMIT=48,CACHE=96,EPS=1e-7,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,x)=>a.map(v=>v*x),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),origin=m=>[m.x||0,m.y||0,m.z||0],axisOf=m=>(m.direction<0?'-':'')+(m.axis||'x');
function hash(v){let h=2166136261;for(const c of String(v)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function random(seed){let v=hash(seed)||1;return()=>{v^=v<<13;v^=v>>>17;v^=v<<5;return(v>>>0)/4294967296;};}
function bounds(raw){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<raw.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],raw[i+j]);hi[j]=Math.max(hi[j],raw[i+j]);}return{lo,hi};}
const shift=(b,p)=>({lo:add(b.lo,p),hi:add(b.hi,p)}),overlap=(a,b)=>a.lo.every((v,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(v,b.lo[i])>EPS),box=(p,r)=>({lo:p.map(x=>x-r),hi:p.map(x=>x+r)}),merge=(a,b)=>({lo:a.lo.map((x,i)=>Math.min(x,b.lo[i])),hi:a.hi.map((x,i)=>Math.max(x,b.hi[i]))}),validBox=b=>b?.lo?.length===3&&b?.hi?.length===3&&b.lo.every((x,i)=>Number.isFinite(x)&&Number.isFinite(b.hi[i]));
function point(raw,i){return Array.from(raw.subarray(i,i+3));}
function area(a,b,c){return Math.hypot(...cross(sub(b,a),sub(c,a)))*.5;}
function tri(out,a,b,c,normal,col){if(area(a,b,c)<1e-9)return;const n=normal||norm(cross(sub(b,a),sub(c,a)));for(const p of [a,b,c])out.push(...p,...n,...col);}
function poly(out,p,n,c){for(let i=1;i+1<p.length;i++)tri(out,p[0],p[i],p[i+1],n,c);}
function split(poly,plane){const i=[],o=[];if(!poly.length)return[i,o];const d=p=>dot(plane.n,p)-plane.d;for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length],x=d(a),y=d(b),inside=x<=EPS;if(inside)i.push(a);else o.push(a);if((x>EPS&&y<-EPS)||(x<-EPS&&y>EPS)){const t=x/(x-y),q=mix(a,b,t);i.push(q);o.push(q);}else if(Math.abs(y)<=EPS&&x>EPS){o.push(b);}else if(Math.abs(x)<=EPS&&y>EPS){o.push(a);}}
 return[i,o];}
function clip(raw,region,offset=[0,0,0],cavity=true){
 const keep=[],pieces=[],rim=[],cav=[];let clipped=0,areaRemoved=0;
 const localPlanes=region.planes.map(z=>({n:z.n,d:z.d-dot(z.n,offset)})),b=shift(region.box,mul(offset,-1));
 for(let i=0;i<raw.length;i+=27){const p=[point(raw,i),point(raw,i+9),point(raw,i+18)],n=point(raw,i+3),c=point(raw,i+6);
  const tb={lo:[0,1,2].map(j=>Math.min(...p.map(v=>v[j]))),hi:[0,1,2].map(j=>Math.max(...p.map(v=>v[j])))};if(tb.lo.some((x,j)=>x>b.hi[j]+EPS||tb.hi[j]<b.lo[j]-EPS)){keep.push(...raw.subarray(i,i+27));continue;}
  let q=p,out=[];for(const h of localPlanes){const [inside,outside]=split(q,h);if(outside.length>=3)out.push(outside);q=inside;if(q.length<3)break;}
  if(q.length<3){keep.push(...raw.subarray(i,i+27));continue;}
  let qa=0;for(let j=1;j+1<q.length;j++)qa+=area(q[0],q[j],q[j+1]);if(qa<1e-8){keep.push(...raw.subarray(i,i+27));continue;}
  for(const f of out)poly(keep,f,n,c);const data=[];poly(data,q,n,c);if(!data.length)continue;clipped++;areaRemoved+=qa;
  if(dot(n,region.normal)>.26){pieces.push({data,area:qa,center:mul(q.reduce(add,[0,0,0]),1/q.length),normal:n});if(cavity){const push=region.depth*.54,cavityColor=c.map((v,k)=>Math.min(.33,v*.24+([.055,.069,.086][k]))),deeper=q.map(v=>sub(v,mul(region.normal,Math.max(0,Math.min(push,dot(region.normal,add(v,offset))-region.floor-.025)))));poly(cav,deeper,n,cavityColor);
    for(let j=0;j<q.length;j++){const k=(j+1)%q.length,a=q[j],b=q[k];if(localPlanes.slice(0,-2).some(h=>Math.abs(dot(h.n,a)-h.d)<1e-5&&Math.abs(dot(h.n,b)-h.d)<1e-5)){const cc=[.35,.38,.41];tri(rim,a,b,deeper[k],null,cc);tri(rim,a,deeper[k],deeper[j],null,cc);}}
   }}
 }
 return{data:new Float32Array([...keep,...cav,...rim]),pieces,clipped,areaRemoved,originalTriangles:raw.length/27};
}
function faceCandidate(raw,m,records,seed,face){
 const pos=origin(m),bb=bounds(raw),axis='xyz'.indexOf(m.axis||'x'),obstacles=records.filter(x=>x.id!==m.id&&validBox(x.worldBounds)).map(x=>x.worldBounds),rng=random(seed),candidates=[];
 const normals=face?[norm(face)]:[[0,0,1],[0,1,0],[1,0,0],[-1,0,0],[0,0,-1],[0,-1,0]];
 for(const N of normals){
  const ni=N.findIndex(x=>Math.abs(x)>.9);if(ni<0)continue;
  for(let i=0;i<raw.length;i+=27){const n=point(raw,i+3),facing=dot(n,N);if(facing<.64)continue;const a=point(raw,i),b=point(raw,i+9),c=point(raw,i+18),A=area(a,b,c);if(A<.028)continue;const q=mul(add(add(a,b),c),1/3),p=add(q,pos);if(Math.abs(q[axis])>1.12&&m.type!=='solar')continue;
   const outward=merge(box(add(p,mul(N,.10)),.20),box(add(p,mul(N,1.65)),.20));if(obstacles.some(b=>overlap(outward,b)))continue;
   const central=1/(1+Math.hypot(...q)*.23),vis=ni===2&&N[2]>0?1.35:ni===1&&N[1]>0?1.26:ni===0&&N[0]>0?.76:.34,side=ni===axis?.50:1.35;
   candidates.push({q,p,N,score:Math.sqrt(A)*central*vis*side*(.82+.36*rng()),area:A,ni});
  }
 }
 candidates.sort((a,b)=>b.score-a.score);
 if(!candidates.length)return null;
 return {candidate:candidates[0],box:bb};
}
function regionFor(raw,m,records,aff,eventId){
 const seed=aff.damageSeed??hash(eventId+':'+m.id),rng=random(seed),anchor=aff.anchor,validAnchor=anchor?.centre?.length===3&&anchor.centre.every(Number.isFinite)&&anchor.normal?.length===3&&anchor.normal.filter(x=>Math.abs(x)===1).length===1&&anchor.normal.every(x=>x===0||Math.abs(x)===1),f=validAnchor?{candidate:{p:anchor.centre,q:sub(anchor.centre,origin(m)),N:anchor.normal,ni:anchor.normal.findIndex(x=>Math.abs(x)===1)},box:bounds(raw)}:faceCandidate(raw,m,records,seed,aff.face||aff.normal);if(!f)return null;const {candidate:c,box:bb}=f,N=c.N,axis=c.ni,ta=[0,1,2].filter(x=>x!==axis),U=[0,0,0],V=[0,0,0];U[ta[0]]=1;V[ta[1]]=1;
 const critical=aff.severity==='critical'||aff.severity==='replacing',rad=critical?.86:.56,depth=critical?.70:.47,rx=Math.min(rad*(.9+.16*rng()),(bb.hi[ta[0]]-bb.lo[ta[0]])*.46),ry=Math.min(rad*(.86+.19*rng()),(bb.hi[ta[1]]-bb.lo[ta[1]])*.46);
 const ang=[0,1,2,3,4,5,6,7].map(j=>j*Math.PI/4),ring=ang.map(t=>add(c.p,add(mul(U,rx*Math.cos(t)*(.93+.1*rng())),mul(V,ry*Math.sin(t)*(.93+.1*rng()))))),planes=[];
 for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length],edge=sub(q,p),n=norm(add(mul(U,dot(edge,V)),mul(V,-dot(edge,U))));planes.push({n,d:dot(n,p)});}
 const floor=dot(N,c.p)-depth,ceiling=dot(N,c.p)+Math.max(.70,depth*.9);planes.push({n:mul(N,-1),d:-floor},{n:N,d:ceiling});
 const ext=ring.flatMap(v=>[add(v,mul(N,-depth)),add(v,mul(N,ceiling-dot(N,c.p)))]),b={lo:[0,1,2].map(j=>Math.min(...ext.map(x=>x[j]))),hi:[0,1,2].map(j=>Math.max(...ext.map(x=>x[j])))};
 return{normal:N,planes,depth,box:b,centre:c.p,floor,ceiling,critical,seed,ring,thin:m.type==='truss'||(m.type==='solar'&&Math.hypot(...c.q)>1.45)};
}
function splitFragments(pieces){
 const out=[];
 function splitTri(a,b,c,n,col,depth=0){const v=[a,b,c],edge=[[0,1],[1,2],[2,0]].map(([i,j])=>({i,j,l:Math.hypot(...sub(v[i],v[j]))})).sort((a,b)=>b.l-a.l)[0];if(edge.l>.66&&depth<5){const k=3-edge.i-edge.j,p=mix(v[edge.i],v[edge.j],.5);if((edge.i+1)%3===edge.j){splitTri(v[edge.i],p,v[k],n,col,depth+1);splitTri(p,v[edge.j],v[k],n,col,depth+1);}else{splitTri(v[edge.j],p,v[k],n,col,depth+1);splitTri(p,v[edge.i],v[k],n,col,depth+1);}return;}
  const data=[];tri(data,a,b,c,n,col);if(data.length)out.push({data,area:area(a,b,c)});
 }
 for(const f of pieces)for(let i=0;i<f.data.length;i+=27){const a=f.data.slice(i,i+3),b=f.data.slice(i+9,i+12),c=f.data.slice(i+18,i+21),n=f.data.slice(i+3,i+6),col=f.data.slice(i+6,i+9);splitTri(a,b,c,n,col);}
 return out.sort((a,b)=>b.area-a.area);
}
function fragmentMesh(pieces,slot,count,seed,source){
 if(!pieces.length||slot>=pieces.length)return null;const p=pieces[slot],raw=new Float32Array(p.data),centre=mul(Array.from({length:raw.length/9},(_,i)=>point(raw,i*9)).reduce(add,[0,0,0]),9/raw.length);let radius=0;
 for(let i=0;i<raw.length;i+=9){const v=sub(point(raw,i),centre);raw.set(v,i);radius=Math.max(radius,Math.hypot(...v));}
 if(radius<.035)return null;const rng=random(seed),out=[];for(let i=0;i<raw.length;i+=27){const a=point(raw,i),b=point(raw,i+9),c=point(raw,i+18),n=point(raw,i+3),col=point(raw,i+6);tri(out,a,b,c,n,col);const thickness=.025+.021*rng(),d=mul(n,-thickness),A=add(a,d),B=add(b,d),C=add(c,d),dark=col.map(x=>x*.53);tri(out,A,C,B,mul(n,-1),dark);for(const [x,y,X,Y] of [[a,b,A,B],[b,c,B,C],[c,a,C,A]]){tri(out,x,X,Y,null,dark);tri(out,x,Y,y,null,dark);}}
 return{data:new Float32Array(out),origin:add(centre,source),radius:radius+.052};
}
function lampPosition(raw,region,p){let best=null,score=Infinity;for(let i=0;i<raw.length;i+=27){const n=point(raw,i+3);if(dot(n,region.normal)<.8)continue;const a=point(raw,i),b=point(raw,i+9),c=point(raw,i+18);if(area(a,b,c)<.018)continue;const q=add(mul(add(add(a,b),c),1/3),p);if(region.planes.every(h=>dot(h.n,q)<h.d+.10))continue;const d=Math.hypot(...sub(q,region.centre));if(d<score&&d<1.65){best=add(q,mul(n,.045));score=d;}}return best;}
function routeFor(fragment,region,records,moduleId,seed){
 const rng=random(seed),N=region.normal,U=norm(cross(N,Math.abs(N[1])>.5?[0,0,1]:[0,1,0])),V=cross(N,U),r=fragment.radius,others=records.filter(m=>m.id!==moduleId&&validBox(m.worldBounds)).map(m=>m.worldBounds),start=fragment.origin;
 for(let k=0;k<18;k++){const a=k*Math.PI*2/18+rng()*.1,d=norm(add(N,add(mul(U,.18*Math.cos(a)),mul(V,.18*Math.sin(a))))),end=add(start,mul(d,3.1+1.8*rng())),swept=merge(box(start,r),box(end,r));if(!others.some(b=>overlap(swept,b)))return{start,end,d};}
 return null;
}
function lampRaw(){const a=[],s=.095,h=.055,p=[[-s,-h,-s],[s,-h,-s],[s,h,-s],[-s,h,-s],[-s,-h,s],[s,-h,s],[s,h,s],[-s,h,s]],color=[1,.075,.027];for(const f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]){tri(a,p[f[0]],p[f[1]],p[f[2]],null,color);tri(a,p[f[0]],p[f[2]],p[f[3]],null,color);}return new Float32Array(a);}
const lamp=lampRaw(),darkLamp=new Float32Array(lamp);for(let i=0;i<darkLamp.length;i+=9)for(let j=6;j<9;j++)darkLamp[i+j]*=.19;
function create(){
 const cache=new Map(),stats={hits:0,misses:0};function memo(key,make){if(cache.has(key)){stats.hits++;const v=cache.get(key);cache.delete(key);cache.set(key,v);return v;}stats.misses++;const v=make();if(cache.size>=CACHE)cache.delete(cache.keys().next().value);cache.set(key,v);return v;}
 function frame(view,records,opts={}){
  const e=view?.incident,phase=view?.phase||e?.phase,p=clamp(Number(view?.phaseProgress)||0),visual=(opts.elapsed??view?.elapsed??0),start=Number(e?.startElapsed??e?.startTime??opts.startElapsed??e?.startCycle??0),age=Math.max(0,visual-start),overrides=[],effects=[],coverOverrides=[],hiddenIds=[],blockedFragments=[],shownFragments=[];if(!view?.active||!e||phase==='complete')return{moduleOverrides:overrides,effects,coverOverrides,hiddenIds,blockedFragments,shownFragments,stats:{...stats,cacheSize:cache.size}};
  const affected=(e.affected||[]).slice(0,12),fragments=(e.fragments||[]).slice(0,LIMIT),activeDamage=phase!=='warning'&&(phase!=='impact'||p>.10),affectedMap=new Map(affected.map(a=>[String(a.id),a])),regionMap=new Map(),lookup=new Map(records.map(m=>[String(m.id),m])),completed=a=>a.repaired===true||a.replaced===true||['repaired','replaced','complete','completed'].includes(a.state)||['repaired','replaced','complete','completed'].includes(a.status);
  for(const a of affected){const live=lookup.get(String(a.id)),p0=a.position;if(!live&&(!Array.isArray(p0)||p0.length!==3||!p0.every(Number.isFinite)||!a.moduleType))continue;const m=live||{id:a.id,type:a.moduleType,x:p0[0],y:p0[1],z:p0[2],axis:a.axis,direction:a.direction,level:a.level};const level=live?(opts.levelOf?.(m)||m.level||a.level||1):(a.level||m.level||1),raw=opts.modelOf?.(m,level)||g.OrbitModels.makeOriented(m.type,m.id,level,axisOf(m)),key='severe:'+e.id+':'+m.id+':'+level+':'+(a.damageSeed??'auto')+':'+a.severity,damage=memo(key,()=>{const region=regionFor(raw,m,records,a,e.id);if(!region)return null;const cut=clip(raw,region,origin(m),!region.thin);return{region,cut,fragments:splitFragments(cut.pieces),lamp:lampPosition(raw,region,origin(m))};});if(!damage)continue;
   regionMap.set(String(a.id),damage.region);const repaired=completed(a);
   if(activeDamage&&!repaired&&live){if(a.removed===true||a.state==='removed'||a.status==='removed'){hiddenIds.push(m.id);}else if(damage.cut.clipped){overrides.push({id:m.id,key:key+':body',data:damage.cut.data,pos:origin(m),rotationY:0,scale:[1,1,1],static:true,clipped:damage.cut.clipped,originalTriangles:damage.cut.originalTriangles,areaRemoved:damage.cut.areaRemoved});}}
   if(!repaired&&damage.lamp&&live){const lit=Math.floor(visual*4+hash(a.id)%3)%2===0,lp=damage.lamp;effects.push({key:'severe-lamp:'+(lit?'on':'off'),data:lit?lamp:darkLamp,pos:lp,rotationY:0,scale:[1,1,1],localLight:lit?1:.20,importantLamp:true,kind:'alarm',moduleId:m.id});}
   if(!activeDamage)continue;const pieces=damage.fragments,logical=fragments.filter(f=>String(f.moduleId)===String(m.id));
   for(let i=0;i<logical.length;i++){const f=logical[i];if(f.state==='cleared')continue;const fk=key+':fragment:'+f.id,frag=memo(fk,()=>{const q=fragmentMesh(pieces,i,logical.length,f.seed??hash(f.id),origin(m));if(!q)return null;const route=f.routeExamined===true?f.driftRoute:routeFor(q,damage.region,records,m.id,f.seed??f.id);return route?{...q,route}:null;});if(!frag){blockedFragments.push(f.id);continue;}
    const drift=phase==='impact'?clamp(p*.38):clamp(.38+Math.max(0,age)*.028,.38,1),d=frag.route,obstacles=records.filter(x=>x.id!==m.id&&validBox(x.worldBounds)).map(x=>x.worldBounds),clear=p=>!obstacles.some(b=>overlap(merge(box(d.start,frag.radius),box(p,frag.radius)),b));let safeDrift=drift;if(!clear(mix(d.start,d.end,safeDrift))){if(!clear(d.start)){blockedFragments.push(f.id);continue;}let lo=0,hi=safeDrift;for(let j=0;j<14;j++){const t=(lo+hi)*.5;if(clear(mix(d.start,d.end,t)))lo=t;else hi=t;}safeDrift=lo;}const dpos=mix(d.start,d.end,safeDrift),collect=Number(f.collectionProgress),collectionPos=f.collectorPosition||f.collectionPosition,collectTarget=Array.isArray(collectionPos)&&collectionPos.length===3&&collectionPos.every(Number.isFinite)?collectionPos:null;
    const requestedCollect=f.state==='collecting'&&Number.isFinite(collect)&&collectTarget,collectionSweep=requestedCollect?merge(box(dpos,frag.radius),box(collectTarget,frag.radius)):null,collectSafe=collectionSweep&&!records.filter(x=>x.id!==m.id&&validBox(x.worldBounds)).some(x=>overlap(collectionSweep,x.worldBounds)),pos=collectSafe?mix(dpos,collectTarget,clamp(collect)):dpos;
    effects.push({key:fk,data:frag.data,pos,rotationY:age*(.18+(hash(f.id)%19)*.015),scale:[1,1,1],localLight:.18,kind:'fragment',fragmentId:f.id,moduleId:m.id,state:f.state});shownFragments.push(f.id);
   }
  }
  if(activeDamage&&Array.isArray(opts.coverDescriptors)){const coverDamaged=new Set((opts.coveredIds||[]).map(String));for(const c of opts.coverDescriptors){if(c.rotationY||c.scale?.some(x=>x!==1)||!c.data)continue;let data=c.data,changed=false,regions=[];const p0=c.pos||[0,0,0],b=shift(bounds(data),p0);
   for(const a of affected){if(completed(a)||!coverDamaged.has(String(a.id)))continue;const r=regionMap.get(String(a.id));if(!r)continue;const grown={...r,planes:r.planes.slice(),box:merge(r.box,shift(r.box,mul(r.normal,1.5)))};grown.planes[grown.planes.length-1]={n:r.normal,d:r.ceiling+1.5};if(overlap(b,grown.box))regions.push(grown);}
   if(regions.length){const k='severe-cover:'+e.id+':'+c.key+':'+regions.map(x=>x.seed).join(',');const out=memo(k,()=>{let d=data,changed=false;for(const r of regions){const q=clip(d,r,p0,false);if(q.clipped){d=q.data;changed=true;}}return{data:d,changed};});if(out.changed)coverOverrides.push({...c,key:k,data:out.data});}
  }}
  return{moduleOverrides:overrides,effects,coverOverrides,hiddenIds,blockedFragments,shownFragments,affectedIds:[...affectedMap.keys()],stats:{...stats,cacheSize:cache.size}};
 }
 return{frame,stats:()=>({...stats,cacheSize:cache.size}),reset:()=>cache.clear()};
}
function prepare(affected,fragments,records,eventId){const anchors={},routes={};for(const a of affected){const m=records.find(x=>x.id===a.id);if(!m)continue;const raw=g.OrbitModels.makeOriented(m.type,m.id,a.level||m.level||1,axisOf(m)),region=regionFor(raw,m,records,a,eventId);if(!region)continue;anchors[a.id]={centre:region.centre.slice(),normal:region.normal.slice()};const cut=clip(raw,region,origin(m),!region.thin),pieces=splitFragments(cut.pieces),list=fragments.filter(f=>f.moduleId===a.id);for(let i=0;i<list.length;i++){const f=list[i],frag=fragmentMesh(pieces,i,list.length,f.seed??hash(f.id),origin(m)),route=frag&&routeFor(frag,region,records,m.id,f.seed??f.id);routes[f.id]=route?{start:route.start.slice(),end:route.end.slice(),d:route.d.slice()}:null;}}return{anchors,routes};}
g.OrbitSevereVisual={create,clip,regionFor,prepare,maxFragments:LIMIT,maxCache:CACHE};
})(typeof window!=='undefined'?window:globalThis);
