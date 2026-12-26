const sourcePath=require('./source-path.cjs');
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let w=1920,h=1080,dpr=2;
const canvas=()=>({width:0,height:0,getBoundingClientRect:()=>({width:w,height:h})});
class Engine{constructor(){this.canvas=canvas();this.gl={viewport:(x,y,a,b)=>this.viewport=[a,b]}}}
class Cpu{constructor(){this.canvas=canvas();this.ctx={}}}
class Background{constructor(){this.canvas=canvas();this.sky=canvas();this.buf=canvas();this.ctx={};this.bc={};this.W=0;this.H=0;this.count=0}makeSky(){this.count++}makeSphere(){}}
const context={OrbitEngine:Engine,OrbitCpuEngine:Cpu,OrbitBackground:Background,get devicePixelRatio(){return dpr}};
context.window=context;vm.createContext(context);vm.runInContext(fs.readFileSync(sourcePath('display.js'),'utf8'),context);
const p=context.OrbitPixel;p.install({logicalHeight:2160,palette:false});const gpu=new Engine(),cpu=new Cpu(),bg=new Background();
function check(station,background){
 gpu.resize();cpu.resize();bg.resize();
 for(const engine of [gpu,cpu])assert.deepEqual([engine.width,engine.height],station);
 assert.deepEqual(gpu.viewport,station);assert.deepEqual([bg.W,bg.H],background);assert.equal(bg.h,Math.min(720,background[1]));
 assert.equal(cpu.ctx.imageSmoothingEnabled,false);assert.equal(bg.bc.imageSmoothingEnabled,false);
 const old=bg.count;assert.equal(bg.resize(),false);assert.equal(bg.count,old)
}
check([3840,2160],[3840,2160]);p.setHosted(true);check([1920,1080],[1920,1080]);assert.equal(p.pixelRatio(),1);
w=960;h=540;check([960,540],[960,540]);w=3840;h=2160;dpr=1;check([3840,2160],[3840,2160]);p.setHosted(false);dpr=2;check([3840,2160],[7680,4320]);assert.equal(p.pixelRatio(),2);
w=900;h=1600;dpr=1.25;check([1125,2000],[1125,2000]);
const we=JSON.parse(fs.readFileSync(__dirname+'/../project.json','utf8')),lively=JSON.parse(fs.readFileSync(__dirname+'/../LivelyProperties.json','utf8'));assert.equal(we.file,'index.html');assert.equal(we.type,'web');assert.equal(we.general.properties.orbitpetbridge.type,'bool');assert.equal(we.general.properties.orbitpetbridge.value,false);assert.equal(lively.orbitpetbridge.type,'checkbox');assert.equal(lively.orbitpetbridge.value,false);
console.log('PASS: browser DPR=2 full station fidelity, hosted CSS size halves both backing dimensions, background internal 720 cap, reduced-screen resize, 4K cap, tall screen and both default-off host property files.');
