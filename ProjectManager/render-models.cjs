'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const root=path.resolve(process.argv[2]),dest=path.resolve(process.argv[3]),base=path.join(root,'Source','Wallpaper'),manifest=JSON.parse(fs.readFileSync(path.join(base,'build','manifest.json'),'utf8')),entries=Array.isArray(manifest.scripts)?manifest.scripts:[];
const {createCanvas,ImageData}=require('@napi-rs/canvas');global.window=global;global.ImageData=ImageData;global.devicePixelRatio=1;
const loaded=new Set();function load(rel){const file=path.resolve(base,rel);if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||loaded.has(rel))return;vm.runInThisContext(fs.readFileSync(file,'utf8'),{filename:file});loaded.add(rel)}
for(const rel of entries.filter(p=>p.startsWith('src/models/')||/src\/render\/(lighting|engine-cpu)\.js$/.test(p)))load(rel);
if(!global.OrbitModels||!global.OrbitCpuEngine)throw Error('Actual station model and CPU renderer not loaded');
const models=[],levelList=[1,2,3,4,5],W=400,H=246,rawHash=d=>crypto.createHash('sha256').update(Buffer.from(d.buffer,d.byteOffset,d.byteLength)).digest('hex');
function bounds(raw){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<raw.length;i+=9)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],raw[i+k]);hi[k]=Math.max(hi[k],raw[i+k])}return{lo,hi}}
function group(type,source,make,levels=levelList){if(!loaded.has(source)||!fs.existsSync(path.join(base,source)))return;const variants=[],seen=new Set();for(const level of levels){let d;try{d=make(level)}catch{continue}if(!(d instanceof Float32Array)||d.length<27||d.length%27)continue;const h=rawHash(d);if(seen.has(h))continue;seen.add(h);variants.push({level,data:d,sha:h,bounds:bounds(d)})}if(!variants.length)return;
 const hi=[0,1,2].map(k=>Math.max(...variants.map(v=>v.bounds.hi[k]))),lo=[0,1,2].map(k=>Math.min(...variants.map(v=>v.bounds.lo[k]))),target=lo.map((x,i)=>(x+hi[i])/2),halfHeight=Math.max(.32,Math.hypot(...hi.map((x,i)=>x-lo[i]))*.49);
 const views=[];for(const v of variants){const cn=createCanvas(W,H);cn.getBoundingClientRect=()=>({width:W,height:H});const e=new OrbitCpuEngine(cn);e.render([{mesh:e.mesh(v.data),pos:[0,0,0],scale:[1,1,1],rotationY:0}],{target,eye:[.32,.78,1],halfHeight,xOffset:0,eclipse:0,lampPulse:1});const bg=createCanvas(W,H),c=bg.getContext('2d');c.fillStyle='#101d2d';c.fillRect(0,0,W,H);c.drawImage(cn,0,0);const filename=type.replace(/[^A-Za-z0-9_-]/g,'_')+'-L'+v.level+'.png';fs.writeFileSync(path.join(dest,filename),bg.toBuffer('image/png'));views.push({level:v.level,image:'previews/'+filename,triangles:v.data.length/27,sha256:v.sha})}
 models.push({type,source:'Source/Wallpaper/'+source,views})}
for(const type of OrbitModels.types||[])group(type,'src/models/station.js',l=>OrbitModels.make(type,0,l));
const other=entries.find(p=>p.startsWith('src/models/')&&/functional.modules/i.test(p));if(other&&global.OrbitFunctionalModules)for(const type of OrbitFunctionalModules.types||[])group(type,other,l=>OrbitFunctionalModules.make(type,0,l),[1,2,3,4,5]);
if(global.OrbitCargo){group('cargoStorage','src/models/cargo.js',()=>OrbitCargo.make('storage',1),[1]);group('cargoFuel','src/models/cargo.js',()=>OrbitCargo.make('fuel',1),[1])}
if(global.OrbitCourier)group('courierRobot','src/models/courier.js',()=>OrbitCourier.make(),[1]);
if(global.OrbitRobotBay)group('robotBay','src/models/robot-bay.js',()=>OrbitRobotBay.make('empty'),[1]);
if(global.OrbitVectorEight)group('vectorNozzle','src/models/vector-nozzles-eight.js',()=>OrbitVectorEight.make(0,0,0,'x'),[1]);
process.stdout.write(JSON.stringify(models));
