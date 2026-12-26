require('fs').mkdirSync(require('path').join(__dirname,'artifacts'),{recursive:true});
const sourcePath=require('./source-path.cjs');
const fs=require('fs'),vm=require('vm'),path=require('path'),{createCanvas,ImageData}=require('@napi-rs/canvas');
const W=1280,H=1000,c={console,Float32Array,Uint8Array,Uint32Array,ImageData,devicePixelRatio:1,Math,Array,Set,Map};c.window=c;c.globalThis=c;vm.createContext(c);
for(const name of ['station.js','lighting-1.1.0.js','engine-cpu-1.1.0.js','courier.js','core-cover.js','cover-installation.js'])vm.runInContext(fs.readFileSync(sourcePath(name),'utf8'),c,{filename:name});
const core=[];let id=0;
function rec(type,x,y,z,axis){
 const raw=c.OrbitModels.makeOriented(type,id,3,axis),p=[x,y,z],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<raw.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],raw[i+j]+p[j]);hi[j]=Math.max(hi[j],raw[i+j]+p[j]);}
 return {id:id++,type,x,y,z,axis,raw,worldBounds:{lo,hi}};
}
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)core.push(rec('verticalHub',x*3.2,y*3.2,z*3.2,'x'));
core.push(rec('hab',3.2,6.4,0,'y'),rec('lab',3.2,0,6.4,'z'));
const target=c.OrbitCoreCover.make(core),previous=c.OrbitCoreCover.make(core.filter(m=>!(m.type==='verticalHub'&&((m.x===0&&m.y===3.2&&m.z===0)||(m.x===0&&m.y===0&&m.z===3.2)||(m.x===3.2&&m.y===0&&m.z===0)))));
const plan=c.OrbitCoverInstall.plan(previous,target,{obstacles:core});
const cn=createCanvas(W,H);cn.getBoundingClientRect=()=>({width:W,height:H});const engine=new c.OrbitCpuEngine(cn),coreMesh=core.map(m=>({mesh:engine.mesh(m.raw),pos:[m.x,m.y,m.z],rotationY:0,scale:[1,1,1]})),mesh=new Map();
for(const [i,phase] of [0,.10,.43,.72,.86,1].entries()){
 const f=c.OrbitCoverInstall.sample(plan,phase),arr=coreMesh.slice();
 for(const d of [...f.meshes,...f.robots]){
 if(!mesh.has(d.key))mesh.set(d.key,engine.mesh(d.data));
 arr.push({mesh:mesh.get(d.key),pos:d.pos,rotationY:d.rotationY||0,scale:d.scale||[1,1,1],localLight:d.lamp?.92:.55});
 }
 engine.render(arr,{target:[0,0,0],eye:[.45,.86,1],halfHeight:9.5,xOffset:0,eclipse:0});
 const out=createCanvas(W,H),ctx=out.getContext('2d');ctx.fillStyle='#182230';ctx.fillRect(0,0,W,H);ctx.drawImage(cn,0,0);
 fs.writeFileSync(path.join(__dirname,'artifacts','cover-stage-'+i+'.png'),out.toBuffer('image/png'));
 console.log(JSON.stringify({phase,meshes:f.meshes.length,robots:f.robots.length,newCloth:f.progress??1,patches:f.patches,safe:f.safeRobots}));
}
