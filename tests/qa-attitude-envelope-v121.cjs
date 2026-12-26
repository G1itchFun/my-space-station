const assert=require('assert');global.window=global;require('./models-pixel-v120');require('./vector-eight-v111');require('./attitude-fx-v121');
const V=OrbitVectorEight,F=OrbitAttitudeFX,inv=a=>a==='y'?'-y':a==='-y'?'y':a==='z'?'-z':a==='-z'?'z':a;
let vertices=0,maxRadius=0,maxLength=0;
for(const axis of ['x','-x','y','-y','z','-z'])for(let i=0;i<8;i++)for(const yaw of [-.43,0,.43])for(const pitch of [-.43,0,.43])for(const power of [.2,.5,1])for(const cl of [.08,.14,.26,Infinity]){
 const q=F.plume(i,yaw,pitch,power,axis,cl,{angle:.4,angleMax:1,rotationAxis:[0,1,0],turnTorque:[0,-1,0]}),x=V.exit(i,yaw,pitch,axis),d=V.exhaust(i,yaw,pitch,axis),m=V.mounts[i];
 for(let j=0;j<q.data.length;j+=9){const p=Array.from(q.data.slice(j,j+3)),offs=p.map((v,k)=>v-x[k]),t=offs.reduce((s,v,k)=>s+v*d[k],0),rad=Math.hypot(...offs.map((v,k)=>v-t*d[k])),local=V.orient(p,inv(axis));maxLength=Math.max(maxLength,t);maxRadius=Math.max(maxRadius,rad);assert(t>=-1e-6&&t<=.43*power+1e-6&&(!Number.isFinite(cl)||t<=cl-.075+1e-6)&&rad<=.064+1e-6);if(Math.abs(local[0])>=1.458&&Math.abs(local[0])<=1.6)assert(m.ySign*local[1]+m.zSign*local[2]>=.6252-1e-6);vertices++;}
}
console.log(JSON.stringify({vertices,maxRadius,maxLength,cache:F.cacheSize(),status:'PASS'}));
