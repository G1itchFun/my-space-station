const sourcePath=require('./source-path.cjs');
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),vm=require('vm');
const c={window:null,performance,console,Float32Array,Float64Array,Int32Array,Uint32Array,Uint16Array,Uint8Array,Uint8ClampedArray,Map,Math,Array,Number};c.window=c;vm.createContext(c);
const load=n=>vm.runInContext(fs.readFileSync(sourcePath(n),'utf8'),c,{filename:n});
load('station.js');load('engine-cpu-1.0.0.js');const Old=c.OrbitCpuEngine;load('engine-cpu.js');const New=c.OrbitCpuEngine;
function makeCanvas(w,h){return{getBoundingClientRect(){return{width:w,height:h}},getContext(){return{createImageData(w,h){return{data:new Uint8ClampedArray(w*h*4)}},putImageData(){}}}}}
const types=c.OrbitModels.types.filter(t=>!['tug','jet','solarwing'].includes(t)),models=Array.from({length:30},(_,i)=>({m:c.OrbitModels.makeOriented(types[i%types.length],i%2,3,['x','z','y','-x'][i%4]),p:[((i%6)-2.5)*3.2,(Math.floor(i/6)%3-1)*3.2,Math.floor(i/18)*3.2]}));
function boot(E,w,h){const e=new E(makeCanvas(w,h));return{e,list:models.map((m,i)=>({mesh:e.mesh(m.m),pos:m.p.slice(),static:i<28}))}}
const W=1920,H=1080,o=boot(Old,W,H),n=boot(New,W,H);let cam={target:[0,0,0],eye:[.18,.42,1],halfHeight:14,xOffset:0,eclipse:.24};let maxMismatch=0;
for(let frame=0;frame<8;frame++){for(const a of [o,n]){a.list[28].pos=[5.6-frame*.23,1.1,7.7];a.list[29].pos=[-3.6+frame*.11,2.6,5.4];if(frame===5)a.list[12].mesh=a.e.mesh(c.OrbitModels.make('solar',1,3))}
 if(frame===6)cam={...cam,halfHeight:13.7};if(frame===7)cam={...cam,eclipse:.8};
 o.e.render(o.list,cam);n.e.render(n.list,cam);let mismatch=0;for(let i=0;i<o.e.color.length;i++)if(o.e.color[i]!==n.e.color[i])mismatch++;maxMismatch=Math.max(maxMismatch,mismatch);assert.equal(mismatch,0);}
console.log('CPU actual raster comparison: 8 frames at 1920x1080, maximum changed pixels',maxMismatch);
for(const E of [Old,New]){const {e,list}=boot(E,3840,2160),C={target:[0,0,0],eye:[.18,.42,1],halfHeight:14,xOffset:0,eclipse:0};for(let f=0;f<4;f++){list[28].pos=[5.6-f*.02,1.1,7.7];e.render(list,C)}let t=performance.now();
 for(let f=0;f<20;f++){list[28].pos=[5.6-f*.02,1.1,7.7];e.render(list,C)}console.log(E===Old?'V7':'V7.1','4K software raster avg ms',((performance.now()-t)/20).toFixed(3),'stats',e.stats||null);}
load('engine-webgl.js');
let id=0;const gl={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,DEPTH_TEST:5,LEQUAL:6,CULL_FACE:7,BACK:8,CCW:9,BLEND:10,ARRAY_BUFFER:11,ELEMENT_ARRAY_BUFFER:12,STATIC_DRAW:13,FLOAT:14,COLOR_BUFFER_BIT:16,DEPTH_BUFFER_BIT:32,TRIANGLES:17,UNSIGNED_INT:18,UNSIGNED_SHORT:19,
createShader(){return{}},shaderSource(){},compileShader(){},getShaderParameter(){return true},deleteShader(){},createProgram(){return{}},attachShader(){},linkProgram(){},getProgramParameter(){return true},useProgram(){},getAttribLocation(){return id++},getUniformLocation(){return id++},enable(){},disable(){},depthFunc(){},cullFace(){},frontFace(){},getExtension(){return{}},clearColor(){},viewport(){},createBuffer(){return{}},bindBuffer(){},bufferData(){},deleteBuffer(){},isContextLost(){return false},clear(){},uniform3fv(){},uniform2f(){},uniform1f(){},enableVertexAttribArray(){},vertexAttribPointer(){},drawArrays(){},drawElements(){}};
const e=new c.OrbitEngine({getBoundingClientRect(){return{width:1920,height:1080}},getContext(){return gl}}),all=types.map((t,i)=>({mesh:e.mesh(c.OrbitModels.make(t,0,3)),pos:[(i%5-2)*3.2,Math.floor(i/5)*3.2,0],static:true}));
e.render(all,{target:[0,0,0],eye:[.18,.42,1],halfHeight:14});assert.ok(all.every(x=>x.mesh.closed));assert.ok(e.stats.submittedTriangles<=e.stats.totalTriangles*.55);console.log('GPU actual geometry submission counts (GL calls mocked):',JSON.stringify(e.stats));
