(function(g){
'use strict';
const memo=new WeakMap(),one=[1,1,1],origin=[0,0,0],EPS=1e-7;
function oneBox(item){
 const mesh=item?.mesh;let b=mesh?.bounds||mesh?.localBounds;if(!b)return null;const hinge=item.hinge;if(hinge&&hinge.axis&&Math.abs(hinge.angle)>1e-12){const a=hinge.axis,n=Math.hypot(...a)||1,[x,y,z]=a.map(v=>v/n),c=Math.cos(hinge.angle),s=Math.sin(hinge.angle),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const X of [b[0][0],b[1][0]])for(const Y of [b[0][1],b[1][1]])for(const Z of [b[0][2],b[1][2]]){const d=x*X+y*Y+z*Z,q=[c*X+s*(y*Z-z*Y)+(1-c)*x*d,c*Y+s*(z*X-x*Z)+(1-c)*y*d,c*Z+s*(x*Y-y*X)+(1-c)*z*d];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k]);}}b=[lo,hi];}
 const pos=item.pos||origin,sc=typeof item.scale==='number'?[item.scale,item.scale,item.scale]:item.scale||one,ang=item.rotationY||0;
 const key=item.static===true&&!item.hinge?[pos[0],pos[1],pos[2],sc[0],sc[1],sc[2],ang].join(':'):null;let m;
 if(key){m=memo.get(mesh);if(!m){m=new Map();memo.set(mesh,m)}const previous=m.get(key);if(previous)return previous;}
 const l=b[0],h=b[1],cx=(l[0]+h[0])*.5*sc[0],cy=(l[1]+h[1])*.5*sc[1],cz=(l[2]+h[2])*.5*sc[2],hx=(h[0]-l[0])*.5*Math.abs(sc[0]),hy=(h[1]-l[1])*.5*Math.abs(sc[1]),hz=(h[2]-l[2])*.5*Math.abs(sc[2]),c=Math.cos(ang),s=Math.sin(ang),x=pos[0]+c*cx+s*cz,y=pos[1]+cy,z=pos[2]-s*cx+c*cz,rx=Math.abs(c)*hx+Math.abs(s)*hz,rz=Math.abs(s)*hx+Math.abs(c)*hz;
 const result={lo:[x-rx-EPS,y-hy-EPS,z-rz-EPS],hi:[x+rx+EPS,y+hy+EPS,z+rz+EPS]};
 if(m){if(m.size>=192)m.delete(m.keys().next().value);m.set(key,result)}return result;
}
function make(items){const out=[];for(const item of items){const b=oneBox(item);if(b)out.push(b)}return out}
g.OrbitSceneBounds={make,oneBox};
})(typeof window!=='undefined'?window:globalThis);
