const {spawnSync}=require('node:child_process'),path=require('node:path');
const files=['test-batch.js','test-events.js','test-save.js','test-save-mirrors.js','test-spatial.js','test-bridge.js','test-approach.js','test-cover-clearance.js','test-renderer.js','test-host-pixels.js','test-lighting.js','test-vector-nozzles-eight.js','test-approach-turn.js','test-cover-installation.js','test-courier-lights.js'];
for(const file of files){const result=spawnSync(process.execPath,[path.join(__dirname,file)],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1)}
