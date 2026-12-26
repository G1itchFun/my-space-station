const sourcePath=require('./source-path.cjs');
const fs=require('fs'),vm=require('vm'),path=require('path'),{createCanvas,ImageData}=require('@napi-rs/canvas');
fs.mkdirSync(path.join(__dirname,'artifacts'),{recursive:true});
const W=1100,H=900;
const c={console,Float32Array,Uint8Array,Uint32Array,ImageData,devicePixelRatio:1};c.window=c;c.globalThis=c;vm.createContext(c);
const load=name=>vm.runInContext(fs.readFileSync(sourcePath(name),'utf8'),c,{filename:name});
load('station.js');load('engine-cpu-1.0.0.js');load('core-cover-1.0.0.js');const old=c.OrbitCoreCover;
load('core-cover.js');const current=c.OrbitCoreCover;
const core=[];let id=0;for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)core.push({id:id++,type:'verticalHub',x:x*3.2,y:y*3.2,z:z*3.2});
const occupied=[...core,{id:100,type:'hab',x:3.2,y:6.4,z:0},{id:101,type:'lab',x:3.2,y:0,z:6.4}],incoming=[{modules:[{id:102,type:'truss',x:-3.2,y:3.2,z:6.4}]}];
const full=current.make(core),partial=current.make(occupied,null,incoming);
if(full.filter(x=>!x.wrap&&!x.handles&&!x.lamp).map(x=>x.covered.length).join()!=='9,9,9,9,9,9')throw Error('missed empty face');
if(partial.filter(x=>!x.wrap&&!x.handles&&!x.lamp).map(x=>x.covered.length).join()!=='9,9,8,9,7,9')throw Error('did not reserve active/occupied face');
for(const m of full.filter(x=>!x.wrap&&!x.handles&&!x.lamp)){
 const axis=m.axis,sign=m.sign;
 let count=m.data.length/27;
 for(let i=0;i<m.data.length;i+=9){
 if((m.data[i+axis]+m.pos[axis])*sign<4.801)throw Error('port protrudes above fabric');
 if(m.data[i+3+axis]*sign<.985)throw Error('bad normal');
 }
 if(!count)throw Error('no fabric');
}
function render(name,meshCover){
 const cn=createCanvas(W,H);cn.getBoundingClientRect=()=>({width:W,height:H});
 const engine=new c.OrbitCpuEngine(cn),arr=occupied.map(m=>({mesh:engine.mesh(c.OrbitModels.makeOriented(m.type,m.id,3,m.id===100?'y':m.id===101?'z':'x')),pos:[m.x,m.y,m.z],rotationY:0,scale:[1,1,1]}));
 const covers=meshCover.make(occupied,null,incoming);for(const q of covers)arr.push({mesh:engine.mesh(q.data),pos:q.pos,rotationY:0,scale:[1,1,1]});
 engine.render(arr,{target:[0,0,0],eye:[.14,.79,1],halfHeight:8.5,xOffset:0,eclipse:0});
 const out=createCanvas(W,H),ctx=out.getContext('2d');ctx.fillStyle='#182230';ctx.fillRect(0,0,W,H);ctx.drawImage(cn,0,0);
 fs.writeFileSync(path.join(__dirname,'artifacts',name+'.png'),out.toBuffer('image/png'));
 return covers.reduce((n,q)=>n+q.data.length/27,0);
}
console.log(JSON.stringify({old:render('orbit-cover-v7-old',old),new:render('orbit-cover-v71-new',current),full:full.map(q=>q.covered.length),partial:partial.map(q=>q.covered.length)}));
