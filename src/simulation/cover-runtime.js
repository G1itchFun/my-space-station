(function(g){'use strict';
const sig=a=>a.map(x=>x.key).sort().join('|'),finite=Number.isFinite;
function create(defaults={}){
 let current=[],key=null,start=0,lastTime=null,transition=null,duration=1,revision=0,initialized=false;
 function frame(target,now,opts={}){
  if(!Array.isArray(target)||!finite(now))throw Error('Invalid cover input');
  const config={...defaults,...opts},period=Math.max(.4,Number(config.duration)||5),nextKey=sig(target);
  if(lastTime!==null&&now<lastTime-1e-6){current=[];key=null;transition=null;initialized=false;}
  if(!initialized){initialized=true;current=config.migrateExisting?target:[];key=sig(current);}
  if(transition){const oldPhase=Math.max(0,Math.min(1,(now-start)/duration));if(oldPhase>=1){current=transition.target;transition=null;}else if(nextKey!==key)current=g.OrbitCoverInstall.sample(transition,oldPhase).meshes.filter(x=>!x.temporary);}
  if(nextKey!==key){transition=g.OrbitCoverInstall.plan(current,target,config);start=now;duration=period;key=nextKey;revision++;if(!transition.active){current=target;transition=null;}}
  lastTime=now;
  if(!transition)return {meshes:current,robots:[],active:false,progress:1,revision,crewSource:'legacy-construction'};
  const p=Math.max(0,Math.min(1,(now-start)/duration)),r=g.OrbitCoverInstall.sample(transition,p);
  if(!r.active){current=target;transition=null;}
  return {...r,revision,phase:p,crewSource:'legacy-construction'};
 }
 return {frame,reset(){current=[];key=null;start=0;lastTime=null;transition=null;initialized=false;revision=0;}};
}
g.OrbitCoverRuntime={create};
})(typeof window!=='undefined'?window:globalThis);