'use strict';
const fs=require('fs'),assert=require('assert/strict'),sourcePath=require('./source-path.cjs');
global.window=global;eval(fs.readFileSync(sourcePath('lighting.js'),'utf8'));eval(fs.readFileSync(sourcePath('engine-cpu.js'),'utf8'));
const W=800,H=360,ctx={createImageData(w,h){return{data:new Uint8ClampedArray(w*h*4)}},putImageData(){}},e=new OrbitCpuEngine({getBoundingClientRect(){return{width:W,height:H}},getContext(){return ctx}});
const tri=(r=.4,h=.4,col=[.8,.8,.8])=>e.mesh(new Float32Array([-r,-h,0,0,0,1,...col,r,-h,0,0,0,1,...col,0,h,0,0,0,1,...col]));
const hull=tri(),lamp=tri(.08,.08,[147/255,193/255,241/255]);assert.equal(lamp.emission[0],1);
const list=[{mesh:hull,pos:[-1.8,0,0],static:true,localLight:.65},{mesh:hull,pos:[-.6,0,0],static:true},{mesh:lamp,pos:[.6,0,0],static:true},{mesh:lamp,pos:[1.8,0,0],static:true,localLight:.9}];
const cam={target:[0,0,0],eye:[0,0,1],halfHeight:1.5,xOffset:0,eclipse:0,lampPulse:1};function px(){return [184,328,472,616].map(x=>Array.from(e.image.data.subarray((180*W+x)*4,(180*W+x)*4+4)))}
e.render(list,cam);const day=px();cam.lampPulse=.5;e.render(list,cam);assert.deepEqual(px(),day);assert.equal(e.stats.uploadedPixels,0);
list[2].lampPulse=0;list[1].lampPulse=0;e.render(list,cam);const alarmDay=px();assert.deepEqual(alarmDay[1],day[1]);assert.ok(Math.abs(alarmDay[2][0]/day[2][0]-.18)<.012);assert.deepEqual(alarmDay[3],day[3]);delete list[2].lampPulse;delete list[1].lampPulse;
cam.eclipse=1;cam.lampPulse=1;e.render(list,cam);const bright=px();cam.lampPulse=.5;e.render(list,cam);const dim=px();for(const i of [0,1,3])assert.deepEqual(dim[i],bright[i]);assert.ok(Math.abs(bright[2][0]/day[2][0]-.46)<.012);assert.ok(Math.abs(dim[2][0]/day[2][0]-.255)<.012);assert.ok(Math.abs(dim[3][0]/day[3][0]-.9)<.012);
cam.lampPulse=.501;e.render(list,cam);assert.equal(e.stats.uploadedPixels,0);
list[2].lampPulse=0;e.render(list,cam);const alarmNight=px();assert.ok(Math.abs(alarmNight[2][0]/day[2][0]-.05)<.012);assert.deepEqual(alarmNight[0],dim[0]);assert.deepEqual(alarmNight[1],dim[1]);assert.deepEqual(alarmNight[3],dim[3]);assert.ok(e.stats.fullRebuild);
console.log('PASS: local lighting, steady important strips, nighttime breathing, day and night local alarm overrides, cache reuse.');
