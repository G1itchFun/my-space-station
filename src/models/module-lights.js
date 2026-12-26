(function(g){
'use strict';
const important=new Set(['dock','storage','power','lab','workshop','shipyard','medical','fuel']),excluded=new Set(['core','robotBay','serviceBay','tug','jet','solarwing']),patterns=new Map(),PATTERN_CAP=192,POSE_CAP=8,CELL=3.2,EPS=.012;
const orient=(p,a)=>{const [x,y,z]=p;switch(a){case '-x':return[-x,y,-z];case 'y':return[-y,x,z];case '-y':return[y,-x,z];case 'z':return[-z,y,x];case '-z':return[z,y,-x];default:return p.slice()}},position=m=>[m.x||0,m.y||0,m.z||0],axis=m=>m.axis?(m.direction<0?'-':'')+m.axis:'x',add=(a,b)=>a.map((v,i)=>v+b[i]),box=points=>({lo:[0,1,2].map(k=>Math.min(...points.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...points.map(p=>p[k])))}),overlap=(a,b,pad=0)=>a.lo.every((v,i)=>Math.min(a.hi[i]+pad,b.hi[i])-Math.max(v-pad,b.lo[i])>1e-6);
function ray(raw,normal,u,v,x,y){let best=null;const a=normal.findIndex(k=>k!==0),sign=normal[a];for(let i=0;i<raw.length;i+=27){const ax=raw[i+u],ay=raw[i+v],bx=raw[i+9+u],by=raw[i+9+v],cx=raw[i+18+u],cy=raw[i+18+v],den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-9)continue;const s=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/den,t=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/den;if(s<-.0001||t<-.0001||s+t>1.0001)continue;const q=raw[i+a]*s+raw[i+9+a]*t+raw[i+18+a]*(1-s-t);if(!best||q*sign>best.q*sign)best={q,alignment:raw[i+a+3]*sign,rgb:[raw[i+6],raw[i+7],raw[i+8]]}}
 return best}
function protrusion(raw,a,s,u,v,cx,cy,w,h,plane){const limits=[[u,cx-w/2,1],[u,cx+w/2,-1],[v,cy-h/2,1],[v,cy+h/2,-1]];for(let i=0;i<raw.length;i+=27){const tri=[0,9,18].map(k=>[raw[i+k],raw[i+k+1],raw[i+k+2]]);if(tri.every(p=>(p[a]-plane)*s<=.001))continue;if(limits.some(([k,q,sign])=>tri.every(p=>(p[k]-q)*sign<0)))continue;let poly=tri;for(const [k,q,sign] of limits){const out=[];for(let j=0;j<poly.length;j++){const p=poly[j],r=poly[(j+1)%poly.length],dp=(p[k]-q)*sign,dr=(r[k]-q)*sign;if(dp>=0)out.push(p);if((dp>=0)!==(dr>=0)){const t=dp/(dp-dr);out.push(p.map((x,h)=>x+(r[h]-x)*t))}}poly=out;if(!poly.length)break}if(poly.some(p=>(p[a]-plane)*s>.001))return true}return false}
function surface(raw,n,u,v,cx,cy,w,h){const a=n.findIndex(x=>x!==0),s=n[a],samples=[];for(const x of [-.5,-.25,0,.25,.5])for(const y of [-.5,-.25,0,.25,.5]){const q=ray(raw,n,u,v,cx+x*w,cy+y*h);if(!q||q.alignment<.985||Math.max(...q.rgb)-Math.min(...q.rgb)>.20||Math.max(...q.rgb)<.26)return null;samples.push(q.q)}if(Math.max(...samples)-Math.min(...samples)>.002)return null;
 const q=s*Math.max(...samples.map(x=>x*s));if(Math.abs(q)<.23||protrusion(raw,a,s,u,v,cx,cy,w,h,q))return null;
 const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>{const p=[0,0,0];p[a]=q+s*EPS;p[u]=cx+x*w;p[v]=cy+y*h;return p});return{corners,n,plane:q,width:w,height:h}}
function makePattern(type,variant,level){const key=type+':'+variant+':'+level;if(patterns.has(key)){const p=patterns.get(key);patterns.delete(key);patterns.set(key,p);return p}
 const raw=g.OrbitModels.make(type,variant,level),high=important.has(type),w=high?.46:.19,h=high?.095:.085,patches=[];
 for(const n of [[0,0,1],[0,0,-1],[0,1,0]]){const u=0,v=n[1]?2:1,candidates=n[1]?[[0,.25],[-.63,.25],[.63,-.25],[0,-.30],[-.58,0],[.58,0],[0,0]]:type==='dock'?[[-.79,.37],[.79,.37],[-.79,-.28],[.79,-.28]]:[[0,-.27],[-.50,.26],[.50,.28],[0,.34],[-.62,-.32],[.62,-.32],[0,.02],[-.65,.02],[.65,.02]];
  let used=0;const wanted=high&&!n[1]?2:1,extra=[];for(const x of [0,-.55,.55,-.75,.75,-.90,.90,-.32,.32])for(const y of n[1]?[0,.25,-.25,.45,-.45,.55,-.55]:[-.36,.36,.48,-.48,0,.24,-.24,.60,-.60,.74,.9])extra.push([x,y]);
  for(const [ww,hh,grid] of [[w,h,candidates],[Math.min(w,.29),.065,candidates.concat(extra)],[.14,.055,extra]]){for(const [x,y] of grid){if(used>=wanted)break;if(type==='dock'&&!n[1]&&Math.abs(x)-ww/2<.45)continue;const p=surface(raw,n,u,v,x,y,ww,hh);if(!p)continue;if(patches.some(q=>q.n.join()===n.join()&&overlap(expandedBox(q.corners,.08),expandedBox(p.corners,.08))))continue;patches.push(p);used++}if(used>=wanted)break}
 }
 const p={key,patches,high};if(patterns.size>=PATTERN_CAP)patterns.delete(patterns.keys().next().value);patterns.set(key,p);return p
}
function expandedBox(points,pad){const b=box(points);return{lo:b.lo.map(x=>x-pad),hi:b.hi.map(x=>x+pad)}}
function bounds(raw){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<raw.length;i+=9)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],raw[i+k]);hi[k]=Math.max(hi[k],raw[i+k])}return{lo,hi}}
function mkQuad(out,p,n,col){const d=(a,b)=>a.map((x,i)=>x-b[i]),a=d(p[1],p[0]),b=d(p[2],p[0]),cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],reverse=cross.reduce((s,x,i)=>s+x*n[i],0)<0;for(const i of reverse?[0,2,1,0,3,2]:[0,1,2,0,2,3])out.push(...p[i],...n,...col)}
const white=[.97,.99,1],blue=[.61,.82,1],mark=[147/255,193/255,241/255];
function create(){
 const geometry=new Map(),sceneCache=new Map(),GEOM_CAP=512;
 function mesh(pattern,o,mask){const k='module-lights:'+pattern.key+':'+o+':'+mask;if(geometry.has(k)){const b=geometry.get(k);geometry.delete(k);geometry.set(k,b);return b}const raw=[];for(let i=0;i<pattern.patches.length;i++)if(mask&(1<<i)){const p=pattern.patches[i],corners=p.corners.map(v=>orient(v,o)),normal=orient(p.n,o);mkQuad(raw,corners,normal,pattern.high?i%2===0?white:blue:mark)}
 const data=new Float32Array(raw);if(geometry.size>=GEOM_CAP)geometry.delete(geometry.keys().next().value);geometry.set(k,data);return data}
 function frame(records,opts={}){
  const levelOf=typeof opts.levelOf==='function'?opts.levelOf:m=>opts.levels?.[m.id]||m.level||1,orientOf=typeof opts.orientationOf==='function'?opts.orientationOf:axis,covers=(opts.coverVolumes||[]).map(o=>o.worldBounds||o).filter(b=>b?.lo?.length===3&&b?.hi?.length===3),covered=new Set(opts.coveredIds||[]),valid=records.filter(m=>m&&Number.isFinite(m.x)&&Number.isFinite(m.z));
  const entries=valid.map(m=>({m,level:Math.max(1,Math.min(3,Number(levelOf(m))||1)),o:orientOf(m),variant:Math.abs(Number(m.variant??m.id)||0)%2,pos:position(m)})),sig=entries.map(e=>[e.m.id,e.m.type,e.level,e.o,e.variant,...e.pos]).join(';')+'|'+covers.map(b=>b.lo.join(',')+':'+b.hi.join(',')).join(';')+'|'+[...covered].join(',');
  let poses=sceneCache.get(sig);
  if(!poses){
   const cells=new Map(),span=b=>[b.lo.map(v=>Math.floor(v/CELL)),b.hi.map(v=>Math.floor(v/CELL))],visit=(b,f)=>{const [lo,hi]=span(b);for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)f(x+','+y+','+z)};
   function insert(b,id){visit(b,k=>{if(!cells.has(k))cells.set(k,[]);cells.get(k).push({b,id})})}
   for(const e of entries){const b=e.m.worldBounds||bounds(g.OrbitModels.makeOriented(e.m.type,e.variant,e.level,e.o));insert(e.m.worldBounds?b:{lo:add(b.lo,e.pos),hi:add(b.hi,e.pos)},e.m.id)}
   for(const b of covers)insert(b,null);
   poses=[];for(const e of entries){const m=e.m;if(excluded.has(m.type)||covered.has(m.id)||!g.OrbitModels.types.includes(m.type))continue;const pattern=makePattern(m.type,e.variant,e.level);let mask=0;
    for(let i=0;i<pattern.patches.length;i++){const p=pattern.patches[i],points=p.corners.map(q=>add(orient(q,e.o),e.pos)),n=orient(p.n,e.o),probe=expandedBox([...points,...points.map(q=>q.map((v,k)=>v+n[k]*.18))],.006);let clear=true;visit(probe,k=>{for(const ob of cells.get(k)||[])if(ob.id!==m.id&&overlap(probe,ob.b))clear=false});if(clear)mask|=1<<i}
    if(mask)poses.push({id:m.id,type:m.type,high:pattern.high,key:'module-lights:'+pattern.key+':'+e.o+':'+mask,data:mesh(pattern,e.o,mask),pos:e.pos,rotationY:0,scale:[1,1,1],mask})
   }
   sceneCache.set(sig,poses);while(sceneCache.size>POSE_CAP)sceneCache.delete(sceneCache.keys().next().value)
  }else{sceneCache.delete(sig);sceneCache.set(sig,poses)}
  const elapsed=Number(opts.elapsed)||0;return poses.map(d=>{const pulse=Math.round((.54+.12*Math.sin(elapsed*.78+(d.id||0)*1.73))*8)/8;return{...d,static:d.high,localLight:d.high?.94:pulse,importantLamp:d.high,lamp:true}})
 }
 function districtFrame(state,resource,opts={}){if(!state||!resource||typeof resource.schedule!=='function'||!state.event||!Number.isSafeInteger(state.event.before?.installed))return [];const plan=resource.schedule(state.activeZone),records=plan.zone.modules.slice(0,state.event.before.installed);return frame(records,{...opts,levelOf:()=>1}).map(d=>({...d,key:'district:'+d.key,kind:'moduleLamp',districtId:state.activeZone,globalId:state.activeZone+':'+d.id}))}
 return Object.freeze({frame,districtFrame,get stats(){return{patterns:patterns.size,geometry:geometry.size,poses:sceneCache.size}}})
}
g.OrbitModuleLights=Object.freeze({create,pattern:makePattern,surface,ray,protrusion});
})(typeof window!=='undefined'?window:globalThis);