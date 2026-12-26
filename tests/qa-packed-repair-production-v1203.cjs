'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),{createCanvas,ImageData}=require('@napi-rs/canvas');
const html=fs.readFileSync(path.join(__dirname,'../demo.html'),'utf8'),scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),x=>x[1]);
const w=320,h=180;let mono=1000,wall=1760000000000,raf,requests=[],nodes={},useGL=true,lost=false,draws=0,id=0;
const gl={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,DEPTH_TEST:5,LEQUAL:6,CULL_FACE:7,BACK:8,CCW:9,BLEND:10,ARRAY_BUFFER:11,ELEMENT_ARRAY_BUFFER:12,STATIC_DRAW:13,FLOAT:14,COLOR_BUFFER_BIT:16,DEPTH_BUFFER_BIT:32,TRIANGLES:17,UNSIGNED_INT:18,UNSIGNED_SHORT:19,
createShader(){return{}},shaderSource(){},compileShader(){},getShaderParameter(){return true},deleteShader(){},createProgram(){return{}},attachShader(){},linkProgram(){},getProgramParameter(){return true},useProgram(){},getAttribLocation(){return id++},getUniformLocation(){return id++},enable(){},disable(){},depthFunc(){},cullFace(){},frontFace(){},getExtension(){return{}},clearColor(){},viewport(){},createBuffer(){return{}},bindBuffer(){},bufferData(){},deleteBuffer(){},isContextLost(){return lost},clear(){},uniform3fv(){},uniform2f(){},uniform1f(){},enableVertexAttribArray(){},vertexAttribPointer(){},drawArrays(){draws++},drawElements(){draws++}};
const classList={toggle(){}},local={};
function stageCanvas(name,canUseGL=false){const c=createCanvas(w,h),orig=c.getContext.bind(c);let handlers={};c.style={};c.classList=classList;c.getBoundingClientRect=()=>({width:w,height:h});c.getContext=(type,...args)=>type==='2d'?orig(type,...args):canUseGL&&useGL?gl:null;c.cloneNode=()=>stageCanvas(name,false);c.replaceWith=v=>{nodes[name]=v};c.addEventListener=(n,fn)=>handlers[n]=fn;c.dispatch=(n,evt)=>handlers[n]?.(evt);return c}
nodes['#space']=stageCanvas('#space');nodes['#station']=stageCanvas('#station',true);
const element=()=>({style:{},hidden:true,textContent:'',classList,addEventListener(){},requestFullscreen(){return Promise.resolve()}});
const c={console,Date:{now:()=>wall},Math,Array,Set,Map,Number,Float32Array,Uint32Array,Uint8Array,ImageData,URLSearchParams,location:{protocol:'file:',hostname:'',origin:'null',search:'?demo=1&pet=0'},performance:{now:()=>mono},innerWidth:w,innerHeight:h,devicePixelRatio:1,document:{body:{classList},querySelector:s=>nodes[s]||(nodes[s]=element()),createElement:t=>t==='canvas'?createCanvas(1,1):element(),documentElement:element(),addEventListener(){}},localStorage:{getItem:k=>local[k]??null,setItem:(k,v)=>local[k]=v},fetch:async (url,o)=>{requests.push([url,o]);return {ok:true,status:200,text:async()=>JSON.stringify({seq:1,speed:2,paused:false,eventMode:'normal'})}},addEventListener(){},requestAnimationFrame:f=>raf=f};
c.window=c;c.globalThis=c;vm.createContext(c);for(const [i,s]of scripts.entries()){vm.runInContext(s,c,{filename:'inline-'+i});if(c.OrbitBackground?.prototype)c.OrbitBackground.prototype.render=function(){};}const d=c.orbitDebug;
function frame(ms=250){mono+=ms;wall+=ms;raf(mono)}


(async()=>{
 await new Promise(r=>setImmediate(r));
 d.events.setMode?.('high',0);
 let first=200;let hit=[];for(let i=200;i<270;i++){const e=d.events.at(i);if(e.active&&e.kind==='fault'&&e.phaseProgress===0)hit.push(i);}console.log('deterministic faults',hit);
 const seen=new Map(),stockMax={delivered:0,used:0};let sawPendingPastEvent=false,sawActualCarry=false,completed=null,frames=0,start=Date.now();
 for(let i=0;i<170;i++){
  mono+=60;wall+=60;d.seek(first+i*.4);frames++;
  const stat=d.stats,repair=stat.repair;if(!repair)throw Error('Missing repair state');
  const f=d.fleetRuntime.frame(),tasks=d.fleetRuntime.status().tasks;for(const q of tasks.filter(t=>t.id.startsWith('fault-')))seen.set(q.id,q);
  stockMax.delivered=Math.max(stockMax.delivered,repair.stock?.delivered||0);stockMax.used=Math.max(stockMax.used,repair.stock?.used||0);
  if(repair.faults.active&&!stat.event.active)sawPendingPastEvent=true;
  if(f.payload?.ref?.kind==='repair-crate')sawActualCarry=true;
  if(repair.faults.lastCompleted)completed=repair.faults.lastCompleted;
  if(i%10===0||completed)console.log(JSON.stringify({i,t:stat.elapsed,done:stat.done,service:stat.service.type+':'+stat.service.stage,stock:repair.stock,state:repair.faults.pending,active:f.activeTasks.filter(t=>t.id.startsWith('fault-')),payload:f.payload?.ref?.kind||null,block:stat.fleet.status.block,completed}));
  if(completed){const t=tasks.find(q=>q.id===completed.id),cargo=tasks.find(q=>q.id===completed.id+':cargo');assert.equal(t.status,'complete');assert.equal(cargo.status,'complete');assert(t.installedAt-t.deliveredAt>=20-1e-5&&t.installedAt-t.deliveredAt<=35+1e-5);assert(sawPendingPastEvent&&sawActualCarry);break;}
 }
 assert(stockMax.delivered>0,'actual full cargo delivery not observed');
 console.log(JSON.stringify({actualPacked:true,frames,stockMax,sawPendingPastEvent,sawActualCarry,completed,tasks:[...seen.values()],network:requests.length,peakRss:process.resourceUsage().maxRSS,wallMs:Date.now()-start,status:completed?'PASS':'WAITING_NOT_COMPLETE'}));
})().catch(e=>{console.error(e);process.exitCode=1});
