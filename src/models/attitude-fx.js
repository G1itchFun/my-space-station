(function(g){
'use strict';
const cache=new Map(),TAU=Math.PI*2,maxRadius=.064,limit=144,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=v=>mul(v,1/(Math.hypot(...v)||1)),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const inverseAxis=a=>a==='y'?'-y':a==='-y'?'y':a==='z'?'-z':a==='-z'?'z':a;
function style(rotation={}){
 const axis=rotation.rotationAxis||rotation.axis||[0,1,0],torque=rotation.turnTorque||[0,0,0],angle=Number(rotation.angle)||0,max=Math.abs(Number(rotation.angleMax)||angle)||1,progress=clamp(1-Math.abs(angle)/max),sign=dot(axis,torque)*Math.sign(angle||rotation.angleMax||1),brake=sign>0;
 const pulse=Math.floor(progress*(brake?6:4)+(Number(rotation.turnSeed)||0)%3*.19)%3;
 return {kind:brake?'brake':'accelerate',pulse,progress};
}
function mesh(index,yaw,pitch,throttle,axis='x',clearance=Infinity,rotation={}){
 const V=g.OrbitVectorEight,s=style(rotation),v=Math.floor(clamp(Number(throttle)||0)*1000+1e-9)/1000,cl=Number.isFinite(clearance)?Math.max(0,Math.floor(clearance*1000+1e-9)/1000):Infinity;
 const key='attitude-fx:'+axis+':'+index+':'+yaw.toFixed(5)+':'+pitch.toFixed(5)+':'+v.toFixed(3)+':'+(Number.isFinite(cl)?cl.toFixed(3):'inf')+':'+s.kind+':'+s.pulse;
 if(cache.has(key)){const q=cache.get(key);cache.delete(key);cache.set(key,q);return q;}
 const origin=V.exit(index,yaw,pitch,axis),d=norm(V.exhaust(index,yaw,pitch,axis)),baseline=V.plume(index,yaw,pitch,v,axis,cl);
 let L=0;for(let i=0;i<baseline.length;i+=9)L=Math.max(L,dot(sub([baseline[i],baseline[i+1],baseline[i+2]],origin),d));L=Math.max(0,Math.min(L,Number.isFinite(cl)?cl-.075:L,.43*v));if(L<.018)return {key,data:new Float32Array(0),localLight:1,length:0,kind:s.kind,pulse:s.pulse};
 const m=V.mounts[index],u=norm(cross(Math.abs(d[1])>.85?[1,0,0]:[0,1,0],d)),w=cross(d,u),inv=inverseAxis(axis),A=[];
 const strength=[.89,1,.96][s.pulse],full=Math.min(maxRadius,(.055+.022*v)*strength),radii=[.025,full,full*.93,full*.65,full*.29],dist=[0,.21,.50,.79,1];
 const palette=s.kind==='accelerate'?[[1,.98,.90],[.87,.96,1],[.63,.84,1],[.43,.70,.96]]:[[1,.95,.81],[.99,.83,.56],[.80,.89,1],[.43,.70,.96]];
 const ring=[],localD=V.orient(d,inv),axialRadius=Math.sqrt(Math.max(0,1-localD[0]*localD[0]));
 for(let k=0;k<dist.length;k++){const center=add(origin,mul(d,L*dist[k])),local=V.orient(center,inv);let r=radii[k];
  if(Math.abs(local[0])-r*axialRadius<1.601){const guard=(m.ySign*local[1]+m.zSign*local[2]-.6252)/Math.SQRT2-.001;r=Math.min(r,Math.max(.006,guard));}
  const q=[];for(let j=0;j<8;j++){const a=(j+.5)*TAU/8;q.push(add(center,add(mul(u,Math.cos(a)*r),mul(w,Math.sin(a)*r))));}ring.push({center,points:q,radius:r});
 }
 function tri(a,b,c,colour){const n=norm(cross(sub(b,a),sub(c,a)));for(const p of [a,b,c])A.push(...p,...n,...colour)}
 for(let i=0;i<ring.length-1;i++){const a=ring[i].points,b=ring[i+1].points,col=palette[i].map((x,j)=>Math.min(1,x*(s.pulse===0&&i>0?.94:1)));for(let j=0;j<8;j++){const k=(j+1)%8;tri(a[j],a[k],b[k],col);tri(a[j],b[k],b[j],col);}}
 for(let j=0;j<8;j++){const k=(j+1)%8;tri(ring[0].center,ring[0].points[k],ring[0].points[j],palette[0]);tri(ring.at(-1).center,ring.at(-1).points[j],ring.at(-1).points[k],palette.at(-1));}
 const q={key,data:new Float32Array(A),localLight:1,length:L,radii:ring.map(x=>x.radius),kind:s.kind,pulse:s.pulse};
 if(cache.size>=limit)cache.delete(cache.keys().next().value);cache.set(key,q);return q;
}
g.OrbitAttitudeFX={plume:mesh,style,maxRadius,cacheSize:()=>cache.size};
})(typeof window!=='undefined'?window:globalThis);
