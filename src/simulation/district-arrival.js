(function(g){
'use strict';
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=v=>mul(v,1/(Math.hypot(...v)||1)),clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*x*(10+x*(-15+6*x))};
function extend(rect,W,H){
 const [x,y,w,h]=rect,cx=x+w/2,cy=y+h/2,edges=[{side:'left',d:cx/W},{side:'right',d:(W-cx)/W},{side:'top',d:cy/H},{side:'bottom',d:(H-cy)/H}].sort((a,b)=>a.d-b.d),side=edges[0].side;
 const area=side==='left'?[0,0,x+w,H]:side==='right'?[x,0,W-x,H]:side==='top'?[0,0,W,y+h]:[0,y,W,H-y];return {side,area,rect:rect.slice(),width:W,height:H};
}
function camera(view,base){
 const R=view.rect,A=view.area,e=norm(base.eye||[.14,.79,1]),r=norm(cross(Math.abs(e[1])>.9999?[0,0,1]:[0,1,0],e)),u=norm(cross(e,r)),s=R[3]/(2*base.halfHeight),gx=R[0]+R[2]/2,gy=R[1]+R[3]/2,nx=A[0]+A[2]/2,ny=A[1]+A[3]/2,target=add(base.target||[0,0,0],add(mul(r,(nx-gx)/s),mul(u,(gy-ny)/s)));
 return {...base,halfHeight:A[3]/(2*s),target,aspect:A[2]/A[3],basis:{e,r,u,s,gx:nx,gy:ny}};
}
function project(p,cam){const {r,u,s,gx,gy}=cam.basis,q=sub(p,cam.target);return [gx+dot(q,r)*s,gy-dot(q,u)*s]}
function world(x,y,z,cam){const {r,u,e,s,gx,gy}=cam.basis;return add(cam.target,add(add(mul(r,(x-gx)/s),mul(u,(gy-y)/s)),mul(e,z)))}
function boxShape(m){const p=[m.x,m.y,m.z];return {lo:sub(m.worldBounds.lo,p),hi:sub(m.worldBounds.hi,p)}}
function cargoShape(r){return {lo:r.sweep.lo.map((v,i)=>v-Math.min(r.gate[i],r.dock[i])),hi:r.sweep.hi.map((v,i)=>v-Math.max(r.gate[i],r.dock[i]))}}
function collision(a,b,shape,obstacles){
 for(const q of obstacles){let lo=0,hi=1;for(let j=0;j<3;j++){const l=q.lo[j]-shape.hi[j]+1e-5,h=q.hi[j]-shape.lo[j]-1e-5,d=b[j]-a[j];if(Math.abs(d)<1e-10){if(a[j]<l||a[j]>h){lo=2;break}}else{let p=(l-a[j])/d,t=(h-a[j])/d;if(p>t)[p,t]=[t,p];lo=Math.max(lo,p);hi=Math.min(hi,t);if(lo>hi){lo=2;break}}}if(lo<=hi&&hi>=0&&lo<=1)return true;}return false;
}
function valid(p,shape){return p.every((v,j)=>v+shape.lo[j]>=-64&&v+shape.hi[j]<=64)}
function extent(shape,cam){const {r,u,s}=cam.basis,p=[(shape.lo[0]+shape.hi[0])*.5,(shape.lo[1]+shape.hi[1])*.5,(shape.lo[2]+shape.hi[2])*.5],h=shape.hi.map((x,i)=>(x-shape.lo[i])*.5),x=(Math.abs(dot(p,r))+h.reduce((v,q,i)=>v+q*Math.abs(r[i]),0))*s,y=(Math.abs(dot(p,u))+h.reduce((v,q,i)=>v+q*Math.abs(u[i]),0))*s;return [x,y]}
function plan(state,zone,view,cam){
 const ev=state.event,installed=zone.modules.slice(0,ev.before.installed),obstacles=installed.map(x=>x.worldBounds);let dest,start,shape;
 if(ev.kind==='build'||ev.kind==='bootstrap'){const m=zone.modules[ev.moduleId],last=m.route.segments.at(-1);dest=[m.x,m.y,m.z];start=add(dest,last.a);shape=boxShape(m);}
 else if(ev.route){dest=ev.route.dock.slice();start=ev.route.gate.slice();shape=cargoShape(ev.route);}
 else return null;
 const {side,area:A,width:W,height:H}=view,[ex,ey]=extent(shape,cam),vertical=side==='left'||side==='right',edge=side==='left'?-ex-3:side==='right'?W+ex+3:side==='top'?-ey-3:H+ey+3,axis=norm(sub(start,dest)),maxHold=Math.hypot(...sub(start,dest)),{e}=cam.basis,candidates=[];
 function within(p){const q=project(p,cam);return q[0]>=A[0]+ex+1&&q[0]<=A[0]+A[2]-ex-1&&q[1]>=A[1]+ey+1&&q[1]<=A[1]+A[3]-ey-1}
 if(!within(dest))return null;
 for(const dist of [8,6,10,4.5,12,3,15,2,18,1,22,.5]){
  if(dist>maxHold)continue;const hold=add(dest,mul(axis,dist));if(!valid(hold,shape)||!within(hold)||collision(hold,dest,shape,obstacles))continue;
  const q=project(hold,cam),z0=dot(sub(hold,cam.target),e),lower=vertical?A[1]+ey+4:A[0]+ex+4,upper=vertical?A[1]+A[3]-ey-4:A[0]+A[2]-ex-4,focus=vertical?q[1]:q[0];
  let offsets=[0,-40,40,-90,90,-160,160,(upper-lower)*.28,-(upper-lower)*.28],depths=[0,8,-8,16,-16,24,-24,36,-36,48,-48];
  for(const off of offsets){const zc=Math.max(lower,Math.min(upper,focus+off));for(const dz of depths){
   const entry=vertical?world(edge,zc,z0+dz,cam):world(zc,edge,z0+dz,cam);if(!valid(entry,shape))continue;
   if(!collision(entry,hold,shape,obstacles)){const score=Math.hypot(...sub(entry,hold))+dist+Math.abs(dz)*.04;candidates.push({points:[entry,hold,dest],shape,score,kind:ev.kind,side,edge:true});}
  }}
  if(candidates.length)break;
  for(const off of offsets.slice(0,5))for(const dz of depths.slice(1)){
   const zc=Math.max(lower,Math.min(upper,focus+off)),entry=vertical?world(edge,zc,z0+dz,cam):world(zc,edge,z0+dz,cam);if(!valid(entry,shape))continue;
   for(const t of [.32,.58,.80]){const screen=project(entry,cam),x=screen[0]+(q[0]-screen[0])*t,y=screen[1]+(q[1]-screen[1])*t;
    for(const depth of [z0+dz,z0+dz*.5,z0-dz*.55]){const waypoint=world(x,y,depth,cam);if(!within(waypoint)||!valid(waypoint,shape)||collision(entry,waypoint,shape,obstacles)||collision(waypoint,hold,shape,obstacles))continue;
     const score=Math.hypot(...sub(entry,waypoint))+Math.hypot(...sub(waypoint,hold))+dist+1;candidates.push({points:[entry,waypoint,hold,dest],shape,score,kind:ev.kind,side,edge:true});}
   }}
  if(candidates.length)break;
 }
 if(!candidates.length)return null;candidates.sort((a,b)=>a.score-b.score);const selected=candidates[0];selected.lengths=selected.points.slice(1).map((p,i)=>Math.hypot(...sub(p,selected.points[i])));selected.total=selected.lengths.reduce((a,b)=>a+b,0);return selected;
}
function sample(route,phase){
 let p=clamp(phase),remaining=p*route.total;for(let i=0;i<route.lengths.length;i++){const L=route.lengths[i];if(remaining<=L||i===route.lengths.length-1){const q=ease(clamp(remaining/(L||1))),a=route.points[i],b=route.points[i+1];return a.map((v,j)=>v+(b[j]-v)*q)}remaining-=L}return route.points.at(-1).slice();
}
function motion(route,state){const p=state.phase;return route.kind==='build'||route.kind==='bootstrap'?sample(route,p/.76):p<.36?sample(route,p/.36):p>.76?sample(route,(1-p)/.24):route.points.at(-1).slice()}
g.OrbitDistrictArrival={extend,camera,project,world,plan,sample,motion,collision,extent};
})(typeof window!=='undefined'?window:globalThis);