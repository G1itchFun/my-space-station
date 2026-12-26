'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{createCanvas,ImageData}=require('@napi-rs/canvas');
const scripts=Array.from(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g),x=>x[1]);let wall=1760000000000,local={};
function boot(){let mono=1000,nextRaf=0,raf=null,requests=[],nodes={},layers=[],events={},drawsMain=0,backgroundDraws=0;const W=320,H=180;
const classList={toggle(){},add(){},remove(){}};const element=()=>({style:{},hidden:true,textContent:'',classList,addEventListener(){},requestFullscreen(){return Promise.resolve()}});
const host={classList,getBoundingClientRect:()=>({left:0,top:0,width:W,height:H}),appendChild(c){c.parentNode=this;layers.push(c)},removeChild(c){layers=layers.filter(x=>x!==c);c.parentNode=null}};
function stage(name,dim=true){const c=createCanvas(dim?W:1,dim?H:1),orig=c.getContext.bind(c);let handlers={};c.style={};c.classList=classList;c.parentNode=dim?host:null;c.getBoundingClientRect=()=>({left:parseFloat(c.style.left)||0,top:parseFloat(c.style.top)||0,width:dim?W:parseFloat(c.style.width)||1,height:dim?H:parseFloat(c.style.height)||1});c.getContext=(type,...args)=>type==='2d'?orig(type,...args):null;c.cloneNode=()=>stage(name,dim);c.replaceWith=v=>{nodes[name]=v};c.addEventListener=(n,f)=>handlers[n]=f;c.removeEventListener=n=>delete handlers[n];c.setAttribute=()=>{};c.remove=()=>host.removeChild(c);return c}
nodes['#space']=stage('#space');nodes['#station']=stage('#station');
const doc={body:host,hidden:false,querySelector:s=>nodes[s]||(nodes[s]=element()),createElement:t=>t==='canvas'?stage('',false):element(),documentElement:element(),addEventListener:(k,f)=>events[k]=f};
const c={console,Date:{now:()=>wall},Math,Array,Set,Map,Number,Float32Array,Uint32Array,Uint8Array,ImageData,URLSearchParams,location:{protocol:'file:',hostname:'',origin:'null',search:'?demo=0&pet=0'},performance:{now:()=>mono},innerWidth:W,innerHeight:H,devicePixelRatio:1,document:doc,localStorage:{getItem:k=>local[k]??null,setItem:(k,v)=>local[k]=v},fetch:async (url,o)=>{requests.push([url,o]);return {ok:true,status:200,text:async()=>JSON.stringify({seq:1,speed:2,paused:false,eventMode:'normal'})}},addEventListener:(k,f)=>events[k]=f,requestAnimationFrame:f=>{raf=f;return ++nextRaf},cancelAnimationFrame:()=>{raf=null},ORBIT_DEMO_DEFAULT:false};
c.window=c;c.globalThis=c;vm.createContext(c);
for(const [i,source] of scripts.entries()){vm.runInContext(source,c,{filename:'inline-'+i});if(c.OrbitBackground?.prototype)c.OrbitBackground.prototype.render=function(){};if(c.OrbitCpuEngine?.prototype)c.OrbitCpuEngine.prototype.render=function(){};}
const d=c.orbitDebug;assert(d,c.orbitError);assert.equal(d.mode,'real');return {d,step(seconds){mono+=seconds*1000;wall+=seconds*1000;raf(mono);assert.equal(c.orbitError,undefined);return d.stats},finish(){events.pagehide?.()}};}

const old={schema:1,elapsed:4000,step:20,stage:200,savedAt:wall,extra:{layoutProfile:'balanced',buildStage:122,upgradeTick:0,_orbitEventModes:[[1,'high']],_orbitEventRateSwitch:0},revision:1};
local['orbital-workshop-save']=JSON.stringify(old);
let a=boot(),cut=null,completed=null,stock=0;
console.log('old-save',a.d.stats.elapsed,a.d.stats.done,a.d.events.modeAt(200),a.d.stats.repair);
for(let i=0;i<180;i++){
 const st=a.step(8),r=st.repair;stock=Math.max(stock,r.stock?.delivered||0);
 const payload=a.d.fleetRuntime.frame().payload;if(i%8===0)console.log(JSON.stringify({i,elapsed:st.elapsed,stage:st.done,stock:r.stock,pending:r.faults.pending,payload:payload?.ref?.kind||null}));
 if(!cut&&r.faults.active&&payload?.ref?.kind==='repair-crate'){
  const f=r.faults.pending.find(q=>q.cargoStatus==='running');if(f){const before={elapsed:st.elapsed,stock:r.stock.used,pending:f.id,task:a.d.fleetRuntime.status().tasks.find(t=>t.id===f.id+':cargo'),installed:st.installed};
   a.finish();a=boot();const restored=a.d.stats,after=a.d.fleetRuntime.status().tasks.find(t=>t.id===f.id+':cargo');
   assert(restored.elapsed>=before.elapsed-1e-6);assert.equal(restored.repair.stock.used,before.stock);assert(restored.repair.faults.pending.some(q=>q.id===f.id));assert(after&&after.assigned.join(',')===before.task.assigned.join(','));assert(restored.installed>=before.installed-1);cut={before,after,restored:restored.elapsed};console.log('restore',JSON.stringify(cut));
  }
 }
 if(cut&&r.faults.lastCompleted?.id===cut.before.pending){completed=r.faults.lastCompleted;break;}
}
assert(stock>0);assert(cut,'actual repair cargo midflight checkpoint not reached');assert(completed,'actual restored repair not completed');
console.log(JSON.stringify({pass:true,cut,completed,stock,formalSavePreserved:true,networkMockOnly:true}));
