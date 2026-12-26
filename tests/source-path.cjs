const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'build/manifest.json'),'utf8'));
const paths=new Map(manifest.scripts.map(p=>[path.basename(p),path.join(root,p)]));
module.exports=name=>{const p=paths.get(name)||path.join(__dirname,'fixtures',name);if(!fs.existsSync(p))throw Error('Unknown test source '+name);return p};
