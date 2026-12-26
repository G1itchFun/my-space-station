(function(g){
'use strict';
const finite=Number.isFinite,vec=x=>Array.isArray(x)&&x.length===3&&x.every(finite);
function duration(id){let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);return /^severe-/.test(id)?60+(h>>>0)%61:20+(h>>>0)%16}
function create(opts={}){
 if(!opts.fleet||typeof opts.getContext!=='function'||typeof opts.getPartsReceipt!=='function'||typeof opts.reserveParts!=='function')throw Error('Verified fleet/parts adapter required');
 const fleet=opts.fleet,searchOffsets=new Map();
 function actual(id){return fleet.status().tasks.find(t=>t.id===id)}
 function validReceipt(r,t){return r&&r.taskId===t.id&&r.reservedKits===t.kits&&r.delivered===true&&typeof r.sourceId==='string'&&r.sourceId.length>0&&(!t.kits||Number.isSafeInteger(r.sourceModuleId)&&r.sourceModuleId>=0&&Number.isSafeInteger(r.slot)&&r.slot>=0&&r.slot<=5)}
 function completed(j,id){return !!(j&&j.id===id&&j.status==='complete'&&j.assigned?.length&&finite(j.deliveredAt)&&finite(j.installedAt)&&finite(j.completedAt)&&j.deliveredAt<=j.installedAt&&j.installedAt<=j.completedAt)}
 function reservationStatus(task){const cargo=actual(task.id+':cargo'),repair=actual(task.id),r=opts.getPartsReceipt(task.id);return{partsReserved:validReceipt(r,task),workerAssigned:!!([cargo,repair].some(j=>j?.assigned?.length&&['running','complete'].includes(j.status)))}}
 function reserve(task,module){
  if(!['maintenance','repair'].includes(task.kind))return {accepted:false,reason:'dedicated-replacement-or-cleanup-runtime-required'};
  if(task.id.length>73)return {accepted:false,reason:'local-fleet-id-mapping-required'};
  const context=opts.getContext(),targetModule=context?.records?.find(m=>m.id===module.id);if(!targetModule)return {accepted:false,reason:'actual-module-missing'};
  let job=actual(task.id),cargo=actual(task.id+':cargo'),receipt=opts.getPartsReceipt(task.id);let tentative=false;function confirmReceipt(){if(!tentative)return true;const r=opts.reserveParts(task,module);if(!validReceipt(r,task)||JSON.stringify(r)!==JSON.stringify(receipt))return false;receipt=r;tentative=false;return true;}
  if(receipt&&!validReceipt(receipt,task))return {accepted:false,reason:'invalid-parts-receipt'};
  if(!job){
   const face=fleet.workFace(targetModule,context);if(!face)return {accepted:false,reason:'no-verified-work-face'};
   if(!receipt){tentative=typeof opts.previewParts==='function';receipt=tentative?opts.previewParts(task,module):opts.reserveParts(task,module);if(!validReceipt(receipt,task))return {accepted:false,reason:'actual-delivered-parts-or-crate-unavailable'}}
   if(task.kits&&!completed(cargo,task.id+':cargo')){
    if(!cargo||cargo.status==='queued'){if(cargo&&cargo.availableAt>fleet.status().clock+1e-7)return{accepted:false,reason:'route-backoff',retryAt:cargo.availableAt};const sourceModule=context.records.find(m=>m.id===receipt.sourceModuleId&&m.type==='storage'&&m.id!==module.id),source=sourceModule&&fleet.workFace(sourceModule,context);if(!source)return {accepted:false,reason:'actual-installed-storage-port-missing'};const faces=fleet.workFaces?fleet.workFaces(targetModule,context):[face],sources=fleet.workFaces?fleet.workFaces(sourceModule,context):[source];let chosen=null,reason='no-safe-route',pairs=faces.slice(0,4).flatMap(target=>sources.slice(0,4).map(source=>({target,source}))),offset=searchOffsets.get(task.id)||0;for(let j=0;j<Math.min(2,pairs.length);j++){const {target,source}=pairs[(offset+j)%pairs.length],candidate={id:task.id+':cargo',type:'repairCargo',target,source,repairCrate:{sourceModuleId:receipt.sourceModuleId,slot:receipt.slot},requiredRobots:1,priority:1100,workSeconds:1.4};const p=fleet.previewTask?.(candidate,context);if(p?.ok){chosen=candidate;break;}reason=p?.reason||reason;if(['fleet-bay-or-external-work-active','fleet-work-active','robots-or-charge-unavailable'].includes(reason))break;}if(pairs.length)searchOffsets.set(task.id,(offset+2)%pairs.length);if(!chosen){if(cargo&&!['fleet-work-active','fleet-bay-or-external-work-active','robots-or-charge-unavailable'].includes(reason))fleet.deferQueuedEmergency?.(cargo.id,reason);return{accepted:false,reason:'route-preview:'+reason};}if(!cargo){if(!confirmReceipt())return{accepted:false,reason:'actual-stock-reservation-changed'};const q=fleet.enqueue(chosen);if(!q.ok)return{accepted:false,reason:q.reason};}else{const q=fleet.reviseQueuedEmergency?.(cargo.id,chosen,context);if(!q?.ok)return{accepted:false,reason:'route-preview:'+(q?.reason||'queued-route-update-unavailable')};}}
    return {accepted:false,reason:'waiting-for-actual-cargo-pickup-delivery-return'}
   }
   const candidate={id:task.id,type:task.kind==='repair'?'repair':'maintenance',target:cargo?.target||face,requiredRobots:1,routine:true,priority:1100,workSeconds:duration(task.id),inspectSeconds:1.5},p=fleet.previewTask?.(candidate,context);if(!p?.ok)return{accepted:false,reason:'route-preview:'+(p?.reason||'repair-route-unavailable')};if(!confirmReceipt())return{accepted:false,reason:'actual-stock-reservation-changed'};const q=fleet.enqueue(candidate);if(!q.ok)return {accepted:false,reason:q.reason};job=actual(task.id)
  }
  if(job?.status==='queued'&&job.availableAt<=fleet.status().clock+1e-7&&job.blockedReason){const q=fleet.reviseQueuedEmergency?.(job.id,{target:job.target,source:job.source||undefined},context);if(!q?.ok){fleet.deferQueuedEmergency?.(job.id,q?.reason||'repair-route-blocked');return{accepted:false,reason:'route-preview:'+(q?.reason||'repair-route-blocked')};}}
  if(!validReceipt(receipt||opts.getPartsReceipt(task.id),task)||task.kits&&!completed(actual(task.id+':cargo'),task.id+':cargo'))return {accepted:false,reason:'actual-cargo-receipt-missing'};
  if(!job||!['running','complete'].includes(job.status)||!job.assigned?.length||job.target?.moduleId!==module.id)return {accepted:false,reason:fleet.status().block||'waiting-for-physical-robot-assignment'};
  return {accepted:true,taskId:task.id,reservedKits:task.kits}
 }
 function verify(task,evidence,module){if(evidence!==task.id||!['repair','maintenance'].includes(task.kind))return false;const job=actual(task.id),parts=opts.getPartsReceipt(task.id),cargo=actual(task.id+':cargo');return !!(completed(job,task.id)&&(module?job.target?.moduleId===module.id:task.moduleId===undefined||job.target?.moduleId===task.moduleId)&&validReceipt(parts,task)&&(!task.kits||completed(cargo,task.id+':cargo')&&cargo.type==='repairCargo'&&cargo.completedAt<=job.deliveredAt&&cargo.target?.moduleId===job.target?.moduleId&&cargo.source?.moduleId===parts.sourceModuleId&&cargo.repairCrate?.slot===parts.slot)&&job.installedAt-job.deliveredAt>=duration(task.id)-.0001)}
 return Object.freeze({reserve,verify,actual,reservationStatus,duration});
}
g.OrbitLifecycleStorageFleetAdapter=Object.freeze({create,duration});
})(typeof window!=='undefined'?window:globalThis);
